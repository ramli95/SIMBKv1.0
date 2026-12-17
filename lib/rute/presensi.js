/**
 * Presensi HISAT (aturan #14): Hadir, Izin, Sakit, Alpa, Terlambat.
 * Akumulasi presensi = (Hadir + Terlambat) / semua catatan × 100%.
 *
 * Wewenang absensi harian sama dengan versi Apps Script:
 *  - Koordinator BK   : semua kelas
 *  - Wali Kelas       : kelas yang ia walikan
 *  - Guru BK          : kelas binaannya
 *  - Ketua/Wakil Ketua Kelas : kelasnya sendiri (dilihat dari daftar peran,
 *    bukan peran aktif — supaya tetap bisa walau sedang tampil sebagai siswa)
 *  - Wakasek/Kepsek   : hanya melihat
 *
 * Absensi per sesi mapel (tipe 'per_sesi', jam_ke '1-3', mapel teks):
 *  - Koordinator BK   : semua kelas
 *  - Guru BK          : kelas binaannya
 *  - Guru Mapel       : kelas + mapel yang ia ampu (tabel penugasan_mengajar)
 *  - Ketua/Wakil Ketua Kelas : kelasnya sendiri, mapel yang diajarkan di kelas itu
 *  - Wali Kelas, Wakasek, Kepsek : hanya melihat
 */
import { api, GalatPengguna } from '../http.js';
import { ambilSemua, ambilSatu, idBaru, db, config } from '../db.js';
import { hariIni, tglNormal, stempelDb, awalBulan, namaHari } from '../waktu.js';
import { catatAktivitas } from '../aktivitas.js';

export const STATUS_HADIR = ['Hadir', 'Izin', 'Sakit', 'Alpa', 'Terlambat'];
const PENGURUS = ['ketua_kelas', 'wakil_ketua_kelas'];

const pengurusKelas = (s) => (s.roles || []).some((r) => PENGURUS.includes(r));

function bolehIsi(sesi, kelas) {
  if (!kelas) return false;
  if (sesi.role === 'koordinator') return true;
  if (sesi.role === 'wali_kelas') return kelas.wali_kelas_user_id === sesi.user_id;
  if (sesi.role === 'guru_bk') return kelas.guru_bk_user_id === sesi.user_id;
  if (sesi.jalur === 'siswa' && pengurusKelas(sesi)) return sesi.kelas_id === kelas.kelas_id;
  return false;
}
const bolehLihat = (sesi, kelas) => bolehIsi(sesi, kelas) || ['wakasek', 'kepsek'].includes(sesi.role);

function hitungRekap(baris) {
  const n = Object.fromEntries(STATUS_HADIR.map((s) => [s, 0]));
  baris.forEach((r) => { if (n[r.status] !== undefined) n[r.status]++; });
  const total = baris.length;
  const ht = n.Hadir + n.Terlambat;
  return { jumlah: n, total, persen: total ? Math.round((ht / total) * 1000) / 10 : null };
}

/** GET /api/presensi-kelas — kelas yang boleh diabsen/dilihat oleh peran aktif. */
export const kelas = api(async ({ sesi }) => {
  const semua = await ambilSemua('kelas', 'kelas_id,nama_kelas,tingkat,wali_kelas_user_id,guru_bk_user_id,status');
  const daftar = semua
    .filter((k) => String(k.status || 'aktif') !== 'nonaktif' && bolehLihat(sesi, k))
    .sort((a, b) => String(a.nama_kelas).localeCompare(String(b.nama_kelas), 'id', { numeric: true }))
    .map((k) => ({ kelas_id: k.kelas_id, nama_kelas: k.nama_kelas, boleh_isi: bolehIsi(sesi, k) }));
  return { kelas: daftar, hari_ini: hariIni(), status: STATUS_HADIR };
}, { sesi: true });

/** GET /api/presensi-harian?kelas_id=&tanggal= — siswa kelas + status yang sudah tercatat. */
export const harian = api(async ({ sesi, query }) => {
  const k = await ambilSatu('kelas', 'kelas_id', String(query.kelas_id || ''), 'kelas_id,nama_kelas,wali_kelas_user_id,guru_bk_user_id');
  if (!bolehLihat(sesi, k)) throw new GalatPengguna('Anda tidak berwenang melihat absensi kelas ini.', 403);
  const tanggal = tglNormal(query.tanggal) || hariIni();

  const [siswa, catatan] = await Promise.all([
    ambilSemua('siswa', 'siswa_id,nisn,nama,jk', (q) => q.eq('kelas_id', k.kelas_id).eq('status', 'aktif')),
    ambilSemua('kehadiran', 'siswa_id,status,keterangan', (q) => q.eq('tipe', 'harian').eq('kelas_id', k.kelas_id).eq('tanggal', tanggal))
  ]);
  const peta = Object.fromEntries(catatan.map((c) => [c.siswa_id, c]));
  return {
    kelas: { kelas_id: k.kelas_id, nama_kelas: k.nama_kelas },
    tanggal,
    boleh_isi: bolehIsi(sesi, k),
    sudah_diisi: catatan.length > 0,
    siswa: siswa
      .sort((a, b) => String(a.nama).localeCompare(String(b.nama), 'id'))
      .map((s) => ({ siswa_id: s.siswa_id, nisn: s.nisn, nama: s.nama, jk: s.jk, status: peta[s.siswa_id]?.status || '', keterangan: peta[s.siswa_id]?.keterangan || '' }))
  };
}, { sesi: true });

/**
 * Inti penyimpanan absensi satu kelas (harian atau satu sesi): validasi,
 * hanya siswa aktif kelas itu, perbarui yang berubah, sisipkan yang baru.
 */
async function simpanCatatan({ sesi, k, tipe, tanggal, mapel = '', jam_ke = '', daftar }) {
  if (tanggal > hariIni()) throw new GalatPengguna('Absensi tidak bisa diisi untuk tanggal yang akan datang.');
  if (!Array.isArray(daftar) || !daftar.length) throw new GalatPengguna('Data kehadiran kosong.');
  for (const d of daftar) {
    if (!STATUS_HADIR.includes(d.status)) throw new GalatPengguna('Status kehadiran tidak dikenal: ' + d.status);
  }
  // Hanya siswa aktif di kelas itu yang boleh dicatat (cegah titipan siswa kelas lain).
  const anggota = new Set((await ambilSemua('siswa', 'siswa_id', (q) => q.eq('kelas_id', k.kelas_id).eq('status', 'aktif'))).map((s) => s.siswa_id));
  if (daftar.find((d) => !anggota.has(d.siswa_id))) throw new GalatPengguna('Ada siswa yang bukan anggota kelas ini.');

  const lama = await ambilSemua('kehadiran', 'hadir_id,siswa_id,status,keterangan', (q) => {
    let x = q.eq('tipe', tipe).eq('kelas_id', k.kelas_id).eq('tanggal', tanggal);
    if (tipe === 'per_sesi') x = x.eq('mapel', mapel).eq('jam_ke', jam_ke);
    return x;
  });
  const peta = Object.fromEntries(lama.map((r) => [r.siswa_id, r]));

  const ket = (d) => String(d.keterangan || '').trim().slice(0, 300);
  const berubah = daftar.filter((d) => peta[d.siswa_id] && (peta[d.siswa_id].status !== d.status || String(peta[d.siswa_id].keterangan || '') !== ket(d)));
  const belumAda = daftar.filter((d) => !peta[d.siswa_id]);

  await Promise.all(berubah.map(async (d) => {
    const { error } = await db().from('kehadiran').update({ status: d.status, keterangan: ket(d) }).eq('hadir_id', peta[d.siswa_id].hadir_id);
    if (error) throw new Error('Gagal menyimpan: ' + error.message);
  }));
  const ids = await Promise.all(belumAda.map(() => idBaru('HDR')));
  const kini = stempelDb();
  const sisipan = belumAda.map((d, i) => ({
    hadir_id: ids[i], tipe, tanggal, kelas_id: k.kelas_id, siswa_id: d.siswa_id,
    jam_ke, mapel, status: d.status, keterangan: ket(d), bukti_url: '',
    diinput_user_id: sesi.user_id || '', diinput_siswa_id: sesi.jalur === 'siswa' ? sesi.siswa_id : '', created_at: kini
  }));
  if (sisipan.length) {
    const { error } = await db().from('kehadiran').insert(sisipan);
    if (error) throw new Error('Gagal menyimpan: ' + error.message);
  }
  return { baru: sisipan.length, diubah: berubah.length, rekap: hitungRekap(daftar) };
}

/** POST /api/presensi-simpan-harian  { kelas_id, tanggal, daftar: [{siswa_id, status, keterangan}] } */
export const simpanHarian = api(async ({ sesi, body }) => {
  const k = await ambilSatu('kelas', 'kelas_id', String(body.kelas_id || ''), 'kelas_id,nama_kelas,wali_kelas_user_id,guru_bk_user_id');
  if (!bolehIsi(sesi, k)) throw new GalatPengguna('Anda tidak berwenang mengisi absensi kelas ini.', 403);
  const tanggal = tglNormal(body.tanggal) || hariIni();
  const hasil = await simpanCatatan({ sesi, k, tipe: 'harian', tanggal, daftar: body.daftar });
  await catatAktivitas(sesi.user_id, 'Kehadiran', `Mengisi absensi harian ${k.nama_kelas} tanggal ${tanggal}`);
  return { pesan: `Absensi ${k.nama_kelas} tersimpan.`, ...hasil };
}, { metode: 'POST', sesi: true });

/** GET /api/presensi-rekap-saya?bulan=YYYY-MM — kalender presensi harian siswa (milik sendiri / anak). */
export const rekapSaya = api(async ({ sesi, query }) => {
  if (!sesi.siswa_id) throw new GalatPengguna('Rekap pribadi hanya untuk akun siswa dan orang tua.', 403);
  const ini = awalBulan().slice(0, 7);
  const bulan = /^\d{4}-\d{2}$/.test(String(query.bulan || '')) ? query.bulan : ini;
  const [th, bl] = bulan.split('-').map(Number);
  const akhir = new Date(Date.UTC(th, bl, 0)).toISOString().slice(0, 10);
  const baris = await ambilSemua('kehadiran', 'tanggal,status,keterangan',
    (q) => q.eq('tipe', 'harian').eq('siswa_id', sesi.siswa_id).gte('tanggal', `${bulan}-01`).lte('tanggal', akhir));
  return {
    bulan,
    hari: Object.fromEntries(baris.map((r) => [r.tanggal, { status: r.status, keterangan: r.keterangan || '' }])),
    rekap: hitungRekap(baris),
    nama: sesi.jalur === 'ortu' ? sesi.nama_anak : sesi.nama,
    nama_kelas: sesi.nama_kelas || ''
  };
}, { sesi: true });

/* ══════════════════════ Absensi per sesi mapel ══════════════════════ */

const KOLOM_KELAS = 'kelas_id,nama_kelas,tingkat,wali_kelas_user_id,guru_bk_user_id,status';
const urutKelas = (a, b) => String(a.nama_kelas).localeCompare(String(b.nama_kelas), 'id', { numeric: true });
const jamTeks = (p) => (Number(p.jam_ke_mulai) === Number(p.jam_ke_selesai) || !p.jam_ke_selesai ? `${p.jam_ke_mulai}` : `${p.jam_ke_mulai}-${p.jam_ke_selesai}`);
const POLA_JAM = /^\d{1,2}(-\d{1,2})?$/;

/** Penugasan mengajar yang berlaku (aktif, tahun ajaran & semester aktif bila tercatat). */
async function daftarPenugasan(atur = (q) => q) {
  const cfg = await config();
  const ta = cfg.tahun_ajaran_aktif || '', sem = cfg.semester_aktif || '';
  const semua = await ambilSemua('penugasan_mengajar', 'penugasan_id,user_id,mapel,kelas_id,tahun_ajaran,semester,hari,jam_ke_mulai,jam_ke_selesai,status', atur);
  return semua.filter((p) => String(p.status || 'aktif').toLowerCase() !== 'nonaktif'
    && (!ta || !p.tahun_ajaran || p.tahun_ajaran === ta) && (!sem || !p.semester || p.semester === sem));
}

async function petaNamaGuru(ids) {
  const unik = [...new Set(ids.filter(Boolean))];
  if (!unik.length) return {};
  const u = await ambilSemua('users', 'user_id,nama,nip', (q) => q.in('user_id', unik));
  return Object.fromEntries(u.map((x) => [x.user_id, x]));
}

function bolehIsiSesi(sesi, kelas, mapel, tugasKelas) {
  if (!kelas) return false;
  if (sesi.role === 'koordinator') return true;
  if (sesi.role === 'guru_bk') return kelas.guru_bk_user_id === sesi.user_id;
  if (sesi.role === 'guru_mapel') return tugasKelas.some((p) => p.user_id === sesi.user_id && p.mapel === mapel);
  if (sesi.jalur === 'siswa' && pengurusKelas(sesi)) return sesi.kelas_id === kelas.kelas_id && tugasKelas.some((p) => p.mapel === mapel);
  return false;
}
const bolehLihatSesi = (sesi, kelas, mapel, tugasKelas) => bolehIsiSesi(sesi, kelas, mapel, tugasKelas)
  || ['wakasek', 'kepsek'].includes(sesi.role)
  || (sesi.role === 'wali_kelas' && kelas?.wali_kelas_user_id === sesi.user_id);

/** Kelas yang bisa dipilih untuk mengisi absensi per sesi oleh peran aktif. */
async function kelasUntukSesi(sesi) {
  const semua = (await ambilSemua('kelas', KOLOM_KELAS)).filter((k) => String(k.status || 'aktif') !== 'nonaktif');
  if (sesi.role === 'koordinator') return semua;
  if (sesi.role === 'guru_bk') return semua.filter((k) => k.guru_bk_user_id === sesi.user_id);
  if (sesi.role === 'guru_mapel') {
    const milik = new Set((await daftarPenugasan((q) => q.eq('user_id', sesi.user_id))).map((p) => p.kelas_id));
    return semua.filter((k) => milik.has(k.kelas_id));
  }
  if (sesi.jalur === 'siswa' && pengurusKelas(sesi)) return semua.filter((k) => k.kelas_id === sesi.kelas_id);
  return null;
}

/** GET /api/presensi-sesi-jadwal?tanggal=&kelas_id= — sesi mapel pada hari itu + pilihan di luar jadwal. */
export const sesiJadwal = api(async ({ sesi, query }) => {
  const kelasBoleh = await kelasUntukSesi(sesi);
  if (!kelasBoleh) throw new GalatPengguna('Absensi per sesi diisi oleh Guru Mapel, Guru BK, Koordinator BK, atau pengurus kelas.', 403);
  kelasBoleh.sort(urutKelas);
  const tanggal = tglNormal(query.tanggal) || hariIni();
  const hari = namaHari(new Date(tanggal + 'T04:00:00Z'));
  const petaKelas = Object.fromEntries(kelasBoleh.map((k) => [k.kelas_id, k]));

  let tugas;
  let kelasId = '';
  if (sesi.role === 'guru_mapel') {
    tugas = (await daftarPenugasan((q) => q.eq('user_id', sesi.user_id))).filter((p) => petaKelas[p.kelas_id]);
  } else {
    kelasId = petaKelas[query.kelas_id] ? query.kelas_id : (kelasBoleh[0]?.kelas_id || '');
    tugas = kelasId ? await daftarPenugasan((q) => q.eq('kelas_id', kelasId)) : [];
  }
  const guru = await petaNamaGuru(tugas.map((p) => p.user_id));

  const hariItu = tugas.filter((p) => String(p.hari).toLowerCase() === hari.toLowerCase())
    .sort((a, b) => Number(a.jam_ke_mulai) - Number(b.jam_ke_mulai) || urutKelas(petaKelas[a.kelas_id], petaKelas[b.kelas_id]));
  const kelasTerlibat = [...new Set(hariItu.map((p) => p.kelas_id))];
  const terisi = kelasTerlibat.length
    ? await ambilSemua('kehadiran', 'kelas_id,mapel,jam_ke', (q) => q.eq('tipe', 'per_sesi').eq('tanggal', tanggal).in('kelas_id', kelasTerlibat))
    : [];
  const jumlahTerisi = {};
  terisi.forEach((r) => { const kunci = `${r.kelas_id}|${r.mapel}|${r.jam_ke}`; jumlahTerisi[kunci] = (jumlahTerisi[kunci] || 0) + 1; });

  const butir = (p) => ({ kelas_id: p.kelas_id, nama_kelas: petaKelas[p.kelas_id]?.nama_kelas || '', mapel: p.mapel, guru: guru[p.user_id]?.nama || '' });
  const sesiHariIni = hariItu.map((p) => {
    const jam_ke = jamTeks(p);
    return { ...butir(p), jam_ke, terisi: jumlahTerisi[`${p.kelas_id}|${p.mapel}|${jam_ke}`] || 0 };
  });
  const unik = {};
  tugas.forEach((p) => { unik[`${p.kelas_id}|${p.mapel}`] ||= butir(p); });

  return {
    tanggal, hari, hari_ini: hariIni(),
    kelas: sesi.role === 'guru_mapel' ? [] : kelasBoleh.map((k) => ({ kelas_id: k.kelas_id, nama_kelas: k.nama_kelas })),
    kelas_id: kelasId,
    sesi: sesiHariIni,
    pilihan: Object.values(unik).sort((a, b) => urutKelas(a, b) || a.mapel.localeCompare(b.mapel, 'id'))
  };
}, { sesi: true });

/** GET /api/presensi-sesi?kelas_id=&mapel=&jam_ke=&tanggal= */
export const sesiAmbil = api(async ({ sesi, query }) => {
  const k = await ambilSatu('kelas', 'kelas_id', String(query.kelas_id || ''), KOLOM_KELAS);
  const mapel = String(query.mapel || '').trim();
  const jam_ke = String(query.jam_ke || '').trim();
  if (!k || !mapel || !POLA_JAM.test(jam_ke)) throw new GalatPengguna('Pilih kelas, mata pelajaran, dan jam ke terlebih dahulu.');
  const tugasKelas = await daftarPenugasan((q) => q.eq('kelas_id', k.kelas_id));
  if (!bolehLihatSesi(sesi, k, mapel, tugasKelas)) throw new GalatPengguna('Anda tidak berwenang melihat absensi sesi ini.', 403);
  const tanggal = tglNormal(query.tanggal) || hariIni();

  const [siswa, catatan] = await Promise.all([
    ambilSemua('siswa', 'siswa_id,nisn,nama,jk', (q) => q.eq('kelas_id', k.kelas_id).eq('status', 'aktif')),
    ambilSemua('kehadiran', 'siswa_id,status,keterangan', (q) => q.eq('tipe', 'per_sesi').eq('kelas_id', k.kelas_id).eq('tanggal', tanggal).eq('mapel', mapel).eq('jam_ke', jam_ke))
  ]);
  const pengampu = tugasKelas.find((p) => p.mapel === mapel);
  const guru = pengampu ? (await petaNamaGuru([pengampu.user_id]))[pengampu.user_id] : null;
  const peta = Object.fromEntries(catatan.map((c) => [c.siswa_id, c]));
  return {
    kelas: { kelas_id: k.kelas_id, nama_kelas: k.nama_kelas }, mapel, jam_ke, tanggal,
    guru: guru?.nama || '',
    boleh_isi: bolehIsiSesi(sesi, k, mapel, tugasKelas),
    sudah_diisi: catatan.length > 0,
    siswa: siswa.sort((a, b) => String(a.nama).localeCompare(String(b.nama), 'id'))
      .map((s) => ({ siswa_id: s.siswa_id, nisn: s.nisn, nama: s.nama, jk: s.jk, status: peta[s.siswa_id]?.status || '', keterangan: peta[s.siswa_id]?.keterangan || '' }))
  };
}, { sesi: true });

/** POST /api/presensi-simpan-sesi { kelas_id, mapel, jam_ke, tanggal, daftar } */
export const simpanSesi = api(async ({ sesi, body }) => {
  const k = await ambilSatu('kelas', 'kelas_id', String(body.kelas_id || ''), KOLOM_KELAS);
  const mapel = String(body.mapel || '').trim().slice(0, 80);
  const jam_ke = String(body.jam_ke || '').trim();
  if (!k || !mapel) throw new GalatPengguna('Pilih kelas dan mata pelajaran terlebih dahulu.');
  if (!POLA_JAM.test(jam_ke)) throw new GalatPengguna('Jam ke ditulis angka, misalnya 3 atau 1-3.');
  const [a, b] = jam_ke.split('-').map(Number);
  if (a < 1 || a > 12 || (b && (b < a || b > 12))) throw new GalatPengguna('Jam ke tidak valid.');
  const tugasKelas = await daftarPenugasan((q) => q.eq('kelas_id', k.kelas_id));
  if (!bolehIsiSesi(sesi, k, mapel, tugasKelas)) throw new GalatPengguna('Anda tidak berwenang mengisi absensi sesi ini.', 403);
  const tanggal = tglNormal(body.tanggal) || hariIni();
  const hasil = await simpanCatatan({ sesi, k, tipe: 'per_sesi', tanggal, mapel, jam_ke, daftar: body.daftar });
  await catatAktivitas(sesi.user_id, 'Kehadiran', `Mengisi absensi ${mapel} jam ke-${jam_ke} ${k.nama_kelas} tanggal ${tanggal}`);
  return { pesan: `Absensi ${mapel} ${k.nama_kelas} tersimpan.`, ...hasil };
}, { metode: 'POST', sesi: true });

/* ══════════════════════ Rekap kelas & cetak F4 ══════════════════════ */

/** Kelas + mapel yang boleh direkap oleh peran aktif. */
async function cakupanRekap(sesi) {
  const semua = (await ambilSemua('kelas', KOLOM_KELAS)).filter((k) => String(k.status || 'aktif') !== 'nonaktif').sort(urutKelas);
  const tugas = await daftarPenugasan();
  const mapelKelas = {};
  tugas.forEach((p) => { (mapelKelas[p.kelas_id] ||= new Set()).add(p.mapel); });
  const semuaMapel = (id) => [...(mapelKelas[id] || [])].sort((a, b) => a.localeCompare(b, 'id'));
  const r = sesi.role;
  if (['koordinator', 'wakasek', 'kepsek'].includes(r)) return semua.map((k) => ({ k, harian: true, mapel: semuaMapel(k.kelas_id) }));
  if (r === 'wali_kelas') return semua.filter((k) => k.wali_kelas_user_id === sesi.user_id).map((k) => ({ k, harian: true, mapel: semuaMapel(k.kelas_id) }));
  if (r === 'guru_bk') return semua.filter((k) => k.guru_bk_user_id === sesi.user_id).map((k) => ({ k, harian: true, mapel: semuaMapel(k.kelas_id) }));
  if (r === 'guru_mapel') {
    const milik = {};
    tugas.filter((p) => p.user_id === sesi.user_id).forEach((p) => { (milik[p.kelas_id] ||= new Set()).add(p.mapel); });
    return semua.filter((k) => milik[k.kelas_id]).map((k) => ({ k, harian: false, mapel: [...milik[k.kelas_id]].sort((a, b) => a.localeCompare(b, 'id')) }));
  }
  return [];
}

function sebulanLalu(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 2, 1));
  const akhirBulan = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  t.setUTCDate(Math.min(d, akhirBulan));
  return t.toISOString().slice(0, 10);
}

/** GET /api/presensi-rekap-opsi */
export const rekapOpsi = api(async ({ sesi }) => {
  const c = await cakupanRekap(sesi);
  const hari_ini = hariIni();
  return { hari_ini, dari: sebulanLalu(hari_ini), kelas: c.map((x) => ({ kelas_id: x.k.kelas_id, nama_kelas: x.k.nama_kelas, harian: x.harian, mapel: x.mapel })) };
}, { sesi: true });

const NAMA_PERAN_TTD = { koordinator: 'Koordinator BK', guru_bk: 'Guru BK', wali_kelas: 'Wali Kelas', guru_mapel: 'Guru Mata Pelajaran' };

/** GET /api/presensi-rekap?kelas_id=&tipe=harian|per_sesi&mapel=&dari=&sampai= — rekap per siswa siap cetak. */
export const rekapKelas = api(async ({ sesi, query }) => {
  const tipe = query.tipe === 'per_sesi' ? 'per_sesi' : 'harian';
  const mapel = String(query.mapel || '').trim();
  const dari = tglNormal(query.dari), sampai = tglNormal(query.sampai);
  if (!query.kelas_id) throw new GalatPengguna('Pilih kelas terlebih dahulu.');
  if (!dari || !sampai) throw new GalatPengguna('Pilih rentang tanggal terlebih dahulu.');
  if (dari > sampai) throw new GalatPengguna('Tanggal awal tidak boleh setelah tanggal akhir.');
  if ((Date.parse(sampai) - Date.parse(dari)) / 864e5 > 370) throw new GalatPengguna('Rentang rekap paling lama satu tahun.');

  const cakupan = (await cakupanRekap(sesi)).find((x) => x.k.kelas_id === query.kelas_id);
  if (!cakupan) throw new GalatPengguna('Anda tidak berwenang melihat rekap kelas ini.', 403);
  if (tipe === 'harian' && !cakupan.harian) throw new GalatPengguna('Peran Anda hanya dapat merekap absensi per sesi mapel yang Anda ampu.', 403);
  if (tipe === 'per_sesi' && mapel && !cakupan.mapel.includes(mapel)) throw new GalatPengguna('Mata pelajaran ini tidak termasuk cakupan Anda.', 403);
  if (tipe === 'per_sesi' && !mapel && sesi.role === 'guru_mapel') throw new GalatPengguna('Pilih mata pelajaran terlebih dahulu.');
  const k = cakupan.k;

  const [siswa, catatan, cfg] = await Promise.all([
    ambilSemua('siswa', 'siswa_id,nisn,nama,jk', (q) => q.eq('kelas_id', k.kelas_id).eq('status', 'aktif')),
    ambilSemua('kehadiran', 'siswa_id,tanggal,jam_ke,mapel,status', (q) => {
      let x = q.eq('tipe', tipe).eq('kelas_id', k.kelas_id).gte('tanggal', dari).lte('tanggal', sampai);
      if (tipe === 'per_sesi' && mapel) x = x.eq('mapel', mapel);
      return x;
    }),
    config()
  ]);

  const per = Object.fromEntries(siswa.map((s) => [s.siswa_id, []]));
  catatan.forEach((r) => { per[r.siswa_id]?.push(r); });
  const baris = siswa.sort((a, b) => String(a.nama).localeCompare(String(b.nama), 'id'))
    .map((s) => ({ siswa_id: s.siswa_id, nisn: s.nisn || '', nama: s.nama, jk: s.jk || '', ...hitungRekap(per[s.siswa_id]) }));
  const semuaCatatan = catatan.filter((r) => per[r.siswa_id]);
  const pertemuan = new Set(semuaCatatan.map((r) => (tipe === 'harian' ? r.tanggal : `${r.tanggal}|${r.mapel}|${r.jam_ke}`))).size;

  // Penanda tangan kanan menyesuaikan siapa yang mencetak (aturan #21).
  let kanan;
  if (NAMA_PERAN_TTD[sesi.role] && sesi.user_id) {
    const saya = await ambilSatu('users', 'user_id', sesi.user_id, 'nama,nip');
    kanan = { jabatan: NAMA_PERAN_TTD[sesi.role], nama: saya?.nama || sesi.nama, nip: saya?.nip || '' };
  } else {
    let uid = k.wali_kelas_user_id, jabatan = 'Wali Kelas';
    if (tipe === 'per_sesi' && mapel) {
      const p = (await daftarPenugasan((q) => q.eq('kelas_id', k.kelas_id))).find((x) => x.mapel === mapel);
      if (p) { uid = p.user_id; jabatan = 'Guru Mata Pelajaran'; }
    }
    const u = uid ? await ambilSatu('users', 'user_id', uid, 'nama,nip') : null;
    kanan = { jabatan, nama: u?.nama || '', nip: u?.nip || '' };
  }
  const wali = k.wali_kelas_user_id ? await ambilSatu('users', 'user_id', k.wali_kelas_user_id, 'nama') : null;

  return {
    kelas: { kelas_id: k.kelas_id, nama_kelas: k.nama_kelas, wali_kelas: wali?.nama || '' },
    tipe, mapel, dari, sampai, pertemuan,
    tahun_ajaran: cfg.tahun_ajaran_aktif || '', semester: cfg.semester_aktif || '',
    siswa: baris,
    total: hitungRekap(semuaCatatan),
    kop: {
      pemerintah: cfg.nama_pemerintah || '', dinas: cfg.nama_dinas || '', sekolah: cfg.nama_sekolah || '',
      alamat: [cfg.alamat_sekolah, cfg.kode_pos_sekolah ? 'Kode Pos ' + cfg.kode_pos_sekolah : ''].filter(Boolean).join(', '),
      kontak: [cfg.telepon_sekolah && 'Telp. ' + cfg.telepon_sekolah, cfg.website_sekolah && 'Laman ' + cfg.website_sekolah, cfg.email_sekolah && 'Pos-el ' + cfg.email_sekolah].filter(Boolean).join('  ·  '),
      identitas: [cfg.npsn_sekolah && 'NPSN ' + cfg.npsn_sekolah, cfg.akreditasi_sekolah && 'Akreditasi ' + cfg.akreditasi_sekolah].filter(Boolean).join('  ·  '),
      logo_kiri: cfg.logo_kiri_url || '', logo_kanan: cfg.logo_kanan_url || cfg.logo_url || ''
    },
    ttd: {
      kota: cfg.kota_ttd || 'Makassar', tanggal: hariIni(),
      kiri: { jabatan: 'Kepala Sekolah', nama: cfg.nama_kepala_sekolah || '', nip: cfg.nip_kepala_sekolah || '' },
      kanan
    }
  };
}, { sesi: true });
