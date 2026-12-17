/**
 * Manajemen kasus (padanan Kasus.gs):
 *   1. Laporan Kejadian dicatat staf atau siswa (siswa boleh anonim).
 *   2. Masuk ke antrean Guru BK pembina kelas siswa terlapor.
 *   3. Guru BK menutup langsung ATAU mengeskalasi jadi Kartu Masalah.
 *   4. Kartu Masalah dipantau sampai selesai; tiap pertemuan = satu Kartu Konseling.
 *   5. Catatan Masalah: catatan naratif ringan (TANPA poin), jalur terpisah.
 *
 * Visibilitas Kartu Masalah: hanya_bk | info (staf dalam cakupan boleh
 * membaca) | terbuka. Wakasek/Kepsek TIDAK PERNAH melihat narasi — hanya
 * rekap jumlah per kategori/tingkat (kode etik konseling).
 * Identitas pelapor anonim tidak pernah dikirim ke staf mana pun.
 */
import { api, GalatPengguna } from '../http.js';
import { ambilSemua, ambilSatu, idBaru, tambah, ubah, hapus } from '../db.js';
import { hariIni, tglNormal, stempelDb } from '../waktu.js';
import { catatAktivitas } from '../aktivitas.js';
import { cakupanKelasId, dalamCakupan, perananSiswa, kirimNotifikasi } from '../cakupan.js';

export const KATEGORI_MASALAH = ['Pribadi', 'Sosial', 'Belajar', 'Karier', 'Pelanggaran Tata Tertib', 'Kehadiran', 'Kesehatan', 'Lainnya'];
export const BIDANG_LAYANAN = ['Pribadi', 'Sosial', 'Belajar', 'Karier'];
export const TINGKAT_MASALAH = ['Ringan', 'Sedang', 'Berat'];
const STATUS_KEJADIAN = ['baru', 'diproses', 'selesai'];
const STATUS_KASUS = ['terbuka', 'ditangani', 'selesai'];
const VISIBILITAS = ['hanya_bk', 'info', 'terbuka'];
const KATEGORI_CATATAN = ['Masalah Ringan', 'Pelanggaran Tata Tertib', 'Prestasi/Positif', 'Perhatian Khusus'];
const PELAPOR = ['koordinator', 'guru_bk', 'wali_kelas', 'guru_mapel', 'guru_wali', 'siswa', 'ketua_kelas', 'wakil_ketua_kelas'];
const PENCATAT = ['koordinator', 'guru_bk', 'wali_kelas', 'guru_mapel', 'guru_wali'];
const LABEL_MODE = {
  formulir: 'Laporan kejadian', siswa: 'Laporan siswa', anonim: 'Laporan anonim', curhat: 'Curhat',
  chat_bk: 'Ingin mengobrol dengan Guru BK', pesan: 'Pesan untuk Guru BK', atur_konseling: 'Minta jadwal konseling'
};
const BK = ['koordinator', 'guru_bk'];

const teks = (v, maks = 4000) => String(v ?? '').trim().slice(0, maks);
const pisahId = (v) => (Array.isArray(v) ? v : String(v || '').split(',')).map((x) => String(x).trim()).filter(Boolean);
const urutTurun = (k) => (a, b) => String(b[k] || '').localeCompare(String(a[k] || ''));

/** Ambil baris berdasarkan daftar id, dipecah per 150 agar alamat permintaan tidak terlalu panjang. */
async function ambilPerId(tabel, kolom, kolomId, ids) {
  const unik = [...new Set(ids.filter(Boolean))];
  const hasil = [];
  for (let i = 0; i < unik.length; i += 150) hasil.push(...await ambilSemua(tabel, kolom, (q) => q.in(kolomId, unik.slice(i, i + 150))));
  return hasil;
}
async function petaSiswa(ids) {
  const s = await ambilPerId('siswa', 'siswa_id,nisn,nama,jk,kelas_id', 'siswa_id', ids);
  return Object.fromEntries(s.map((x) => [x.siswa_id, x]));
}
async function petaKelas() {
  return Object.fromEntries((await ambilSemua('kelas', 'kelas_id,nama_kelas,guru_bk_user_id')).map((k) => [k.kelas_id, k]));
}
async function petaUser(ids) {
  return Object.fromEntries((await ambilPerId('users', 'user_id,nama', 'user_id', ids)).map((u) => [u.user_id, u.nama]));
}
function saringTanggal(data, kolom, dari, sampai) {
  const d = tglNormal(dari), s = tglNormal(sampai);
  return data.filter((x) => { const t = tglNormal(x[kolom]) || ''; return (!d || t >= d) && (!s || t <= s); });
}

/* ══════════ Opsi & pencarian siswa ══════════ */

/** GET /api/kasus-opsi — pilihan dropdown + kelas dalam cakupan untuk filter. */
export const opsi = api(async ({ sesi }) => {
  const cakupan = await cakupanKelasId(sesi);
  const kelas = (await ambilSemua('kelas', 'kelas_id,nama_kelas,status'))
    .filter((k) => String(k.status || 'aktif') !== 'nonaktif' && dalamCakupan(cakupan, k.kelas_id))
    .sort((a, b) => String(a.nama_kelas).localeCompare(String(b.nama_kelas), 'id', { numeric: true }))
    .map((k) => ({ kelas_id: k.kelas_id, nama_kelas: k.nama_kelas }));
  return {
    kategori: KATEGORI_MASALAH, bidang: BIDANG_LAYANAN, tingkat: TINGKAT_MASALAH, statusKejadian: STATUS_KEJADIAN,
    statusKasus: STATUS_KASUS, visibilitas: VISIBILITAS, kategoriCatatan: KATEGORI_CATATAN, kelas, hari_ini: hariIni()
  };
}, { sesi: true });

/**
 * GET /api/kasus-siswa?q=&untuk=lapor|catatan|kartu — cari siswa aktif (maks. 30).
 * Siswa & Guru BK/Koordinator boleh melaporkan siswa mana pun se-sekolah;
 * staf lain dan keperluan catatan/kartu dibatasi cakupan kelas.
 */
export const cariSiswa = api(async ({ sesi, query }) => {
  const q = teks(query.q, 60);
  const untuk = ['lapor', 'catatan', 'kartu'].includes(query.untuk) ? query.untuk : 'lapor';
  if (q.length < 2) return { siswa: [] };
  let cakupan = await cakupanKelasId(sesi);
  if (untuk === 'lapor' && (perananSiswa(sesi) || BK.includes(sesi.role))) cakupan = null;
  if (untuk === 'kartu' && !BK.includes(sesi.role)) throw new GalatPengguna('Hanya Guru BK dan Koordinator BK yang membuka kartu masalah.', 403);
  if (cakupan && !cakupan.length) return { siswa: [] };
  const aman = q.replace(/[%,()]/g, ' ');
  const baris = await ambilSemua('siswa', 'siswa_id,nisn,nama,jk,kelas_id', (x) => {
    let y = x.eq('status', 'aktif').or(`nama.ilike.%${aman}%,nisn.ilike.%${aman}%`);
    if (cakupan) y = y.in('kelas_id', cakupan);
    return y.order('nama').limit(30);
  });
  const kelas = await petaKelas();
  // Siswa yang melapor cukup tahu nama & kelas, bukan NISN siswa lain.
  return {
    siswa: baris.slice(0, 30).map((s) => ({
      siswa_id: s.siswa_id, nama: s.nama, nama_kelas: kelas[s.kelas_id]?.nama_kelas || '',
      ...(perananSiswa(sesi) ? {} : { nisn: s.nisn || '', jk: s.jk || '' })
    }))
  };
}, { sesi: true });

/* ══════════ Laporan Kejadian ══════════ */

/** POST /api/kejadian-buat { judul, siswa_ids, uraian, lokasi, tanggal_kejadian, waktu_kejadian, anonim } */
export const kejadianBuat = api(async ({ sesi, body }) => {
  if (!PELAPOR.includes(sesi.role)) throw new GalatPengguna('Peran Anda tidak dapat membuat laporan kejadian.', 403);
  const dariSiswa = perananSiswa(sesi);
  const ids = [...new Set(pisahId(body.siswa_ids))].slice(0, 20);
  const judul = teks(body.judul, 150), uraian = teks(body.uraian);
  if (!judul) throw new GalatPengguna('Judul laporan wajib diisi.');
  if (!ids.length) throw new GalatPengguna('Pilih minimal satu siswa terlapor.');
  if (!uraian) throw new GalatPengguna('Uraian kejadian wajib diisi.');
  const tglKejadian = tglNormal(body.tanggal_kejadian) || hariIni();
  if (tglKejadian > hariIni()) throw new GalatPengguna('Tanggal kejadian tidak boleh melewati hari ini.');
  const waktu = teks(body.waktu_kejadian, 5);
  if (waktu && !/^\d{2}:\d{2}$/.test(waktu)) throw new GalatPengguna('Format waktu kejadian tidak valid.');

  const siswa = await petaSiswa(ids);
  if (ids.some((id) => !siswa[id])) throw new GalatPengguna('Salah satu siswa terlapor tidak ditemukan.');
  if (!dariSiswa && !BK.includes(sesi.role)) {
    const cakupan = await cakupanKelasId(sesi);
    if (ids.some((id) => !dalamCakupan(cakupan, siswa[id].kelas_id))) throw new GalatPengguna('Ada siswa di luar kelas/binaan Anda.', 403);
  }
  const pertama = siswa[ids[0]];
  const anonim = dariSiswa && body.anonim ? 'ya' : 'tidak';
  const id = await idBaru('KEJ');
  await tambah('laporan_kejadian', {
    kejadian_id: id, tanggal_lapor: hariIni(), sumber: sesi.role,
    pelapor_user_id: dariSiswa ? '' : (sesi.user_id || ''), pelapor_siswa_id: dariSiswa ? sesi.siswa_id : '',
    mode: dariSiswa ? 'siswa' : 'formulir', anonim, siswa_terlapor_ids: ids.join(','), kelas_id: pertama.kelas_id,
    judul, uraian, lokasi: teks(body.lokasi, 150), tanggal_kejadian: tglKejadian, waktu_kejadian: waktu,
    lampiran_id: '', status: 'baru', ditangani_user_id: '', tanggal_tindak_lanjut: '', catatan_bk: '', kartu_masalah_id: '',
    created_at: stempelDb()
  });
  const kelas = await ambilSatu('kelas', 'kelas_id', pertama.kelas_id, 'guru_bk_user_id');
  if (kelas?.guru_bk_user_id) {
    await kirimNotifikasi({
      user_id: kelas.guru_bk_user_id, judul: 'Laporan kejadian baru',
      isi: `${judul} — ${anonim === 'ya' ? 'Siswa (anonim)' : pertama.nama}${ids.length > 1 ? ' dkk.' : ''}`,
      kategori: 'kasus', tone: 'warn', kirim_email: true, ref_modul: 'kasus', ref_id: id
    });
  }
  await catatAktivitas(sesi.user_id, 'Kasus', `Membuat laporan kejadian: ${judul}`);
  return { kejadian_id: id, pesan: 'Laporan kejadian terkirim ke Guru BK.' };
}, { metode: 'POST', sesi: true });

/**
 * GET /api/kejadian-daftar?mode=saya|masuk&status=&kelas_id=&dari=&sampai=&cari=
 *  - siswa: selalu hanya laporannya sendiri
 *  - mode=masuk (Guru BK: kelas binaan, Koordinator: semua)
 *  - selain itu: laporan yang pernah dikirim sendiri
 */
export const kejadianDaftar = api(async ({ sesi, query }) => {
  let data;
  const masuk = query.mode === 'masuk';
  if (perananSiswa(sesi)) {
    data = await ambilSemua('laporan_kejadian', '*', (q) => q.eq('pelapor_siswa_id', sesi.siswa_id));
  } else if (masuk) {
    if (!BK.includes(sesi.role)) throw new GalatPengguna('Laporan masuk hanya untuk Guru BK dan Koordinator BK.', 403);
    const cakupan = await cakupanKelasId(sesi);
    if (cakupan && !cakupan.length) return { laporan: [] };
    data = await ambilSemua('laporan_kejadian', '*', (q) => (cakupan ? q.in('kelas_id', cakupan) : q));
  } else if (PELAPOR.includes(sesi.role)) {
    data = await ambilSemua('laporan_kejadian', '*', (q) => q.eq('pelapor_user_id', sesi.user_id));
  } else {
    return { laporan: [] };
  }
  if (STATUS_KEJADIAN.includes(query.status)) data = data.filter((k) => k.status === query.status);
  if (query.kelas_id) data = data.filter((k) => k.kelas_id === query.kelas_id);
  data = saringTanggal(data, 'tanggal_lapor', query.dari, query.sampai);

  const sis = await petaSiswa(data.flatMap((k) => [...pisahId(k.siswa_terlapor_ids), k.pelapor_siswa_id]));
  const kelas = await petaKelas();
  const user = await petaUser(data.map((k) => k.pelapor_user_id));
  const cari = teks(query.cari, 60).toLowerCase();
  const hasil = data.map((k) => {
    const ids = pisahId(k.siswa_terlapor_ids);
    const nama = ids.map((id) => sis[id]?.nama || '(siswa tidak ditemukan)');
    const sendiri = perananSiswa(sesi) && k.pelapor_siswa_id === sesi.siswa_id;
    const pelapor = k.pelapor_user_id ? (user[k.pelapor_user_id] || '-') : (sis[k.pelapor_siswa_id]?.nama || '-');
    return {
      kejadian_id: k.kejadian_id, tanggal_lapor: tglNormal(k.tanggal_lapor), tanggal_kejadian: tglNormal(k.tanggal_kejadian) || '',
      waktu_kejadian: k.waktu_kejadian || '', status: k.status, sumber: k.sumber, mode_label: LABEL_MODE[k.mode] || k.mode || '',
      anonim: k.anonim === 'ya', nama_pelapor: k.anonim === 'ya' && !sendiri ? 'Anonim' : pelapor,
      nama_siswa: nama, kelas_id: k.kelas_id, nama_kelas: kelas[k.kelas_id]?.nama_kelas || '',
      judul: k.judul, lokasi: k.lokasi || '', kartu_masalah_id: k.kartu_masalah_id || ''
    };
  }).filter((k) => !cari || k.judul.toLowerCase().includes(cari) || k.nama_siswa.join(' ').toLowerCase().includes(cari))
    .sort((a, b) => String(b.tanggal_lapor).localeCompare(String(a.tanggal_lapor)) || String(b.kejadian_id).localeCompare(String(a.kejadian_id)));
  return { laporan: hasil };
}, { sesi: true });

async function kejadianBoleh(sesi, k) {
  const pelapor = (sesi.user_id && k.pelapor_user_id === sesi.user_id) || (perananSiswa(sesi) && k.pelapor_siswa_id === sesi.siswa_id);
  let bk = sesi.role === 'koordinator';
  if (sesi.role === 'guru_bk') bk = dalamCakupan(await cakupanKelasId(sesi), k.kelas_id);
  return { pelapor, bk };
}

/** GET /api/kejadian-detail?id= */
export const kejadianDetail = api(async ({ sesi, query }) => {
  const k = await ambilSatu('laporan_kejadian', 'kejadian_id', teks(query.id, 30));
  if (!k) throw new GalatPengguna('Laporan kejadian tidak ditemukan.', 404);
  const { pelapor, bk } = await kejadianBoleh(sesi, k);
  if (!pelapor && !bk) throw new GalatPengguna('Anda tidak berwenang melihat laporan ini.', 403);
  const ids = pisahId(k.siswa_terlapor_ids);
  const sis = await petaSiswa([...ids, k.pelapor_siswa_id]);
  const kelas = await petaKelas();
  const user = await petaUser([k.pelapor_user_id, k.ditangani_user_id]);
  const sembunyi = k.anonim === 'ya' && !pelapor;
  return {
    kejadian_id: k.kejadian_id, judul: k.judul, uraian: k.uraian, lokasi: k.lokasi || '',
    tanggal_lapor: tglNormal(k.tanggal_lapor), tanggal_kejadian: tglNormal(k.tanggal_kejadian) || '', waktu_kejadian: k.waktu_kejadian || '',
    status: k.status, mode_label: LABEL_MODE[k.mode] || k.mode || '', anonim: k.anonim === 'ya',
    nama_pelapor: sembunyi ? 'Anonim' : (k.pelapor_user_id ? user[k.pelapor_user_id] || '-' : sis[k.pelapor_siswa_id]?.nama || '-'),
    siswa_terlapor: ids.map((id) => ({ siswa_id: id, nama: sis[id]?.nama || '(tidak ditemukan)', nama_kelas: kelas[sis[id]?.kelas_id]?.nama_kelas || '' })),
    nama_kelas: kelas[k.kelas_id]?.nama_kelas || '',
    catatan_bk: k.catatan_bk || '', tanggal_tindak_lanjut: tglNormal(k.tanggal_tindak_lanjut) || '',
    nama_penanganan: user[k.ditangani_user_id] || '', kartu_masalah_id: k.kartu_masalah_id || '',
    bisa_tindak: bk && k.status !== 'selesai'
  };
}, { sesi: true });

/** POST /api/kejadian-tindak { id, aksi: selesai_langsung|eskalasi, catatan } */
export const kejadianTindak = api(async ({ sesi, body }) => {
  if (!BK.includes(sesi.role)) throw new GalatPengguna('Hanya Guru BK dan Koordinator BK yang menindaklanjuti laporan.', 403);
  const k = await ambilSatu('laporan_kejadian', 'kejadian_id', teks(body.id, 30));
  if (!k) throw new GalatPengguna('Laporan kejadian tidak ditemukan.', 404);
  if (!(await kejadianBoleh(sesi, k)).bk) throw new GalatPengguna('Anda tidak berwenang menindaklanjuti laporan ini.', 403);
  if (!['selesai_langsung', 'eskalasi'].includes(body.aksi)) throw new GalatPengguna('Tindakan tidak dikenal.');
  if (k.status === 'selesai') throw new GalatPengguna('Laporan ini sudah ditutup.');
  const patch = { ditangani_user_id: sesi.user_id, catatan_bk: teks(body.catatan), tanggal_tindak_lanjut: hariIni() };

  if (body.aksi === 'selesai_langsung') {
    await ubah('laporan_kejadian', 'kejadian_id', k.kejadian_id, { ...patch, status: 'selesai' });
    await catatAktivitas(sesi.user_id, 'Kasus', `Menutup laporan kejadian tanpa eskalasi: ${k.judul}`);
    if (k.pelapor_user_id) await kirimNotifikasi({ user_id: k.pelapor_user_id, judul: 'Laporan Anda selesai ditangani', isi: k.judul, kategori: 'kasus', ref_modul: 'kasus', ref_id: k.kejadian_id });
    return { pesan: 'Laporan ditutup.' };
  }
  if (k.kartu_masalah_id) throw new GalatPengguna('Laporan ini sudah memiliki kartu masalah.');
  const ids = pisahId(k.siswa_terlapor_ids);
  const kartuId = await idBaru('KRT');
  const kini = stempelDb();
  await tambah('kartu_masalah', {
    kartu_id: kartuId, siswa_id: ids[0], kejadian_id: k.kejadian_id, tanggal_dibuka: hariIni(),
    kategori_masalah: 'Pelanggaran Tata Tertib', bidang: 'Pribadi', judul: k.judul, uraian_masalah: k.uraian, tingkat: 'Ringan',
    status: 'terbuka', visibilitas: 'hanya_bk', tindakan: '', pihak_terlibat: ids.slice(1).join(','), tanggal_selesai: '', hasil: '',
    user_id: sesi.user_id, created_at: kini, updated_at: kini
  });
  await ubah('laporan_kejadian', 'kejadian_id', k.kejadian_id, { ...patch, status: 'diproses', kartu_masalah_id: kartuId });
  if (k.pelapor_user_id) {
    await kirimNotifikasi({ user_id: k.pelapor_user_id, judul: 'Laporan Anda ditindaklanjuti', isi: `${k.judul} kini ditangani sebagai kartu masalah oleh Guru BK.`, kategori: 'kasus', ref_modul: 'kasus', ref_id: k.kejadian_id });
  }
  await catatAktivitas(sesi.user_id, 'Kasus', `Mengeskalasi laporan kejadian jadi kartu masalah: ${k.judul}`);
  return { kartu_id: kartuId, pesan: 'Kartu masalah baru dibuat. Lengkapi detailnya sekarang.' };
}, { metode: 'POST', sesi: true });

/* ══════════ Kartu Masalah ══════════ */

async function bolehKartu(sesi, kartu, kelasSiswa) {
  if (sesi.role === 'koordinator') return { lihat: true, ubah: true };
  if (['wakasek', 'kepsek'].includes(sesi.role) || perananSiswa(sesi) || sesi.jalur === 'ortu') return { lihat: false, ubah: false };
  const dalam = dalamCakupan(await cakupanKelasId(sesi), kelasSiswa);
  if (!dalam) return { lihat: false, ubah: false };
  if (sesi.role === 'guru_bk') return { lihat: true, ubah: true };
  return { lihat: kartu.visibilitas !== 'hanya_bk', ubah: false };
}

function validasiKartu(d, sebagian = false) {
  const cek = (nilai, daftar, nama) => {
    if ((nilai !== undefined || !sebagian) && !daftar.includes(nilai)) throw new GalatPengguna(`${nama} tidak dikenal.`);
  };
  cek(d.kategori_masalah, KATEGORI_MASALAH, 'Kategori masalah');
  cek(d.bidang, BIDANG_LAYANAN, 'Bidang layanan');
  cek(d.tingkat, TINGKAT_MASALAH, 'Tingkat masalah');
  cek(d.visibilitas, VISIBILITAS, 'Visibilitas');
  if (d.status !== undefined) cek(d.status, STATUS_KASUS, 'Status');
}

/** POST /api/kartu-buat — Guru BK/Koordinator membuka kartu langsung. */
export const kartuBuat = api(async ({ sesi, body }) => {
  if (!BK.includes(sesi.role)) throw new GalatPengguna('Hanya Guru BK dan Koordinator BK yang membuka kartu masalah.', 403);
  const s = await ambilSatu('siswa', 'siswa_id', teks(body.siswa_id, 30), 'siswa_id,nama,kelas_id');
  if (!s) throw new GalatPengguna('Siswa tidak ditemukan.');
  if (sesi.role === 'guru_bk' && !dalamCakupan(await cakupanKelasId(sesi), s.kelas_id)) throw new GalatPengguna('Siswa ini bukan binaan Anda.', 403);
  validasiKartu(body);
  const judul = teks(body.judul, 150), uraian = teks(body.uraian_masalah);
  if (!judul) throw new GalatPengguna('Judul kasus wajib diisi.');
  if (!uraian) throw new GalatPengguna('Uraian masalah wajib diisi.');
  const tgl = tglNormal(body.tanggal_dibuka) || hariIni();
  if (tgl > hariIni()) throw new GalatPengguna('Tanggal dibuka tidak boleh melewati hari ini.');
  const id = await idBaru('KRT');
  const kini = stempelDb();
  await tambah('kartu_masalah', {
    kartu_id: id, siswa_id: s.siswa_id, kejadian_id: teks(body.kejadian_id, 30), tanggal_dibuka: tgl,
    kategori_masalah: body.kategori_masalah, bidang: body.bidang, judul, uraian_masalah: uraian, tingkat: body.tingkat,
    status: 'terbuka', visibilitas: body.visibilitas, tindakan: teks(body.tindakan), pihak_terlibat: teks(body.pihak_terlibat, 500),
    tanggal_selesai: '', hasil: '', user_id: sesi.user_id, created_at: kini, updated_at: kini
  });
  await catatAktivitas(sesi.user_id, 'Kasus', `Membuka kartu masalah: ${judul}`);
  return { kartu_id: id, pesan: 'Kartu masalah dibuka.' };
}, { metode: 'POST', sesi: true });

/** POST /api/kartu-ubah { id, ...kolom yang diubah } */
export const kartuUbah = api(async ({ sesi, body }) => {
  const k = await ambilSatu('kartu_masalah', 'kartu_id', teks(body.id, 30));
  if (!k) throw new GalatPengguna('Kartu masalah tidak ditemukan.', 404);
  const s = await ambilSatu('siswa', 'siswa_id', k.siswa_id, 'kelas_id');
  if (!(await bolehKartu(sesi, k, s?.kelas_id)).ubah) throw new GalatPengguna('Anda tidak berwenang mengubah kartu masalah ini.', 403);
  const d = {};
  for (const kol of ['kategori_masalah', 'bidang', 'tingkat', 'visibilitas', 'status']) if (body[kol] !== undefined) d[kol] = body[kol];
  validasiKartu(d, true);
  const patch = { ...d, updated_at: stempelDb() };
  for (const kol of ['judul', 'uraian_masalah', 'tindakan', 'pihak_terlibat', 'hasil']) if (body[kol] !== undefined) patch[kol] = teks(body[kol], kol === 'judul' ? 150 : 4000);
  if (patch.judul === '') throw new GalatPengguna('Judul kasus wajib diisi.');
  if (patch.uraian_masalah === '') throw new GalatPengguna('Uraian masalah wajib diisi.');
  const status = patch.status || k.status;
  patch.tanggal_selesai = status === 'selesai' ? (k.status === 'selesai' ? (tglNormal(k.tanggal_selesai) || hariIni()) : hariIni()) : '';
  await ubah('kartu_masalah', 'kartu_id', k.kartu_id, patch);
  await catatAktivitas(sesi.user_id, 'Kasus', `Memperbarui kartu masalah: ${patch.judul || k.judul}`);
  return { pesan: status === 'selesai' && k.status !== 'selesai' ? 'Kartu masalah ditutup (selesai).' : 'Kartu masalah diperbarui.' };
}, { metode: 'POST', sesi: true });

/** GET /api/kartu-daftar?status=&kategori=&kelas_id=&dari=&sampai=&cari=&siswa_id= */
export const kartuDaftar = api(async ({ sesi, query }) => {
  if (['wakasek', 'kepsek'].includes(sesi.role)) throw new GalatPengguna('Peran ini melihat rekap kasus, bukan daftar detail.', 403);
  if (perananSiswa(sesi) || sesi.jalur === 'ortu') throw new GalatPengguna('Tidak tersedia untuk peran ini.', 403);
  const cakupan = await cakupanKelasId(sesi);
  let data = await ambilSemua('kartu_masalah', 'kartu_id,siswa_id,tanggal_dibuka,kategori_masalah,bidang,judul,tingkat,status,visibilitas,user_id');
  const sis = await petaSiswa(data.map((k) => k.siswa_id));
  data = data.filter((k) => {
    const kelas = sis[k.siswa_id]?.kelas_id;
    if (sesi.role === 'koordinator') return true;
    if (!dalamCakupan(cakupan, kelas)) return false;
    return sesi.role === 'guru_bk' || k.visibilitas !== 'hanya_bk';
  });
  if (query.siswa_id) data = data.filter((k) => k.siswa_id === query.siswa_id);
  if (query.kelas_id) data = data.filter((k) => sis[k.siswa_id]?.kelas_id === query.kelas_id);
  if (STATUS_KASUS.includes(query.status)) data = data.filter((k) => k.status === query.status);
  if (query.status === 'aktif') data = data.filter((k) => k.status !== 'selesai');
  if (KATEGORI_MASALAH.includes(query.kategori)) data = data.filter((k) => k.kategori_masalah === query.kategori);
  data = saringTanggal(data, 'tanggal_dibuka', query.dari, query.sampai);
  const cari = teks(query.cari, 60).toLowerCase();
  if (cari) data = data.filter((k) => String(sis[k.siswa_id]?.nama || '').toLowerCase().includes(cari) || String(k.judul).toLowerCase().includes(cari));
  const kelas = await petaKelas();
  const user = await petaUser(data.map((k) => k.user_id));
  return {
    kartu: data.map((k) => ({
      kartu_id: k.kartu_id, siswa_id: k.siswa_id, nama_siswa: sis[k.siswa_id]?.nama || '(tidak ditemukan)',
      nama_kelas: kelas[sis[k.siswa_id]?.kelas_id]?.nama_kelas || '', tanggal_dibuka: tglNormal(k.tanggal_dibuka),
      kategori_masalah: k.kategori_masalah, bidang: k.bidang, judul: k.judul, tingkat: k.tingkat, status: k.status,
      visibilitas: k.visibilitas, nama_guru: user[k.user_id] || '-', bisa_ubah: BK.includes(sesi.role)
    })).sort(urutTurun('tanggal_dibuka'))
  };
}, { sesi: true });

/** GET /api/kartu-detail?id= */
export const kartuDetail = api(async ({ sesi, query }) => {
  const k = await ambilSatu('kartu_masalah', 'kartu_id', teks(query.id, 30));
  if (!k) throw new GalatPengguna('Kartu masalah tidak ditemukan.', 404);
  const s = await ambilSatu('siswa', 'siswa_id', k.siswa_id, 'siswa_id,nisn,nama,jk,kelas_id');
  const hak = await bolehKartu(sesi, k, s?.kelas_id);
  if (!hak.lihat) throw new GalatPengguna('Anda tidak berwenang melihat kartu masalah ini.', 403);
  const kelas = await petaKelas();
  const pihak = pisahId(k.pihak_terlibat);
  const sisPihak = await petaSiswa(pihak);
  const konseling = (await ambilSemua('kartu_konseling', '*', (q) => q.eq('kartu_id', k.kartu_id)))
    .sort((a, b) => (parseInt(a.sesi_ke, 10) || 0) - (parseInt(b.sesi_ke, 10) || 0));
  const user = await petaUser([k.user_id, ...konseling.map((c) => c.user_id)]);
  return {
    ...k, tanggal_dibuka: tglNormal(k.tanggal_dibuka), tanggal_selesai: tglNormal(k.tanggal_selesai) || '',
    nisn: s?.nisn || '', jk: s?.jk || '', nama_siswa: s?.nama || '(tidak ditemukan)', nama_kelas: kelas[s?.kelas_id]?.nama_kelas || '',
    nama_guru: user[k.user_id] || '-', pihak_terlibat_nama: pihak.map((id) => sisPihak[id]?.nama || id), bisa_ubah: hak.ubah,
    riwayat_konseling: konseling.map((c) => ({
      konseling_id: c.konseling_id, sesi_ke: c.sesi_ke, tanggal: tglNormal(c.tanggal), waktu_mulai: c.waktu_mulai, waktu_selesai: c.waktu_selesai,
      jenis: c.jenis, pendekatan: c.pendekatan, masalah: c.masalah, proses: c.proses, hasil: c.hasil,
      rencana_tindak_lanjut: c.rencana_tindak_lanjut, tanggal_sesi_berikut: tglNormal(c.tanggal_sesi_berikut) || '', nama_guru: user[c.user_id] || ''
    }))
  };
}, { sesi: true });

/** GET /api/kartu-rekap?dari=&sampai= — hanya jumlah, tanpa narasi (Koordinator, Wakasek, Kepsek). */
export const kartuRekap = api(async ({ query }) => {
  let data = await ambilSemua('kartu_masalah', 'kategori_masalah,tingkat,status,tanggal_dibuka');
  data = saringTanggal(data, 'tanggal_dibuka', query.dari, query.sampai);
  const perKategori = {}, perTingkat = {};
  let selesai = 0;
  data.forEach((k) => {
    perKategori[k.kategori_masalah] = (perKategori[k.kategori_masalah] || 0) + 1;
    perTingkat[k.tingkat] = (perTingkat[k.tingkat] || 0) + 1;
    if (k.status === 'selesai') selesai++;
  });
  let kejadian = await ambilSemua('laporan_kejadian', 'status,tanggal_lapor');
  kejadian = saringTanggal(kejadian, 'tanggal_lapor', query.dari, query.sampai);
  return {
    total: data.length, terbuka: data.length - selesai, selesai, per_kategori: perKategori, per_tingkat: perTingkat,
    kejadian: { total: kejadian.length, baru: kejadian.filter((k) => k.status === 'baru').length, selesai: kejadian.filter((k) => k.status === 'selesai').length }
  };
}, { sesi: true, peran: ['koordinator', 'wakasek', 'kepsek'] });

/** POST /api/konseling-buat — satu sesi pertemuan pada kartu masalah. */
export const konselingBuat = api(async ({ sesi, body }) => {
  if (!BK.includes(sesi.role)) throw new GalatPengguna('Hanya Guru BK dan Koordinator BK yang mencatat sesi konseling.', 403);
  const k = await ambilSatu('kartu_masalah', 'kartu_id', teks(body.kartu_id, 30));
  if (!k) throw new GalatPengguna('Kartu masalah tidak ditemukan.', 404);
  const s = await ambilSatu('siswa', 'siswa_id', k.siswa_id, 'kelas_id');
  if (!(await bolehKartu(sesi, k, s?.kelas_id)).ubah) throw new GalatPengguna('Anda tidak berwenang mencatat sesi untuk kartu ini.', 403);
  if (k.status === 'selesai') throw new GalatPengguna('Kartu masalah ini sudah ditutup. Ubah statusnya dulu bila perlu menambah sesi.');
  const tanggal = tglNormal(body.tanggal);
  if (!tanggal) throw new GalatPengguna('Tanggal sesi wajib diisi.');
  if (tanggal > hariIni()) throw new GalatPengguna('Tanggal sesi tidak boleh melewati hari ini.');
  if (!teks(body.masalah)) throw new GalatPengguna('Masalah yang dibahas wajib diisi.');
  if (!teks(body.proses)) throw new GalatPengguna('Proses konseling wajib diisi.');
  const jam = (v) => { const t = teks(v, 5); if (t && !/^\d{2}:\d{2}$/.test(t)) throw new GalatPengguna('Format jam tidak valid.'); return t; };
  const sebelum = (await ambilSemua('kartu_konseling', 'konseling_id', (q) => q.eq('kartu_id', k.kartu_id))).length;
  const id = await idBaru('KSL');
  await tambah('kartu_konseling', {
    konseling_id: id, kartu_id: k.kartu_id, siswa_id: k.siswa_id, sesi_ke: String(sebelum + 1), tanggal,
    waktu_mulai: jam(body.waktu_mulai), waktu_selesai: jam(body.waktu_selesai), jenis: teks(body.jenis, 80), pendekatan: teks(body.pendekatan, 120),
    masalah: teks(body.masalah), proses: teks(body.proses), hasil: teks(body.hasil), rencana_tindak_lanjut: teks(body.rencana_tindak_lanjut),
    tanggal_sesi_berikut: tglNormal(body.tanggal_sesi_berikut) || '', user_id: sesi.user_id, created_at: stempelDb()
  });
  if (k.status === 'terbuka') await ubah('kartu_masalah', 'kartu_id', k.kartu_id, { status: 'ditangani', updated_at: stempelDb() });
  await catatAktivitas(sesi.user_id, 'Kasus', `Mencatat sesi konseling ke-${sebelum + 1} untuk kartu ${k.judul}`);
  return { konseling_id: id, sesi_ke: sebelum + 1, pesan: `Sesi konseling ke-${sebelum + 1} tercatat.` };
}, { metode: 'POST', sesi: true });

/* ══════════ Catatan Masalah (naratif, tanpa poin) ══════════ */

/** POST /api/catatan-buat { siswa_id, tanggal, kategori, narasi, tindakan, visibilitas } */
export const catatanBuat = api(async ({ sesi, body }) => {
  if (!PENCATAT.includes(sesi.role)) throw new GalatPengguna('Peran Anda tidak dapat menulis catatan siswa.', 403);
  const s = await ambilSatu('siswa', 'siswa_id', teks(body.siswa_id, 30), 'siswa_id,nama,kelas_id');
  if (!s) throw new GalatPengguna('Siswa tidak ditemukan.');
  if (sesi.role !== 'koordinator' && !dalamCakupan(await cakupanKelasId(sesi), s.kelas_id)) throw new GalatPengguna('Siswa ini di luar kelas/binaan Anda.', 403);
  if (!KATEGORI_CATATAN.includes(body.kategori)) throw new GalatPengguna('Kategori catatan tidak dikenal.');
  const narasi = teks(body.narasi);
  if (!narasi) throw new GalatPengguna('Uraian catatan wajib diisi — catatan ini naratif, bukan skor/poin.');
  const tanggal = tglNormal(body.tanggal) || hariIni();
  if (tanggal > hariIni()) throw new GalatPengguna('Tanggal catatan tidak boleh melewati hari ini.');
  // Guru selain BK selalu menulis catatan privat untuk BK; BK boleh memilih visibilitas.
  const visibilitas = BK.includes(sesi.role) && VISIBILITAS.includes(body.visibilitas) ? body.visibilitas : 'hanya_bk';
  const id = await idBaru('CTT');
  await tambah('catatan_masalah', {
    catatan_id: id, siswa_id: s.siswa_id, tanggal, kategori: body.kategori, narasi, tindakan: teks(body.tindakan),
    user_id: sesi.user_id, visibilitas, created_at: stempelDb()
  });
  await catatAktivitas(sesi.user_id, 'Kasus', `Mencatat ${body.kategori.toLowerCase()}: ${s.nama}`);
  return { catatan_id: id, pesan: 'Catatan tersimpan.' };
}, { metode: 'POST', sesi: true });

/** GET /api/catatan-daftar?kategori=&kelas_id=&dari=&sampai=&cari=&siswa_id= */
export const catatanDaftar = api(async ({ sesi, query }) => {
  if (!PENCATAT.includes(sesi.role)) throw new GalatPengguna('Tidak tersedia untuk peran ini.', 403);
  const cakupan = await cakupanKelasId(sesi);
  let data = await ambilSemua('catatan_masalah', '*');
  const sis = await petaSiswa(data.map((c) => c.siswa_id));
  data = data.filter((c) => {
    if (sesi.role === 'koordinator') return true;
    const dalam = dalamCakupan(cakupan, sis[c.siswa_id]?.kelas_id);
    if (sesi.role === 'guru_bk') return dalam;
    return c.user_id === sesi.user_id || (dalam && c.visibilitas !== 'hanya_bk');
  });
  if (query.siswa_id) data = data.filter((c) => c.siswa_id === query.siswa_id);
  if (query.kelas_id) data = data.filter((c) => sis[c.siswa_id]?.kelas_id === query.kelas_id);
  if (KATEGORI_CATATAN.includes(query.kategori)) data = data.filter((c) => c.kategori === query.kategori);
  data = saringTanggal(data, 'tanggal', query.dari, query.sampai);
  const cari = teks(query.cari, 60).toLowerCase();
  if (cari) data = data.filter((c) => String(sis[c.siswa_id]?.nama || '').toLowerCase().includes(cari) || String(c.narasi).toLowerCase().includes(cari));
  const kelas = await petaKelas();
  const user = await petaUser(data.map((c) => c.user_id));
  return {
    catatan: data.map((c) => ({
      catatan_id: c.catatan_id, siswa_id: c.siswa_id, nama_siswa: sis[c.siswa_id]?.nama || '(tidak ditemukan)',
      nama_kelas: kelas[sis[c.siswa_id]?.kelas_id]?.nama_kelas || '', tanggal: tglNormal(c.tanggal), kategori: c.kategori,
      narasi: c.narasi, tindakan: c.tindakan || '', nama_pencatat: user[c.user_id] || '-', visibilitas: c.visibilitas,
      bisa_hapus: c.user_id === sesi.user_id || sesi.role === 'koordinator'
    })).sort(urutTurun('tanggal'))
  };
}, { sesi: true });

/** POST /api/catatan-hapus { id } — hanya pembuat atau Koordinator. */
export const catatanHapus = api(async ({ sesi, body }) => {
  const c = await ambilSatu('catatan_masalah', 'catatan_id', teks(body.id, 30));
  if (!c) throw new GalatPengguna('Catatan tidak ditemukan.', 404);
  if (sesi.role !== 'koordinator' && c.user_id !== sesi.user_id) throw new GalatPengguna('Anda hanya bisa menghapus catatan yang Anda buat sendiri.', 403);
  await hapus('catatan_masalah', 'catatan_id', c.catatan_id);
  await catatAktivitas(sesi.user_id, 'Kasus', 'Menghapus catatan masalah');
  return { pesan: 'Catatan dihapus.' };
}, { metode: 'POST', sesi: true });
