/**
 * Layanan BK (padanan Jurnal.gs + Layanan.gs):
 *   - Jurnal Harian (Lampiran 33 POP BK 2016) — sasaran siswa atau kelas
 *   - RPL (Rencana Pelaksanaan Layanan) — draf → final
 *   - Laporan Pelaksanaan Layanan — boleh merujuk RPL, boleh tanpa RPL
 *
 * Data bersifat personal: Guru BK hanya melihat & mengubah miliknya sendiri.
 * Koordinator BK melihat semua dan boleh mencatat atas nama Guru BK lain.
 */
import { api, GalatPengguna, pecahPeran } from '../http.js';
import { ambilSemua, ambilSatu, idBaru, tambah, ubah, hapus, config } from '../db.js';
import { hariIni, tglNormal, stempelDb } from '../waktu.js';
import { catatAktivitas } from '../aktivitas.js';
import { cakupanKelasId, dalamCakupan } from '../cakupan.js';

export const JENIS_LAYANAN = [
  'Konseling Individual', 'Konseling Kelompok', 'Bimbingan Kelompok', 'Layanan Klasikal',
  'Bimbingan Kelas Besar/Lintas Kelas', 'Konsultasi', 'Kolaborasi', 'Alih Tangan Kasus (Referal)',
  'Kunjungan Rumah', 'Advokasi', 'Konferensi Kasus', 'Tugas Tambahan'
];
export const BIDANG_LAYANAN = ['Pribadi', 'Sosial', 'Belajar', 'Karier'];
export const KOMPONEN_LAYANAN = ['Layanan Dasar', 'Layanan Responsif', 'Perencanaan Individual', 'Dukungan Sistem'];
const BK = { sesi: true, peran: ['koordinator', 'guru_bk'] };
const BK_POST = { ...BK, metode: 'POST' };

const teks = (v, maks = 6000) => String(v ?? '').trim().slice(0, maks);
const pisahId = (v) => (Array.isArray(v) ? v : String(v || '').split(',')).map((x) => String(x).trim()).filter(Boolean);
const jam = (v) => { const t = teks(v, 5); if (t && !/^\d{2}:\d{2}$/.test(t)) throw new GalatPengguna('Format jam tidak valid (jj:mm).'); return t; };

function saringTanggal(data, kolom, dari, sampai) {
  const d = tglNormal(dari), s = tglNormal(sampai);
  return data.filter((x) => { const t = tglNormal(x[kolom]) || ''; return (!d || t >= d) && (!s || t <= s); });
}
async function petaKelas() {
  return Object.fromEntries((await ambilSemua('kelas', 'kelas_id,nama_kelas')).map((k) => [k.kelas_id, k.nama_kelas]));
}
async function petaUser() {
  return Object.fromEntries((await ambilSemua('users', 'user_id,nama,nip')).map((u) => [u.user_id, u]));
}
/** Pemilik data: Guru BK selalu dirinya; Koordinator boleh memilih Guru BK lain. */
async function pemilik(sesi, diminta) {
  if (sesi.role !== 'koordinator' || !diminta || diminta === sesi.user_id) return sesi.user_id;
  const u = await ambilSatu('users', 'user_id', teks(diminta, 30), 'user_id,roles,status');
  const r = pecahPeran(u?.roles);
  if (!u || String(u.status).toLowerCase() !== 'aktif' || !(r.includes('guru_bk') || r.includes('koordinator'))) throw new GalatPengguna('Guru BK yang dipilih tidak ditemukan.');
  return u.user_id;
}
function pastikanMilik(sesi, baris, apa) {
  if (!baris) throw new GalatPengguna(`${apa} tidak ditemukan.`, 404);
  if (sesi.role === 'guru_bk' && baris.user_id !== sesi.user_id) throw new GalatPengguna(`Anda tidak berwenang mengakses ${apa.toLowerCase()} milik guru lain.`, 403);
}
const saringPemilik = (sesi, q, userId) => (sesi.role === 'guru_bk' ? q.eq('user_id', sesi.user_id) : userId ? q.eq('user_id', userId) : q);

/** GET /api/layanan-opsi — pilihan dropdown, kelas dalam cakupan, daftar Guru BK (Koordinator). */
export const opsi = api(async ({ sesi }) => {
  const cakupan = await cakupanKelasId(sesi);
  const kelas = (await ambilSemua('kelas', 'kelas_id,nama_kelas,status'))
    .filter((k) => String(k.status || 'aktif') !== 'nonaktif')
    .sort((a, b) => String(a.nama_kelas).localeCompare(String(b.nama_kelas), 'id', { numeric: true }))
    .map((k) => ({ kelas_id: k.kelas_id, nama_kelas: k.nama_kelas, binaan: dalamCakupan(cakupan, k.kelas_id) }));
  let guru = [];
  if (sesi.role === 'koordinator') {
    guru = (await ambilSemua('users', 'user_id,nama,roles,status'))
      .filter((u) => String(u.status).toLowerCase() === 'aktif' && pecahPeran(u.roles).some((r) => r === 'guru_bk' || r === 'koordinator'))
      .map((u) => ({ user_id: u.user_id, nama: u.nama })).sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
  }
  const [topik, metode] = await Promise.all([
    ambilSemua('topik_materi', 'bidang,judul,no_urut').catch(() => []),
    ambilSemua('metode_media', 'jenis,nama,no_urut').catch(() => [])
  ]);
  const urut = (a, b) => (Number(a.no_urut) || 0) - (Number(b.no_urut) || 0);
  return {
    jenis: JENIS_LAYANAN, bidang: BIDANG_LAYANAN, komponen: KOMPONEN_LAYANAN, kelas, guru, hari_ini: hariIni(),
    topik: topik.sort(urut).map((t) => ({ bidang: t.bidang, judul: t.judul })),
    metode: metode.filter((m) => String(m.jenis).toLowerCase() === 'metode').sort(urut).map((m) => m.nama),
    media: metode.filter((m) => String(m.jenis).toLowerCase() === 'media').sort(urut).map((m) => m.nama)
  };
}, BK);

/* ══════════ Jurnal Harian ══════════ */

/** GET /api/jurnal-daftar?dari=&sampai=&jenis=&user_id= */
export const jurnalDaftar = api(async ({ sesi, query }) => {
  let data = await ambilSemua('jurnal_harian', 'jurnal_id,tanggal,user_id,waktu_mulai,waktu_selesai,jenis_layanan,bidang_layanan,sasaran,kelas_id,topik',
    (q) => saringPemilik(sesi, q, query.user_id));
  data = saringTanggal(data, 'tanggal', query.dari, query.sampai);
  if (query.jenis) data = data.filter((j) => j.jenis_layanan === query.jenis);
  const [kelas, user] = await Promise.all([petaKelas(), petaUser()]);
  return {
    jurnal: data.map((j) => ({ ...j, tanggal: tglNormal(j.tanggal), nama_kelas: kelas[j.kelas_id] || '', nama_guru: user[j.user_id]?.nama || '' }))
      .sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)) || String(b.waktu_mulai || '').localeCompare(String(a.waktu_mulai || '')))
  };
}, BK);

/** GET /api/jurnal-detail?id= */
export const jurnalDetail = api(async ({ sesi, query }) => {
  const j = await ambilSatu('jurnal_harian', 'jurnal_id', teks(query.id, 30));
  pastikanMilik(sesi, j, 'Jurnal');
  const kelas = await petaKelas();
  const user = j.user_id ? await ambilSatu('users', 'user_id', j.user_id, 'nama') : null;
  let sasaran_pilihan = [];
  const ids = pisahId(j.sasaran_ids);
  if (ids.length && j.sasaran_tipe === 'kelas') sasaran_pilihan = ids.map((id) => ({ id, nama: kelas[id] || id }));
  else if (ids.length) {
    const s = await ambilSemua('siswa', 'siswa_id,nama,kelas_id', (q) => q.in('siswa_id', ids));
    const peta = Object.fromEntries(s.map((x) => [x.siswa_id, x]));
    sasaran_pilihan = ids.map((id) => ({ id, nama: peta[id]?.nama || id, nama_kelas: kelas[peta[id]?.kelas_id] || '' }));
  }
  return { ...j, tanggal: tglNormal(j.tanggal), nama_kelas: kelas[j.kelas_id] || '', nama_guru: user?.nama || '', sasaran_pilihan, bisa_ubah: true };
}, BK);

/** POST /api/jurnal-simpan { jurnal_id?, user_id?, tanggal, waktu_mulai, waktu_selesai, jenis_layanan, bidang_layanan, sasaran_tipe, sasaran_ids, kelas_id, topik, uraian_kegiatan, hasil_dicapai, hambatan, tindak_lanjut } */
export const jurnalSimpan = api(async ({ sesi, body }) => {
  const lama = body.jurnal_id ? await ambilSatu('jurnal_harian', 'jurnal_id', teks(body.jurnal_id, 30)) : null;
  if (body.jurnal_id) pastikanMilik(sesi, lama, 'Jurnal');
  const tanggal = tglNormal(body.tanggal);
  if (!tanggal) throw new GalatPengguna('Tanggal wajib diisi.');
  if (tanggal > hariIni()) throw new GalatPengguna('Tanggal jurnal tidak boleh melewati hari ini.');
  if (!JENIS_LAYANAN.includes(body.jenis_layanan) && body.jenis_layanan !== lama?.jenis_layanan) throw new GalatPengguna('Jenis layanan tidak dikenal.');
  if (!BIDANG_LAYANAN.includes(body.bidang_layanan)) throw new GalatPengguna('Bidang layanan tidak dikenal.');
  if (!teks(body.uraian_kegiatan)) throw new GalatPengguna('Uraian kegiatan wajib diisi.');
  const mulai = jam(body.waktu_mulai), selesai = jam(body.waktu_selesai);
  if (mulai && selesai && selesai < mulai) throw new GalatPengguna('Jam selesai tidak boleh lebih awal dari jam mulai.');

  const tipe = body.sasaran_tipe === 'kelas' ? 'kelas' : 'siswa';
  const ids = [...new Set(pisahId(body.sasaran_ids))].slice(0, 60);
  let sasaran = '';
  if (ids.length && tipe === 'kelas') {
    const kelas = await petaKelas();
    if (ids.some((id) => !kelas[id])) throw new GalatPengguna('Ada kelas sasaran yang tidak ditemukan.');
    sasaran = ids.map((id) => kelas[id]).join(', ');
  } else if (ids.length) {
    const s = await ambilSemua('siswa', 'siswa_id,nama', (q) => q.in('siswa_id', ids));
    const peta = Object.fromEntries(s.map((x) => [x.siswa_id, x.nama]));
    if (ids.some((id) => !peta[id])) throw new GalatPengguna('Ada siswa sasaran yang tidak ditemukan.');
    sasaran = ids.map((id) => peta[id]).join(', ');
  } else if (lama?.sasaran && !lama.sasaran_ids) {
    sasaran = lama.sasaran; // jurnal lama (sasaran teks bebas) tetap dipertahankan
  }
  if (!sasaran) throw new GalatPengguna('Pilih sasaran layanan (siswa atau kelas).');
  const kelasId = teks(body.kelas_id, 30);
  if (kelasId && !(await ambilSatu('kelas', 'kelas_id', kelasId, 'kelas_id'))) throw new GalatPengguna('Kelas terkait tidak ditemukan.');

  const isi = {
    tanggal, user_id: await pemilik(sesi, body.user_id || lama?.user_id), waktu_mulai: mulai, waktu_selesai: selesai,
    jenis_layanan: body.jenis_layanan, bidang_layanan: body.bidang_layanan, sasaran,
    sasaran_tipe: ids.length ? tipe : (lama?.sasaran_tipe || null), sasaran_ids: ids.length ? ids.join(',') : (lama?.sasaran_ids || null),
    kelas_id: kelasId, topik: teks(body.topik, 300), uraian_kegiatan: teks(body.uraian_kegiatan), hasil_dicapai: teks(body.hasil_dicapai),
    hambatan: teks(body.hambatan), tindak_lanjut: teks(body.tindak_lanjut)
  };
  if (lama) {
    await ubah('jurnal_harian', 'jurnal_id', lama.jurnal_id, isi);
    await catatAktivitas(sesi.user_id, 'Jurnal', `Mengubah jurnal ${isi.jenis_layanan} tanggal ${tanggal}`);
    return { jurnal_id: lama.jurnal_id, pesan: 'Jurnal tersimpan.' };
  }
  const id = await idBaru('JRN');
  await tambah('jurnal_harian', { ...isi, jurnal_id: id, created_at: stempelDb() });
  await catatAktivitas(sesi.user_id, 'Jurnal', `Mencatat jurnal ${isi.jenis_layanan} tanggal ${tanggal}`);
  return { jurnal_id: id, pesan: 'Jurnal harian tersimpan.' };
}, BK_POST);

/** POST /api/jurnal-hapus { id } */
export const jurnalHapus = api(async ({ sesi, body }) => {
  const j = await ambilSatu('jurnal_harian', 'jurnal_id', teks(body.id, 30));
  pastikanMilik(sesi, j, 'Jurnal');
  await hapus('jurnal_harian', 'jurnal_id', j.jurnal_id);
  await catatAktivitas(sesi.user_id, 'Jurnal', `Menghapus jurnal tanggal ${tglNormal(j.tanggal)}`);
  return { pesan: 'Jurnal dihapus.' };
}, BK_POST);

/** GET /api/jurnal-cetak?dari=&sampai=&user_id= — data rekap Lampiran 33 siap cetak. */
export const jurnalCetak = api(async ({ sesi, query }) => {
  const uid = sesi.role === 'guru_bk' ? sesi.user_id : teks(query.user_id, 30);
  if (!uid) throw new GalatPengguna('Pilih Guru BK terlebih dahulu.');
  const dari = tglNormal(query.dari), sampai = tglNormal(query.sampai);
  if (!dari || !sampai) throw new GalatPengguna('Pilih rentang tanggal terlebih dahulu.');
  const guru = await ambilSatu('users', 'user_id', uid, 'nama,nip');
  if (!guru) throw new GalatPengguna('Akun Guru BK tidak ditemukan.');
  let data = await ambilSemua('jurnal_harian', 'tanggal,waktu_mulai,waktu_selesai,jenis_layanan,bidang_layanan,sasaran,topik,uraian_kegiatan,hasil_dicapai', (q) => q.eq('user_id', uid));
  data = saringTanggal(data, 'tanggal', dari, sampai)
    .sort((a, b) => String(a.tanggal).localeCompare(String(b.tanggal)) || String(a.waktu_mulai || '').localeCompare(String(b.waktu_mulai || '')));
  if (!data.length) throw new GalatPengguna('Belum ada jurnal pada rentang tanggal ini.');
  return { guru: { nama: guru.nama, nip: guru.nip || '' }, dari, sampai, jurnal: data.map((j) => ({ ...j, tanggal: tglNormal(j.tanggal) })), ...(await kopTtd(guru, sesi)) };
}, BK);

/** Kop surat + penanda tangan (Kepala Sekolah & Guru BK) untuk dokumen cetak. */
async function kopTtd(guru, sesi) {
  const cfg = await config();
  return {
    tahun_ajaran: cfg.tahun_ajaran_aktif || '', semester: cfg.semester_aktif || '',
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
      kanan: { jabatan: sesi.role === 'koordinator' && guru.user_id === sesi.user_id ? 'Koordinator BK' : 'Guru BK', nama: guru.nama || '', nip: guru.nip || '' }
    }
  };
}

/* ══════════ RPL ══════════ */

/** GET /api/rpl-daftar?jenis=&status=&dari=&sampai=&user_id= */
export const rplDaftar = api(async ({ sesi, query }) => {
  let data = await ambilSemua('rpl', 'rpl_id,kode_rpl,user_id,jenis_layanan,bidang_layanan,komponen_layanan,topik,sasaran_kelas,tanggal_rencana,status',
    (q) => saringPemilik(sesi, q, query.user_id));
  if (query.jenis) data = data.filter((r) => r.jenis_layanan === query.jenis);
  if (['draft', 'final'].includes(query.status)) data = data.filter((r) => (r.status || 'draft') === query.status);
  data = saringTanggal(data, 'tanggal_rencana', query.dari, query.sampai);
  const user = await petaUser();
  return {
    rpl: data.map((r) => ({ ...r, kode_rpl: r.kode_rpl || r.rpl_id, status: r.status || 'draft', tanggal_rencana: tglNormal(r.tanggal_rencana), nama_guru: user[r.user_id]?.nama || '' }))
      .sort((a, b) => String(b.tanggal_rencana).localeCompare(String(a.tanggal_rencana)))
  };
}, BK);

/** GET /api/rpl-detail?id= (juga dipakai untuk cetak) */
export const rplDetail = api(async ({ sesi, query }) => {
  const r = await ambilSatu('rpl', 'rpl_id', teks(query.id, 30));
  pastikanMilik(sesi, r, 'RPL');
  const guru = await ambilSatu('users', 'user_id', r.user_id, 'user_id,nama,nip');
  const dipakai = (await ambilSemua('laporan_layanan', 'laporan_id', (q) => q.eq('rpl_id', r.rpl_id))).length;
  return { ...r, kode_rpl: r.kode_rpl || r.rpl_id, status: r.status || 'draft', tanggal_rencana: tglNormal(r.tanggal_rencana), nama_guru: guru?.nama || '', dipakai_laporan: dipakai, ...(await kopTtd(guru || {}, sesi)) };
}, BK);

/** POST /api/rpl-simpan */
export const rplSimpan = api(async ({ sesi, body }) => {
  const lama = body.rpl_id ? await ambilSatu('rpl', 'rpl_id', teks(body.rpl_id, 30)) : null;
  if (body.rpl_id) pastikanMilik(sesi, lama, 'RPL');
  const topik = teks(body.topik, 300);
  if (!topik) throw new GalatPengguna('Topik/materi wajib diisi.');
  if (!JENIS_LAYANAN.includes(body.jenis_layanan) && body.jenis_layanan !== lama?.jenis_layanan) throw new GalatPengguna('Jenis layanan tidak dikenal.');
  if (!BIDANG_LAYANAN.includes(body.bidang_layanan)) throw new GalatPengguna('Bidang layanan tidak dikenal.');
  if (!KOMPONEN_LAYANAN.includes(body.komponen_layanan)) throw new GalatPengguna('Komponen layanan tidak dikenal.');
  const tanggal = tglNormal(body.tanggal_rencana);
  if (!tanggal) throw new GalatPengguna('Tanggal rencana wajib diisi.');
  if (!teks(body.tujuan_umum)) throw new GalatPengguna('Tujuan umum wajib diisi.');
  const cfg = await config();
  const isi = {
    kode_rpl: teks(body.kode_rpl, 60), tahun_ajaran: lama?.tahun_ajaran || cfg.tahun_ajaran_aktif || '', semester: lama?.semester || cfg.semester_aktif || '',
    jenis_layanan: body.jenis_layanan, bidang_layanan: body.bidang_layanan, komponen_layanan: body.komponen_layanan, topik,
    sasaran_kelas: teks(body.sasaran_kelas, 200), tujuan_umum: teks(body.tujuan_umum), tujuan_khusus: teks(body.tujuan_khusus),
    metode: teks(body.metode, 300), media: teks(body.media, 300), alokasi_waktu: teks(body.alokasi_waktu, 100), tanggal_rencana: tanggal,
    materi: teks(body.materi), langkah_kegiatan: teks(body.langkah_kegiatan), evaluasi_proses: teks(body.evaluasi_proses),
    evaluasi_hasil: teks(body.evaluasi_hasil), sumber: teks(body.sumber, 1000),
    user_id: await pemilik(sesi, body.user_id || lama?.user_id), updated_at: stempelDb()
  };
  if (lama) {
    await ubah('rpl', 'rpl_id', lama.rpl_id, { ...isi, kode_rpl: isi.kode_rpl || lama.kode_rpl || lama.rpl_id });
    await catatAktivitas(sesi.user_id, 'Layanan', `Mengubah RPL: ${topik}`);
    return { rpl_id: lama.rpl_id, pesan: 'RPL tersimpan.' };
  }
  const id = await idBaru('RPL');
  await tambah('rpl', { ...isi, rpl_id: id, kode_rpl: isi.kode_rpl || id, status: 'draft', created_at: stempelDb() });
  await catatAktivitas(sesi.user_id, 'Layanan', `Membuat RPL: ${topik}`);
  return { rpl_id: id, pesan: 'RPL tersimpan sebagai draf.' };
}, BK_POST);

/** POST /api/rpl-final { id, final: true|false } */
export const rplFinal = api(async ({ sesi, body }) => {
  const r = await ambilSatu('rpl', 'rpl_id', teks(body.id, 30));
  pastikanMilik(sesi, r, 'RPL');
  await ubah('rpl', 'rpl_id', r.rpl_id, { status: body.final ? 'final' : 'draft', updated_at: stempelDb() });
  return { pesan: body.final ? 'RPL difinalisasi.' : 'RPL dikembalikan ke status draf.' };
}, BK_POST);

/** POST /api/rpl-hapus { id } */
export const rplHapus = api(async ({ sesi, body }) => {
  const r = await ambilSatu('rpl', 'rpl_id', teks(body.id, 30));
  pastikanMilik(sesi, r, 'RPL');
  if ((await ambilSemua('laporan_layanan', 'laporan_id', (q) => q.eq('rpl_id', r.rpl_id))).length) {
    throw new GalatPengguna('RPL ini sudah dirujuk laporan layanan sehingga tidak bisa dihapus. Hapus laporannya dulu bila memang perlu.');
  }
  await hapus('rpl', 'rpl_id', r.rpl_id);
  await catatAktivitas(sesi.user_id, 'Layanan', `Menghapus RPL: ${r.topik}`);
  return { pesan: 'RPL dihapus.' };
}, BK_POST);

/* ══════════ Laporan Pelaksanaan Layanan ══════════ */

/** GET /api/laporan-layanan-daftar?jenis=&kelas_id=&dari=&sampai=&user_id= */
export const laporanDaftar = api(async ({ sesi, query }) => {
  let data = await ambilSemua('laporan_layanan', 'laporan_id,rpl_id,user_id,jenis_layanan,bidang_layanan,tanggal_pelaksanaan,kelas_id,jumlah_peserta,topik',
    (q) => saringPemilik(sesi, q, query.user_id));
  if (query.jenis) data = data.filter((l) => l.jenis_layanan === query.jenis);
  if (query.kelas_id) data = data.filter((l) => l.kelas_id === query.kelas_id);
  data = saringTanggal(data, 'tanggal_pelaksanaan', query.dari, query.sampai);
  const [kelas, user] = await Promise.all([petaKelas(), petaUser()]);
  return {
    laporan: data.map((l) => ({ ...l, tanggal_pelaksanaan: tglNormal(l.tanggal_pelaksanaan), nama_kelas: kelas[l.kelas_id] || '', nama_guru: user[l.user_id]?.nama || '' }))
      .sort((a, b) => String(b.tanggal_pelaksanaan).localeCompare(String(a.tanggal_pelaksanaan)))
  };
}, BK);

/** GET /api/laporan-layanan-detail?id= (juga dipakai untuk cetak) */
export const laporanDetail = api(async ({ sesi, query }) => {
  const l = await ambilSatu('laporan_layanan', 'laporan_id', teks(query.id, 30));
  pastikanMilik(sesi, l, 'Laporan');
  const kelas = await petaKelas();
  const rpl = l.rpl_id ? await ambilSatu('rpl', 'rpl_id', l.rpl_id, 'rpl_id,kode_rpl,topik') : null;
  const guru = await ambilSatu('users', 'user_id', l.user_id, 'user_id,nama,nip');
  return {
    ...l, tanggal_pelaksanaan: tglNormal(l.tanggal_pelaksanaan), nama_kelas: kelas[l.kelas_id] || '',
    kode_rpl: rpl ? (rpl.kode_rpl || rpl.rpl_id) : '', topik_rpl: rpl?.topik || '', nama_guru: guru?.nama || '', ...(await kopTtd(guru || {}, sesi))
  };
}, BK);

/** GET /api/rpl-pilihan?user_id= — RPL milik guru untuk dirujuk laporan. */
export const rplPilihan = api(async ({ sesi, query }) => {
  const uid = sesi.role === 'koordinator' && query.user_id ? teks(query.user_id, 30) : sesi.user_id;
  const data = await ambilSemua('rpl', 'rpl_id,kode_rpl,topik,jenis_layanan,bidang_layanan,sasaran_kelas,tanggal_rencana', (q) => q.eq('user_id', uid));
  return { rpl: data.map((r) => ({ ...r, kode_rpl: r.kode_rpl || r.rpl_id })).sort((a, b) => String(b.rpl_id).localeCompare(String(a.rpl_id))) };
}, BK);

/** POST /api/laporan-layanan-simpan */
export const laporanSimpan = api(async ({ sesi, body }) => {
  const lama = body.laporan_id ? await ambilSatu('laporan_layanan', 'laporan_id', teks(body.laporan_id, 30)) : null;
  if (body.laporan_id) pastikanMilik(sesi, lama, 'Laporan');
  if (!JENIS_LAYANAN.includes(body.jenis_layanan) && body.jenis_layanan !== lama?.jenis_layanan) throw new GalatPengguna('Jenis layanan tidak dikenal.');
  if (!BIDANG_LAYANAN.includes(body.bidang_layanan)) throw new GalatPengguna('Bidang layanan tidak dikenal.');
  const tanggal = tglNormal(body.tanggal_pelaksanaan);
  if (!tanggal) throw new GalatPengguna('Tanggal pelaksanaan wajib diisi.');
  if (tanggal > hariIni()) throw new GalatPengguna('Tanggal pelaksanaan tidak boleh melewati hari ini.');
  const topik = teks(body.topik, 300);
  if (!topik) throw new GalatPengguna('Topik wajib diisi.');
  if (!teks(body.deskripsi_kegiatan)) throw new GalatPengguna('Deskripsi kegiatan wajib diisi.');
  const rplId = teks(body.rpl_id, 30);
  const userId = await pemilik(sesi, body.user_id || lama?.user_id);
  if (rplId) {
    const r = await ambilSatu('rpl', 'rpl_id', rplId, 'rpl_id,user_id');
    if (!r) throw new GalatPengguna('RPL yang dirujuk tidak ditemukan.');
    if (r.user_id !== userId) throw new GalatPengguna('RPL yang dirujuk bukan milik guru pelaksana.');
  }
  const jumlah = teks(body.jumlah_peserta, 6);
  if (jumlah && !/^\d+$/.test(jumlah)) throw new GalatPengguna('Jumlah peserta ditulis dengan angka.');
  const kelasId = teks(body.kelas_id, 30);
  const isi = {
    rpl_id: rplId, jenis_layanan: body.jenis_layanan, bidang_layanan: body.bidang_layanan, tanggal_pelaksanaan: tanggal,
    kelas_id: kelasId, siswa_ids: teks(body.siswa_ids, 2000), jumlah_peserta: jumlah, topik,
    deskripsi_kegiatan: teks(body.deskripsi_kegiatan), hasil: teks(body.hasil), evaluasi_proses: teks(body.evaluasi_proses),
    evaluasi_hasil: teks(body.evaluasi_hasil), tindak_lanjut: teks(body.tindak_lanjut), user_id: userId
  };
  if (lama) {
    await ubah('laporan_layanan', 'laporan_id', lama.laporan_id, isi);
    await catatAktivitas(sesi.user_id, 'Layanan', `Mengubah laporan layanan: ${topik}`);
    return { laporan_id: lama.laporan_id, pesan: 'Laporan tersimpan.' };
  }
  const id = await idBaru('LAP');
  await tambah('laporan_layanan', { ...isi, laporan_id: id, status: 'selesai', created_at: stempelDb() });
  await catatAktivitas(sesi.user_id, 'Layanan', `Membuat laporan layanan: ${topik}`);
  return { laporan_id: id, pesan: 'Laporan layanan tersimpan.' };
}, BK_POST);

/** POST /api/laporan-layanan-hapus { id } */
export const laporanHapus = api(async ({ sesi, body }) => {
  const l = await ambilSatu('laporan_layanan', 'laporan_id', teks(body.id, 30));
  pastikanMilik(sesi, l, 'Laporan');
  await hapus('laporan_layanan', 'laporan_id', l.laporan_id);
  await catatAktivitas(sesi.user_id, 'Layanan', `Menghapus laporan layanan: ${l.topik}`);
  return { pesan: 'Laporan dihapus.' };
}, BK_POST);
