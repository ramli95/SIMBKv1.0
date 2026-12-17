/**
 * Data induk (padanan Siswa.gs, SiswaLengkap.gs, Kelas.gs, Users.gs, Setup.gs):
 *   - Data siswa: daftar sesuai cakupan, biodata lengkap, ubah, mutasi, pengurus kelas, kelulusan
 *   - Rombel (kelas), penugasan mengajar, kelompok guru wali
 *   - Pengguna (akun guru/staf) dan pengaturan sekolah — khusus Koordinator BK
 */
import { randomInt } from 'node:crypto';
import { api, GalatPengguna, pecahPeran } from '../http.js';
import { ambilSemua, ambilSatu, idBaru, tambah, ubah, db, config, _setKlien } from '../db.js';
import { hariIni, tglNormal, stempelDb } from '../waktu.js';
import { catatAktivitas } from '../aktivitas.js';
import { cakupanKelasId, dalamCakupan, siswaBinaanGuruWali, kirimNotifikasi } from '../cakupan.js';
import { hashSandi, buatSalt, validasiSandi } from '../sandi.js';
import { PERAN } from '../peran.js';

const teks = (v, maks = 500) => String(v ?? '').trim().slice(0, maks);
const urutKelas = (a, b) => String(a.nama_kelas || '').localeCompare(String(b.nama_kelas || ''), 'id', { numeric: true });
const KOOR = { sesi: true, peran: ['koordinator'] };
const KOOR_POST = { ...KOOR, metode: 'POST' };
const STAF = ['koordinator', 'guru_bk', 'wakasek', 'kepsek', 'wali_kelas', 'guru_mapel', 'guru_wali'];
const PERAN_INTERNAL = ['koordinator', 'guru_bk', 'wali_kelas', 'guru_mapel', 'guru_wali', 'wakasek', 'kepsek'];
const JALUR_PERAN = { koordinator: 'konselor', guru_bk: 'konselor', wali_kelas: 'guru', guru_mapel: 'guru', guru_wali: 'guru', wakasek: 'manajemen', kepsek: 'manajemen' };
const HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

function cekHp(label, v) {
  const t = teks(v, 20).replace(/[\s-]/g, '');
  if (t && !/^(\+62|62|0)8\d{7,12}$/.test(t)) throw new GalatPengguna(`${label} tidak valid (contoh: 081234567890).`);
  return t;
}

/* ══════════════════════ Data siswa ══════════════════════ */

/** Siswa yang boleh dilihat peran aktif: null = semua; Set = hanya id tertentu (guru wali). */
async function batasSiswa(sesi) {
  if (sesi.role === 'guru_wali') return { kelas: null, ids: new Set(await siswaBinaanGuruWali(sesi.user_id)) };
  return { kelas: await cakupanKelasId(sesi), ids: null };
}
const bolehLihatSiswa = (b, s) => (b.ids ? b.ids.has(s.siswa_id) : dalamCakupan(b.kelas, s.kelas_id));

/** GET /api/siswa-daftar?kelas_id=&status=aktif|mutasi_keluar|lulus|semua&cari= */
export const siswaDaftar = api(async ({ sesi, query }) => {
  if (!STAF.includes(sesi.role)) throw new GalatPengguna('Tidak tersedia untuk peran ini.', 403);
  const b = await batasSiswa(sesi);
  const status = ['aktif', 'mutasi_keluar', 'lulus', 'semua'].includes(query.status) ? query.status : 'aktif';
  let data = await ambilSemua('siswa', 'siswa_id,nisn,nis,nama,jk,tgl_lahir,kelas_id,status,is_ketua_kelas,is_wakil_ketua_kelas,no_hp_ortu,nama_ayah,nama_ibu,nama_wali,terakhir_login,tgl_mutasi,sekolah_tujuan', (q) => {
    let x = status === 'semua' ? q : q.eq('status', status);
    if (b.kelas) x = x.in('kelas_id', b.kelas.length ? b.kelas : ['-']);
    if (query.kelas_id) x = x.eq('kelas_id', query.kelas_id);
    return x;
  });
  data = data.filter((s) => bolehLihatSiswa(b, s));
  const cari = teks(query.cari, 60).toLowerCase();
  if (cari) data = data.filter((s) => String(s.nama).toLowerCase().includes(cari) || String(s.nisn || '').includes(cari));
  const kelas = Object.fromEntries((await ambilSemua('kelas', 'kelas_id,nama_kelas')).map((k) => [k.kelas_id, k.nama_kelas]));
  const ya = (v) => String(v).toLowerCase() === 'ya';
  return {
    siswa: data.map((s) => ({
      siswa_id: s.siswa_id, nisn: s.nisn || '', nis: s.nis || '', nama: s.nama, jk: s.jk || '', kelas_id: s.kelas_id, nama_kelas: kelas[s.kelas_id] || '',
      status: s.status, ketua: ya(s.is_ketua_kelas), wakil: ya(s.is_wakil_ketua_kelas), nama_ortu: s.nama_wali || s.nama_ayah || s.nama_ibu || '',
      terakhir_login: s.terakhir_login || '', tgl_mutasi: tglNormal(s.tgl_mutasi) || '', sekolah_tujuan: s.sekolah_tujuan || ''
    })).sort((a, b2) => urutKelas(a, b2) || String(a.nama).localeCompare(String(b2.nama), 'id')),
    bisa_ubah: ['koordinator', 'guru_bk', 'wali_kelas'].includes(sesi.role),
    bisa_mutasi: ['koordinator', 'guru_bk'].includes(sesi.role)
  };
}, { sesi: true });

/** GET /api/siswa-detail?id= — biodata lengkap (data kesehatan hanya untuk BK & wali kelas). */
export const siswaDetail = api(async ({ sesi, query }) => {
  if (!STAF.includes(sesi.role)) throw new GalatPengguna('Tidak tersedia untuk peran ini.', 403);
  const s = await ambilSatu('siswa', 'siswa_id', teks(query.id, 30));
  if (!s) throw new GalatPengguna('Siswa tidak ditemukan.', 404);
  if (!bolehLihatSiswa(await batasSiswa(sesi), s)) throw new GalatPengguna('Anda tidak berwenang melihat data siswa ini.', 403);
  const ambil = (t) => ambilSatu(t, 'siswa_id', s.siswa_id).catch(() => null);
  const bolehSensitif = ['koordinator', 'guru_bk', 'wali_kelas'].includes(sesi.role);
  const [kelas, ortu, domisili, periodik, riwayat, kontak, grup] = await Promise.all([
    ambilSatu('kelas', 'kelas_id', s.kelas_id, 'nama_kelas,wali_kelas_user_id,guru_bk_user_id'),
    ambil('siswa_ortu'), ambil('siswa_domisili'), bolehSensitif ? ambil('siswa_periodik') : null, ambil('siswa_riwayat_sekolah'),
    ambilSemua('siswa_kontak_darurat', 'urutan,nama,hubungan,no_hp,pekerjaan,alamat', (q) => q.eq('siswa_id', s.siswa_id)).catch(() => []),
    ambilSemua('bimbingan_wali', 'nama_grup,siswa_ids').catch(() => [])
  ]);
  const nama = await ambilSemua('users', 'user_id,nama', (q) => q.in('user_id', [kelas?.wali_kelas_user_id, kelas?.guru_bk_user_id].filter(Boolean).concat(['-'])));
  const pn = Object.fromEntries(nama.map((u) => [u.user_id, u.nama]));
  const bersih = (o) => { if (!o) return null; const { _created_at, ...r } = o; return r; };
  // NIK & KK hanya untuk yang berwenang mengubah data siswa.
  const bolehIdentitas = ['koordinator', 'guru_bk', 'wali_kelas'].includes(sesi.role);
  const { password_hash, _created_at, ...dasar } = s;
  if (!bolehIdentitas) { delete dasar.nik_siswa; delete dasar.no_kk; delete dasar.nik_ortu; }
  const o = bersih(ortu);
  if (o && !bolehIdentitas) { delete o.nik_ayah; delete o.nik_ibu; delete o.nik_wali; }
  return {
    ...dasar, tgl_lahir: tglNormal(s.tgl_lahir) || '', nama_kelas: kelas?.nama_kelas || '',
    wali_kelas: pn[kelas?.wali_kelas_user_id] || '', guru_bk: pn[kelas?.guru_bk_user_id] || '',
    grup_wali: grup.filter((g) => String(g.siswa_ids || '').split(',').map((x) => x.trim()).includes(s.siswa_id)).map((g) => g.nama_grup),
    ortu: o, domisili: bersih(domisili), periodik: bersih(periodik), riwayat_sekolah: bersih(riwayat),
    kontak_darurat: kontak.sort((a, b) => (Number(a.urutan) || 0) - (Number(b.urutan) || 0)),
    bisa_ubah: ['koordinator', 'guru_bk', 'wali_kelas'].includes(sesi.role), bisa_mutasi: ['koordinator', 'guru_bk'].includes(sesi.role)
  };
}, { sesi: true });

async function pastikanTulisSiswa(sesi, kelasTujuan, lama) {
  if (sesi.role === 'koordinator') return;
  const c = await cakupanKelasId(sesi);
  if (kelasTujuan && !dalamCakupan(c, kelasTujuan)) throw new GalatPengguna('Anda tidak berwenang menyimpan data siswa di kelas tersebut.', 403);
  if (lama && !dalamCakupan(c, lama.kelas_id)) throw new GalatPengguna('Anda tidak berwenang mengubah data siswa ini.', 403);
}

async function isiSiswa(body, wajibKelas = true) {
  const nama = teks(body.nama, 150), nisn = teks(body.nisn, 10), tgl = tglNormal(body.tgl_lahir);
  if (!nama) throw new GalatPengguna('Nama siswa wajib diisi.');
  if (!/^\d{10}$/.test(nisn)) throw new GalatPengguna('NISN harus 10 digit angka.');
  if (!tgl) throw new GalatPengguna('Tanggal lahir wajib diisi.');
  if (tgl > hariIni()) throw new GalatPengguna('Tanggal lahir tidak valid.');
  if (wajibKelas && !body.kelas_id) throw new GalatPengguna('Kelas wajib dipilih.');
  if (body.kelas_id && !(await ambilSatu('kelas', 'kelas_id', teks(body.kelas_id, 30), 'kelas_id'))) throw new GalatPengguna('Kelas tidak ditemukan.');
  const nik = teks(body.nik_siswa, 16), kk = teks(body.no_kk, 16);
  if (nik && !/^\d{16}$/.test(nik)) throw new GalatPengguna('NIK siswa harus 16 digit angka.');
  if (kk && !/^\d{16}$/.test(kk)) throw new GalatPengguna('No. KK harus 16 digit angka.');
  const email = teks(body.email_siswa, 120);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new GalatPengguna('Format email siswa tidak valid.');
  return {
    nisn, nis: teks(body.nis, 20), nama, jk: body.jk === 'L' ? 'L' : 'P', tempat_lahir: teks(body.tempat_lahir, 80), tgl_lahir: tgl,
    kelas_id: teks(body.kelas_id, 30), agama: teks(body.agama, 30), alamat: teks(body.alamat, 300), no_hp: cekHp('No. HP siswa', body.no_hp),
    nik_siswa: nik, no_kk: kk, suku_bangsa: teks(body.suku_bangsa, 60), asal_daerah: teks(body.asal_daerah, 80),
    kewarganegaraan: teks(body.kewarganegaraan, 40), status_keluarga: teks(body.status_keluarga, 40), email_siswa: email,
    jumlah_saudara: teks(body.jumlah_saudara, 3), anak_ke: teks(body.anak_ke, 3), nama_ayah: teks(body.nama_ayah, 150),
    nama_ibu: teks(body.nama_ibu, 150), nama_wali: teks(body.nama_wali, 150), no_hp_ortu: cekHp('No. HP orang tua', body.no_hp_ortu),
    catatan: teks(body.catatan, 1000), updated_at: stempelDb()
  };
}

async function nisnBentrok(nisn, kecuali) {
  const b = await ambilSatu('siswa', 'nisn', nisn, 'siswa_id,nama');
  if (b && b.siswa_id !== kecuali) throw new GalatPengguna(`NISN ${nisn} sudah dipakai oleh ${b.nama}.`);
}

/** POST /api/siswa-simpan — tambah/ubah (Koordinator, Guru BK & Wali Kelas dalam cakupan). */
export const siswaSimpan = api(async ({ sesi, body }) => {
  if (!['koordinator', 'guru_bk', 'wali_kelas'].includes(sesi.role)) throw new GalatPengguna('Peran Anda tidak dapat mengubah data siswa.', 403);
  const lama = body.siswa_id ? await ambilSatu('siswa', 'siswa_id', teks(body.siswa_id, 30)) : null;
  if (body.siswa_id && !lama) throw new GalatPengguna('Siswa tidak ditemukan.', 404);
  const isi = await isiSiswa(body);
  await pastikanTulisSiswa(sesi, isi.kelas_id, lama);
  await nisnBentrok(isi.nisn, lama?.siswa_id);
  if (lama) {
    await ubah('siswa', 'siswa_id', lama.siswa_id, isi);
    await catatAktivitas(sesi.user_id, 'Siswa', `Mengubah data siswa ${isi.nama}`);
    return { siswa_id: lama.siswa_id, pesan: `Data ${isi.nama} tersimpan.` };
  }
  const id = await idBaru('SIS');
  await tambah('siswa', { ...isi, siswa_id: id, status: 'aktif', is_ketua_kelas: 'tidak', is_wakil_ketua_kelas: 'tidak', tgl_masuk: tglNormal(body.tgl_masuk) || hariIni(), sekolah_asal: teks(body.sekolah_asal, 150), created_at: stempelDb() });
  await catatAktivitas(sesi.user_id, 'Siswa', `Menambah siswa ${isi.nama}${body.sekolah_asal ? ' (mutasi masuk)' : ''}`);
  return { siswa_id: id, pesan: `${isi.nama} berhasil ditambahkan.` };
}, { sesi: true, metode: 'POST' });

/** POST /api/siswa-pengurus { id, jabatan: ketua|wakil, jadi } — satu orang per jabatan per kelas. */
export const siswaPengurus = api(async ({ sesi, body }) => {
  const s = await ambilSatu('siswa', 'siswa_id', teks(body.id, 30), 'siswa_id,nama,kelas_id,status');
  if (!s) throw new GalatPengguna('Siswa tidak ditemukan.', 404);
  if (s.status !== 'aktif') throw new GalatPengguna('Hanya siswa aktif yang dapat ditunjuk.');
  await pastikanTulisSiswa(sesi, null, s);
  const kolom = body.jabatan === 'wakil' ? 'is_wakil_ketua_kelas' : 'is_ketua_kelas';
  const label = body.jabatan === 'wakil' ? 'Wakil Ketua Kelas' : 'Ketua Kelas';
  if (body.jadi) {
    const { error } = await db().from('siswa').update({ [kolom]: 'tidak' }).eq('kelas_id', s.kelas_id).eq(kolom, 'ya');
    if (error) throw new Error('Gagal menyimpan: ' + error.message);
  }
  await ubah('siswa', 'siswa_id', s.siswa_id, { [kolom]: body.jadi ? 'ya' : 'tidak', updated_at: stempelDb() });
  await catatAktivitas(sesi.user_id, 'Siswa', `${body.jadi ? 'Menunjuk' : 'Melepas'} ${label}: ${s.nama}`);
  return { pesan: body.jadi ? `${s.nama} ditunjuk sebagai ${label}.` : `${s.nama} tidak lagi menjadi ${label}.` };
}, { sesi: true, peran: ['koordinator', 'guru_bk'], metode: 'POST' });

/** POST /api/siswa-mutasi-keluar { id, tanggal, sekolah_tujuan, alasan } — data & riwayat tetap tersimpan. */
export const siswaMutasiKeluar = api(async ({ sesi, body }) => {
  const s = await ambilSatu('siswa', 'siswa_id', teks(body.id, 30), 'siswa_id,nama,kelas_id,status');
  if (!s) throw new GalatPengguna('Siswa tidak ditemukan.', 404);
  if (s.status !== 'aktif') throw new GalatPengguna('Siswa ini sudah tidak aktif.');
  await pastikanTulisSiswa(sesi, null, s);
  const tgl = tglNormal(body.tanggal) || hariIni();
  if (tgl > hariIni()) throw new GalatPengguna('Tanggal mutasi tidak boleh melewati hari ini.');
  if (!teks(body.sekolah_tujuan)) throw new GalatPengguna('Sekolah tujuan wajib diisi.');
  await ubah('siswa', 'siswa_id', s.siswa_id, {
    status: 'mutasi_keluar', tgl_mutasi: tgl, sekolah_tujuan: teks(body.sekolah_tujuan, 150), alasan_mutasi: teks(body.alasan, 500),
    is_ketua_kelas: 'tidak', is_wakil_ketua_kelas: 'tidak', updated_at: stempelDb()
  });
  await catatAktivitas(sesi.user_id, 'Siswa', `Mencatat mutasi keluar: ${s.nama}`);
  return { pesan: `${s.nama} dicatat mutasi keluar. Data dan riwayat layanan tetap tersimpan.` };
}, { sesi: true, peran: ['koordinator', 'guru_bk'], metode: 'POST' });

/** POST /api/siswa-lulus { ids: [...] } — khusus Koordinator. */
export const siswaLulus = api(async ({ sesi, body }) => {
  const ids = (Array.isArray(body.ids) ? body.ids : []).map((x) => teks(x, 30)).filter(Boolean).slice(0, 500);
  if (!ids.length) throw new GalatPengguna('Pilih minimal satu siswa.');
  const { error } = await db().from('siswa').update({ status: 'lulus', is_ketua_kelas: 'tidak', is_wakil_ketua_kelas: 'tidak', updated_at: stempelDb() }).in('siswa_id', ids).eq('status', 'aktif');
  if (error) throw new Error('Gagal menyimpan: ' + error.message);
  await catatAktivitas(sesi.user_id, 'Siswa', `Meluluskan ${ids.length} siswa`);
  return { pesan: `${ids.length} siswa diluluskan.` };
}, KOOR_POST);

/* ══════════════════════ Rombel, penugasan, kelompok guru wali ══════════════════════ */

/** GET /api/kelas-daftar — semua kelas aktif + wali, guru BK, pengurus, jumlah siswa. */
export const kelasDaftar = api(async ({ sesi }) => {
  if (!STAF.includes(sesi.role)) throw new GalatPengguna('Tidak tersedia untuk peran ini.', 403);
  const [kelas, users, siswa] = await Promise.all([
    ambilSemua('kelas', 'kelas_id,nama_kelas,tingkat,rombel,tahun_ajaran,semester,wali_kelas_user_id,guru_bk_user_id,status'),
    ambilSemua('users', 'user_id,nama'),
    ambilSemua('siswa', 'kelas_id,nama,jk,is_ketua_kelas,is_wakil_ketua_kelas', (q) => q.eq('status', 'aktif'))
  ]);
  const nama = Object.fromEntries(users.map((u) => [u.user_id, u.nama]));
  const st = {};
  siswa.forEach((s) => {
    const x = (st[s.kelas_id] ||= { n: 0, l: 0, p: 0, ketua: '', wakil: '' });
    x.n++; if (s.jk === 'L') x.l++; else if (s.jk === 'P') x.p++;
    if (String(s.is_ketua_kelas).toLowerCase() === 'ya') x.ketua = s.nama;
    if (String(s.is_wakil_ketua_kelas).toLowerCase() === 'ya') x.wakil = s.nama;
  });
  return {
    kelas: kelas.filter((k) => String(k.status || 'aktif').toLowerCase() !== 'nonaktif').map((k) => ({
      ...k, nama_wali_kelas: nama[k.wali_kelas_user_id] || '', nama_guru_bk: nama[k.guru_bk_user_id] || '',
      jumlah_siswa: st[k.kelas_id]?.n || 0, laki: st[k.kelas_id]?.l || 0, perempuan: st[k.kelas_id]?.p || 0,
      ketua: st[k.kelas_id]?.ketua || '', wakil: st[k.kelas_id]?.wakil || ''
    })).sort(urutKelas),
    bisa_ubah: sesi.role === 'koordinator'
  };
}, { sesi: true });

/** GET /api/guru-daftar — akun guru aktif untuk pilihan wali kelas/guru BK/penugasan. */
export const guruDaftar = api(async () => {
  const u = await ambilSemua('users', 'user_id,nama,roles,status,mapel');
  return {
    guru: u.filter((x) => String(x.status).toLowerCase() === 'aktif').map((x) => ({ user_id: x.user_id, nama: x.nama, roles: pecahPeran(x.roles), mapel: x.mapel || '' }))
      .filter((x) => x.roles.some((r) => PERAN_INTERNAL.includes(r))).sort((a, b) => a.nama.localeCompare(b.nama, 'id'))
  };
}, KOOR);

/** POST /api/kelas-simpan { kelas_id?, nama_kelas, tingkat, rombel, wali_kelas_user_id, guru_bk_user_id } */
export const kelasSimpan = api(async ({ sesi, body }) => {
  const nama = teks(body.nama_kelas, 30);
  if (!nama) throw new GalatPengguna('Nama kelas wajib diisi, contoh: VII-A.');
  const tingkat = teks(body.tingkat, 5);
  if (tingkat && !['VII', 'VIII', 'IX'].includes(tingkat)) throw new GalatPengguna('Tingkat kelas harus VII, VIII, atau IX.');
  const cfg = await config();
  const ta = teks(body.tahun_ajaran, 9) || cfg.tahun_ajaran_aktif || '';
  const semua = await ambilSemua('kelas', 'kelas_id,nama_kelas,tahun_ajaran,wali_kelas_user_id,status');
  const lain = semua.filter((k) => k.kelas_id !== body.kelas_id && String(k.status || 'aktif') !== 'nonaktif' && (k.tahun_ajaran || ta) === ta);
  if (lain.some((k) => String(k.nama_kelas).toLowerCase() === nama.toLowerCase())) throw new GalatPengguna(`Kelas "${nama}" sudah ada pada tahun ajaran ${ta}.`);
  const wali = teks(body.wali_kelas_user_id, 30), bk = teks(body.guru_bk_user_id, 30);
  // Aturan #16: satu guru hanya menjadi wali satu kelas.
  const rangkap = wali && lain.find((k) => k.wali_kelas_user_id === wali);
  if (rangkap) throw new GalatPengguna(`Guru tersebut sudah menjadi wali kelas ${rangkap.nama_kelas}.`);
  const isi = { nama_kelas: nama, tingkat, rombel: teks(body.rombel, 10), tahun_ajaran: ta, semester: cfg.semester_aktif || 'Ganjil', wali_kelas_user_id: wali, guru_bk_user_id: bk };
  if (body.kelas_id) {
    if (!semua.some((k) => k.kelas_id === body.kelas_id)) throw new GalatPengguna('Kelas tidak ditemukan.', 404);
    await ubah('kelas', 'kelas_id', body.kelas_id, isi);
    await catatAktivitas(sesi.user_id, 'Kelas', `Mengubah kelas ${nama}`);
    return { kelas_id: body.kelas_id, pesan: `Kelas ${nama} tersimpan.` };
  }
  const id = await idBaru('KLS');
  await tambah('kelas', { ...isi, kelas_id: id, status: 'aktif', created_at: stempelDb() });
  await catatAktivitas(sesi.user_id, 'Kelas', `Membuat kelas ${nama}`);
  return { kelas_id: id, pesan: `Kelas ${nama} berhasil dibuat.` };
}, KOOR_POST);

/** POST /api/kelas-hapus { id } — dinonaktifkan, hanya bila tanpa siswa aktif. */
export const kelasHapus = api(async ({ sesi, body }) => {
  const id = teks(body.id, 30);
  const n = (await ambilSemua('siswa', 'siswa_id', (q) => q.eq('kelas_id', id).eq('status', 'aktif'))).length;
  if (n) throw new GalatPengguna(`Kelas masih memiliki ${n} siswa aktif. Pindahkan siswa terlebih dahulu.`);
  await ubah('kelas', 'kelas_id', id, { status: 'nonaktif' });
  await catatAktivitas(sesi.user_id, 'Kelas', `Menonaktifkan kelas ${id}`);
  return { pesan: 'Kelas dinonaktifkan.' };
}, KOOR_POST);

/** GET /api/penugasan-daftar?kelas_id=&user_id= */
export const penugasanDaftar = api(async ({ query }) => {
  const cfg = await config();
  let data = await ambilSemua('penugasan_mengajar', '*', (q) => {
    let x = q;
    if (query.kelas_id) x = x.eq('kelas_id', query.kelas_id);
    if (query.user_id) x = x.eq('user_id', query.user_id);
    return x;
  });
  data = data.filter((p) => String(p.status || 'aktif') !== 'nonaktif' && (!p.tahun_ajaran || p.tahun_ajaran === cfg.tahun_ajaran_aktif) && (!p.semester || p.semester === cfg.semester_aktif));
  const [users, kelas] = await Promise.all([ambilSemua('users', 'user_id,nama'), ambilSemua('kelas', 'kelas_id,nama_kelas')]);
  const nu = Object.fromEntries(users.map((u) => [u.user_id, u.nama])), nk = Object.fromEntries(kelas.map((k) => [k.kelas_id, k.nama_kelas]));
  return {
    penugasan: data.map(({ _created_at, ...p }) => ({ ...p, nama_guru: nu[p.user_id] || '', nama_kelas: nk[p.kelas_id] || '' }))
      .sort((a, b) => HARI.indexOf(a.hari) - HARI.indexOf(b.hari) || Number(a.jam_ke_mulai) - Number(b.jam_ke_mulai)),
    hari: HARI
  };
}, KOOR);

/** POST /api/penugasan-simpan { penugasan_id?, user_id, kelas_id, mapel, hari, jam_ke_mulai, jam_ke_selesai } — cegah bentrok jadwal. */
export const penugasanSimpan = api(async ({ sesi, body }) => {
  const uid = teks(body.user_id, 30), kid = teks(body.kelas_id, 30), mapel = teks(body.mapel, 80), hari = teks(body.hari, 10);
  const m = Number(body.jam_ke_mulai), s = Number(body.jam_ke_selesai || body.jam_ke_mulai);
  if (!uid || !kid || !mapel) throw new GalatPengguna('Guru, kelas, dan mata pelajaran wajib diisi.');
  if (!HARI.includes(hari)) throw new GalatPengguna('Hari tidak dikenal.');
  if (!Number.isInteger(m) || !Number.isInteger(s) || m < 1 || s < m || s > 12) throw new GalatPengguna('Jam ke tidak valid.');
  const cfg = await config();
  const sama = (await ambilSemua('penugasan_mengajar', 'penugasan_id,user_id,kelas_id,hari,jam_ke_mulai,jam_ke_selesai,status,tahun_ajaran,semester', (q) => q.eq('hari', hari)))
    .filter((p) => p.penugasan_id !== body.penugasan_id && String(p.status || 'aktif') !== 'nonaktif' && (!p.tahun_ajaran || p.tahun_ajaran === cfg.tahun_ajaran_aktif) && (!p.semester || p.semester === cfg.semester_aktif)
      && Number(p.jam_ke_mulai) <= s && Number(p.jam_ke_selesai || p.jam_ke_mulai) >= m);
  if (sama.some((p) => p.kelas_id === kid)) throw new GalatPengguna('Kelas ini sudah punya jadwal lain pada jam tersebut.');
  if (sama.some((p) => p.user_id === uid)) throw new GalatPengguna('Guru ini sudah mengajar di kelas lain pada jam tersebut.');
  const isi = { user_id: uid, kelas_id: kid, mapel, hari, jam_ke_mulai: m, jam_ke_selesai: s, tahun_ajaran: cfg.tahun_ajaran_aktif || '', semester: cfg.semester_aktif || '', status: 'aktif' };
  if (body.penugasan_id) {
    await ubah('penugasan_mengajar', 'penugasan_id', teks(body.penugasan_id, 30), isi);
    return { pesan: 'Penugasan tersimpan.' };
  }
  const id = await idBaru('PGJ');
  await tambah('penugasan_mengajar', { ...isi, penugasan_id: id });
  // Pastikan guru memiliki peran Guru Mapel agar bisa mengisi absensi per sesi.
  const u = await ambilSatu('users', 'user_id', uid, 'roles');
  const r = pecahPeran(u?.roles);
  if (u && !r.includes('guru_mapel')) await ubah('users', 'user_id', uid, { roles: [...r, 'guru_mapel'].join(',') });
  await catatAktivitas(sesi.user_id, 'Kelas', `Menambah penugasan ${mapel} ${hari} jam ${m}-${s}`);
  return { penugasan_id: id, pesan: 'Penugasan ditambahkan.' };
}, KOOR_POST);

/** POST /api/penugasan-hapus { id } */
export const penugasanHapus = api(async ({ sesi, body }) => {
  await ubah('penugasan_mengajar', 'penugasan_id', teks(body.id, 30), { status: 'nonaktif' });
  await catatAktivitas(sesi.user_id, 'Kelas', 'Menghapus penugasan mengajar');
  return { pesan: 'Penugasan dihapus.' };
}, KOOR_POST);

/** GET /api/grup-wali-daftar */
export const grupWaliDaftar = api(async () => {
  const [grup, users] = await Promise.all([ambilSemua('bimbingan_wali', '*'), ambilSemua('users', 'user_id,nama')]);
  const nu = Object.fromEntries(users.map((u) => [u.user_id, u.nama]));
  const aktif = grup.filter((g) => String(g.status || 'aktif') !== 'nonaktif');
  const ids = [...new Set(aktif.flatMap((g) => String(g.siswa_ids || '').split(',').map((x) => x.trim()).filter(Boolean)))];
  const sis = ids.length ? Object.fromEntries((await ambilSemua('siswa', 'siswa_id,nama', (q) => q.in('siswa_id', ids.slice(0, 1500)))).map((s) => [s.siswa_id, s.nama])) : {};
  return {
    grup: aktif.map(({ _created_at, ...g }) => {
      const anggota = String(g.siswa_ids || '').split(',').map((x) => x.trim()).filter(Boolean);
      return { ...g, nama_guru: nu[g.guru_wali_user_id] || '', anggota: anggota.map((id) => ({ siswa_id: id, nama: sis[id] || id })) };
    }).sort((a, b) => String(a.nama_grup).localeCompare(String(b.nama_grup), 'id', { numeric: true }))
  };
}, KOOR);

/** POST /api/grup-wali-simpan { grup_id?, nama_grup, guru_wali_user_id, siswa_ids, deskripsi } — satu siswa hanya di satu kelompok. */
export const grupWaliSimpan = api(async ({ sesi, body }) => {
  const nama = teks(body.nama_grup, 80), guru = teks(body.guru_wali_user_id, 30);
  const ids = [...new Set((Array.isArray(body.siswa_ids) ? body.siswa_ids : String(body.siswa_ids || '').split(',')).map((x) => teks(x, 30)).filter(Boolean))];
  if (!nama || !guru) throw new GalatPengguna('Nama kelompok dan guru wali wajib diisi.');
  const lain = (await ambilSemua('bimbingan_wali', 'grup_id,nama_grup,siswa_ids,status')).filter((g) => g.grup_id !== body.grup_id && String(g.status || 'aktif') !== 'nonaktif');
  for (const g of lain) {
    const dobel = String(g.siswa_ids || '').split(',').map((x) => x.trim()).find((x) => ids.includes(x));
    if (dobel) throw new GalatPengguna(`Ada siswa yang sudah menjadi anggota kelompok ${g.nama_grup}.`);
  }
  const cfg = await config();
  const isi = { nama_grup: nama, guru_wali_user_id: guru, siswa_ids: ids.join(','), deskripsi: teks(body.deskripsi, 300), tahun_ajaran: cfg.tahun_ajaran_aktif || '' };
  let id = teks(body.grup_id, 30);
  if (id) await ubah('bimbingan_wali', 'grup_id', id, isi);
  else { id = await idBaru('GRP'); await tambah('bimbingan_wali', { ...isi, grup_id: id, status: 'aktif', created_at: stempelDb() }); }
  const u = await ambilSatu('users', 'user_id', guru, 'roles');
  const r = pecahPeran(u?.roles);
  if (u && !r.includes('guru_wali')) await ubah('users', 'user_id', guru, { roles: [...r, 'guru_wali'].join(',') });
  await catatAktivitas(sesi.user_id, 'Kelas', `Menyimpan kelompok guru wali ${nama}`);
  return { grup_id: id, pesan: `Kelompok ${nama} tersimpan (${ids.length} siswa).` };
}, KOOR_POST);

/** POST /api/grup-wali-hapus { id } */
export const grupWaliHapus = api(async ({ body }) => {
  await ubah('bimbingan_wali', 'grup_id', teks(body.id, 30), { status: 'nonaktif' });
  return { pesan: 'Kelompok dihapus.' };
}, KOOR_POST);

/* ══════════════════════ Pengguna (akun guru/staf) ══════════════════════ */

function sandiAcak() {
  const huruf = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz', angka = '23456789';
  let s = '';
  for (let i = 0; i < 7; i++) s += huruf[randomInt(huruf.length)];
  for (let i = 0; i < 3; i++) s += angka[randomInt(angka.length)];
  return s;
}

/** GET /api/pengguna-daftar */
export const penggunaDaftar = api(async () => {
  const [u, kelas] = await Promise.all([
    ambilSemua('users', 'user_id,username,nama,roles,role_utama,status,email,no_hp,nip,mapel,tgl_lahir,keterangan,harus_ganti_sandi,last_login,foto_url'),
    ambilSemua('kelas', 'nama_kelas,wali_kelas_user_id,status')
  ]);
  const wali = {};
  kelas.filter((k) => String(k.status || 'aktif') !== 'nonaktif').forEach((k) => { if (k.wali_kelas_user_id) wali[k.wali_kelas_user_id] = k.nama_kelas; });
  return {
    pengguna: u.map((x) => ({
      ...x, roles: pecahPeran(x.roles), tgl_lahir: tglNormal(x.tgl_lahir) || '', wali_kelas: wali[x.user_id] || '',
      sandi_sementara: String(x.harus_ganti_sandi).toLowerCase() === 'ya'
    })).sort((a, b) => (a.status === 'menunggu' ? -1 : 0) - (b.status === 'menunggu' ? -1 : 0) || String(a.nama).localeCompare(String(b.nama), 'id')),
    peran: PERAN_INTERNAL.map((id) => ({ id, ...PERAN[id] }))
  };
}, KOOR);

/** POST /api/pengguna-simpan — akun baru mendapat sandi sementara yang ditampilkan sekali. */
export const penggunaSimpan = api(async ({ sesi, body }) => {
  const nama = teks(body.nama, 150), username = teks(body.username, 60);
  const roles = [...new Set((Array.isArray(body.roles) ? body.roles : []).filter(Boolean))];
  if (!nama) throw new GalatPengguna('Nama lengkap wajib diisi.');
  if (!username || /\s/.test(username) || username.length < 4) throw new GalatPengguna('Nama pengguna minimal 4 karakter tanpa spasi.');
  if (!roles.length) throw new GalatPengguna('Pilih minimal satu peran.');
  if (roles.some((r) => !PERAN_INTERNAL.includes(r))) throw new GalatPengguna('Ada peran yang tidak dikenal.');
  const email = teks(body.email, 120);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new GalatPengguna('Format email tidak valid.');
  const nip = teks(body.nip, 30).replace(/\s/g, '');
  if (nip && !/^\d{18}$/.test(nip)) throw new GalatPengguna('NIP harus 18 digit angka (kosongkan bila tidak ada).');
  const semua = await ambilSemua('users', 'user_id,username,email,roles,status');
  if (semua.some((u) => u.user_id !== body.user_id && String(u.username).toLowerCase() === username.toLowerCase())) throw new GalatPengguna(`Nama pengguna "${username}" sudah dipakai.`);
  if (email && semua.some((u) => u.user_id !== body.user_id && String(u.email || '').toLowerCase() === email.toLowerCase())) throw new GalatPengguna('Email ini sudah dipakai akun lain.');
  const roleUtama = roles.includes(body.role_utama) ? body.role_utama : roles[0];
  const isi = {
    username, nama, jalur: JALUR_PERAN[roleUtama], roles: roles.join(','), role_utama: roleUtama, email, no_hp: cekHp('No. HP', body.no_hp),
    nip, mapel: teks(body.mapel, 80), tgl_lahir: tglNormal(body.tgl_lahir) || '', keterangan: teks(body.keterangan, 300), updated_at: stempelDb()
  };
  if (body.user_id) {
    const lama = semua.find((u) => u.user_id === body.user_id);
    if (!lama) throw new GalatPengguna('Akun tidak ditemukan.', 404);
    if (pecahPeran(lama.roles).includes('koordinator') && !roles.includes('koordinator')
      && !semua.some((u) => u.user_id !== lama.user_id && String(u.status).toLowerCase() === 'aktif' && pecahPeran(u.roles).includes('koordinator'))) {
      throw new GalatPengguna('Harus tetap ada minimal satu Koordinator BK aktif.');
    }
    await ubah('users', 'user_id', lama.user_id, isi);
    await catatAktivitas(sesi.user_id, 'Pengguna', `Mengubah akun ${nama}`);
    return { user_id: lama.user_id, pesan: `Perubahan akun ${nama} tersimpan.` };
  }
  const sandi = teks(body.sandi, 64) || sandiAcak();
  const salah = validasiSandi(sandi);
  if (salah) throw new GalatPengguna(salah);
  const salt = buatSalt();
  const id = await idBaru('USR');
  await tambah('users', { ...isi, user_id: id, password_hash: hashSandi(sandi, salt), salt, status: 'aktif', harus_ganti_sandi: 'ya', sandi_sementara: sandi, created_at: stempelDb(), created_by: sesi.user_id });
  await kirimNotifikasi({ user_id: id, role: roleUtama, judul: 'Akun SIMBK Anda sudah aktif', isi: 'Ganti kata sandi sementara Anda pada menu Profil setelah masuk pertama kali.', kategori: 'sistem' });
  await catatAktivitas(sesi.user_id, 'Pengguna', `Membuat akun ${nama}`);
  return { user_id: id, username, sandi, pesan: `Akun ${nama} berhasil dibuat.` };
}, KOOR_POST);

/** POST /api/pengguna-reset { id } — sandi sementara baru, ditampilkan sekali. */
export const penggunaReset = api(async ({ sesi, body }) => {
  const u = await ambilSatu('users', 'user_id', teks(body.id, 30), 'user_id,username,nama,role_utama');
  if (!u) throw new GalatPengguna('Akun tidak ditemukan.', 404);
  const sandi = sandiAcak(), salt = buatSalt();
  await ubah('users', 'user_id', u.user_id, { password_hash: hashSandi(sandi, salt), salt, harus_ganti_sandi: 'ya', sandi_sementara: sandi, ingat_token: '', updated_at: stempelDb() });
  await kirimNotifikasi({ user_id: u.user_id, role: u.role_utama, judul: 'Kata sandi Anda diatur ulang', isi: 'Koordinator BK mengatur ulang kata sandi akun Anda. Gantilah setelah masuk.', kategori: 'sistem', tone: 'warn' });
  await catatAktivitas(sesi.user_id, 'Pengguna', `Mengatur ulang sandi ${u.nama}`);
  return { username: u.username, sandi, pesan: `Kata sandi ${u.nama} berhasil diatur ulang.` };
}, KOOR_POST);

/** POST /api/pengguna-status { id, status: aktif|nonaktif } — juga menyetujui pendaftaran (menunggu → aktif). */
export const penggunaStatus = api(async ({ sesi, body }) => {
  if (!['aktif', 'nonaktif'].includes(body.status)) throw new GalatPengguna('Status tidak dikenal.');
  const u = await ambilSatu('users', 'user_id', teks(body.id, 30), 'user_id,nama,roles,status,role_utama');
  if (!u) throw new GalatPengguna('Akun tidak ditemukan.', 404);
  if (u.user_id === sesi.user_id) throw new GalatPengguna('Anda tidak dapat mengubah status akun Anda sendiri.');
  if (body.status === 'nonaktif' && pecahPeran(u.roles).includes('koordinator')) {
    const lain = (await ambilSemua('users', 'user_id,roles,status')).filter((x) => x.user_id !== u.user_id && String(x.status).toLowerCase() === 'aktif' && pecahPeran(x.roles).includes('koordinator'));
    if (!lain.length) throw new GalatPengguna('Harus tetap ada minimal satu Koordinator BK aktif.');
  }
  await ubah('users', 'user_id', u.user_id, { status: body.status, updated_at: stempelDb() });
  if (u.status === 'menunggu' && body.status === 'aktif') {
    await kirimNotifikasi({ user_id: u.user_id, role: u.role_utama, judul: 'Pendaftaran akun disetujui', isi: 'Akun SIMBK Anda sudah aktif. Silakan masuk.', kategori: 'sistem' });
  }
  await catatAktivitas(sesi.user_id, 'Pengguna', `${body.status === 'aktif' ? 'Mengaktifkan' : 'Menonaktifkan'} akun ${u.nama}`);
  return { pesan: `Akun ${u.nama} kini ${body.status}.` };
}, KOOR_POST);

/* ══════════════════════ Pengaturan sekolah ══════════════════════ */

export const KUNCI_PENGATURAN = [
  ['nama_sekolah', 'Nama sekolah'], ['npsn_sekolah', 'NPSN'], ['akreditasi_sekolah', 'Akreditasi'], ['alamat_sekolah', 'Alamat sekolah'],
  ['kode_pos_sekolah', 'Kode pos'], ['telepon_sekolah', 'Telepon'], ['email_sekolah', 'Email sekolah'], ['website_sekolah', 'Laman/website'],
  ['nama_pemerintah', 'Nama pemerintah daerah (kop)'], ['nama_dinas', 'Nama dinas (kop)'], ['kota_ttd', 'Kota pada tanda tangan'],
  ['nama_kepala_sekolah', 'Nama kepala sekolah'], ['nip_kepala_sekolah', 'NIP kepala sekolah'], ['nama_koordinator_bk', 'Nama Koordinator BK'],
  ['tahun_ajaran_aktif', 'Tahun ajaran aktif'], ['semester_aktif', 'Semester aktif'], ['logo_url', 'URL logo sekolah'],
  ['logo_kiri_url', 'URL logo kiri kop'], ['logo_kanan_url', 'URL logo kanan kop'], ['folder_drive_id', 'Folder Google Drive (URL/ID)'],
  ['jam_batas_absen', 'Batas jam absensi harian'], ['durasi_sesi_jam', 'Durasi sesi masuk (jam)']
];

/** GET /api/pengaturan */
export const pengaturanBaca = api(async () => {
  const rows = await ambilSemua('config', 'key,value');
  const nilai = Object.fromEntries(rows.map((r) => [r.key, r.value ?? '']));
  return { kolom: KUNCI_PENGATURAN.map(([key, label]) => ({ key, label, value: nilai[key] ?? '' })) };
}, KOOR);

/** POST /api/pengaturan-simpan { nilai: {key: value} } */
export const pengaturanSimpan = api(async ({ sesi, body }) => {
  const v = body.nilai && typeof body.nilai === 'object' ? body.nilai : {};
  const kunci = KUNCI_PENGATURAN.map(([k]) => k).filter((k) => k in v);
  const cek = (k, pola, pesan) => { if (v[k] !== undefined && String(v[k]).trim() && !pola.test(String(v[k]).trim())) throw new GalatPengguna(pesan); };
  cek('tahun_ajaran_aktif', /^\d{4}\/\d{4}$/, 'Tahun ajaran ditulis seperti 2026/2027.');
  cek('semester_aktif', /^(Ganjil|Genap)$/, 'Semester harus Ganjil atau Genap.');
  cek('npsn_sekolah', /^\d{8}$/, 'NPSN harus 8 digit angka.');
  cek('jam_batas_absen', /^\d{1,2}:\d{2}$/, 'Batas jam absensi ditulis seperti 08:00.');
  cek('durasi_sesi_jam', /^\d{1,2}$/, 'Durasi sesi berupa angka jam (1–72).');
  cek('email_sekolah', /^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Format email sekolah tidak valid.');
  for (const k of ['logo_url', 'logo_kiri_url', 'logo_kanan_url']) cek(k, /^https:\/\//, 'URL logo harus diawali https://');
  if (!teks(v.nama_sekolah ?? 'x')) throw new GalatPengguna('Nama sekolah wajib diisi.');
  const ada = new Set((await ambilSemua('config', 'key')).map((r) => r.key));
  const kini = stempelDb();
  for (const k of kunci) {
    const isi = teks(v[k], 500);
    if (ada.has(k)) await ubah('config', 'key', k, { value: isi, updated_at: kini });
    else await tambah('config', { key: k, value: isi, keterangan: KUNCI_PENGATURAN.find(([x]) => x === k)[1], updated_at: kini });
  }
  _setKlien(db()); // kosongkan cache pengaturan agar langsung berlaku
  await catatAktivitas(sesi.user_id, 'Pengaturan', `Memperbarui pengaturan sekolah (${kunci.length} isian)`);
  return { pesan: 'Pengaturan sekolah tersimpan.' };
}, KOOR_POST);
