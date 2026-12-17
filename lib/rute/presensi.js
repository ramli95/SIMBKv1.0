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
 */
import { api, GalatPengguna } from '../http.js';
import { ambilSemua, ambilSatu, idBaru, db } from '../db.js';
import { hariIni, tglNormal, stempelDb, awalBulan } from '../waktu.js';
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

/** POST /api/presensi-simpan-harian  { kelas_id, tanggal, daftar: [{siswa_id, status, keterangan}] } */
export const simpanHarian = api(async ({ sesi, body }) => {
  const k = await ambilSatu('kelas', 'kelas_id', String(body.kelas_id || ''), 'kelas_id,nama_kelas,wali_kelas_user_id,guru_bk_user_id');
  if (!bolehIsi(sesi, k)) throw new GalatPengguna('Anda tidak berwenang mengisi absensi kelas ini.', 403);
  const tanggal = tglNormal(body.tanggal) || hariIni();
  if (tanggal > hariIni()) throw new GalatPengguna('Absensi tidak bisa diisi untuk tanggal yang akan datang.');
  const daftar = Array.isArray(body.daftar) ? body.daftar : [];
  if (!daftar.length) throw new GalatPengguna('Data kehadiran kosong.');
  for (const d of daftar) {
    if (!STATUS_HADIR.includes(d.status)) throw new GalatPengguna('Status kehadiran tidak dikenal: ' + d.status);
  }

  // Hanya siswa aktif di kelas itu yang boleh dicatat (cegah titipan siswa kelas lain).
  const anggota = new Set((await ambilSemua('siswa', 'siswa_id', (q) => q.eq('kelas_id', k.kelas_id).eq('status', 'aktif'))).map((s) => s.siswa_id));
  const asing = daftar.find((d) => !anggota.has(d.siswa_id));
  if (asing) throw new GalatPengguna('Ada siswa yang bukan anggota kelas ini.');

  const lama = await ambilSemua('kehadiran', 'hadir_id,siswa_id,status,keterangan',
    (q) => q.eq('tipe', 'harian').eq('kelas_id', k.kelas_id).eq('tanggal', tanggal));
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
    hadir_id: ids[i], tipe: 'harian', tanggal, kelas_id: k.kelas_id, siswa_id: d.siswa_id,
    jam_ke: '', mapel: '', status: d.status, keterangan: ket(d), bukti_url: '',
    diinput_user_id: sesi.user_id || '', diinput_siswa_id: sesi.jalur === 'siswa' ? sesi.siswa_id : '', created_at: kini
  }));
  const ubah = berubah.length;
  let baru = 0;
  if (sisipan.length) {
    const { error } = await db().from('kehadiran').insert(sisipan);
    if (error) throw new Error('Gagal menyimpan: ' + error.message);
    baru = sisipan.length;
  }
  await catatAktivitas(sesi.user_id, 'Kehadiran', `Mengisi absensi harian ${k.nama_kelas} tanggal ${tanggal}`);
  return { pesan: `Absensi ${k.nama_kelas} tersimpan.`, baru, diubah: ubah, rekap: hitungRekap(daftar) };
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
