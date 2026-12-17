/**
 * Akun: lupa/atur ulang sandi lewat email, profil pemilik akun,
 * ganti sandi, dan foto profil (disimpan di Google Drive sekolah).
 */
import { api, GalatPengguna, cekKunci, catatGagal, pecahPeran } from '../http.js';
import { ambilSemua, ambilSatu, db, config } from '../db.js';
import { hashSandi, buatSalt, validasiSandi, periksaSandi } from '../sandi.js';
import { buatToken, bacaToken } from '../sesi.js';
import { stempelWaktu, stempelDb } from '../waktu.js';
import { catatAktivitas } from '../aktivitas.js';
import { relay, relaySiap, idFolder, urlGambarDrive, idBerkasDrive, alamatFoto } from '../relay.js';
import { emailResetSandi, emailSandiDiubah } from '../email.js';
import { PERAN } from '../peran.js';

const MENIT_RESET = 30;
/** 'YYYY-MM-DD HH:MM:SS' → 'dd/mm/yyyy hh:mm' (aturan #6). */
const tampilWaktu = (t) => { const m = String(t || '').match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/); return m ? `${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]}` : (t || ''); };
const POLA_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** Sidik hash sandi: token reset otomatis hangus begitu sandi berubah (sekali pakai). */
const sidik = (u) => String(u.password_hash || '').slice(0, 16);

function asalSitus(req) {
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'simbk.vercel.app';
  const proto = req.headers['x-forwarded-proto'] || 'https';
  return `${proto}://${host}`;
}

/** POST /api/lupa-sandi { id } — id = nama pengguna atau email. Jawaban selalu sama (tidak membocorkan akun). */
export const lupaSandi = api(async ({ body }, req) => {
  const id = String(body.id || '').trim();
  if (!id) throw new GalatPengguna('Isi nama pengguna atau email Anda.');
  cekKunci('lupa:' + id);
  catatGagal('lupa:' + id); // setiap permintaan dihitung: maksimal 5 per 15 menit

  const pesan = 'Jika akun dengan data tersebut terdaftar dan memiliki email, tautan untuk membuat kata sandi baru telah dikirim. Periksa kotak masuk atau folder spam Anda. Akun yang belum mencantumkan email dapat meminta bantuan Koordinator BK.';
  const aman = id.replace(/[%_\\,()]/g, '');
  const calon = await ambilSemua('users', 'user_id,username,nama,email,status,password_hash',
    (q) => q.or(`username.ilike.${aman},email.ilike.${aman}`));
  const u = calon.find((r) => String(r.status).toLowerCase() === 'aktif' &&
    (String(r.username).toLowerCase() === id.toLowerCase() || String(r.email).toLowerCase() === id.toLowerCase()));
  if (!u || !POLA_EMAIL.test(String(u.email || ''))) return { pesan };

  const token = await buatToken({ tujuan: 'reset', uid: u.user_id, sidik: sidik(u) }, MENIT_RESET * 60);
  const cfg = await config();
  const surat = emailResetSandi({
    nama: u.nama, username: u.username, tautan: `${asalSitus(req)}/#reset=${token}`,
    sekolah: cfg.nama_sekolah || 'Sekolah', menit: MENIT_RESET, waktu: stempelWaktu()
  });
  await relay('email', { ke: u.email, subjek: surat.subjek, html: surat.html, teks: surat.teks, nama_pengirim: 'SIMBK ' + (cfg.nama_sekolah || '') });
  await catatAktivitas(u.user_id, 'Keamanan', 'Meminta tautan atur ulang kata sandi lewat email');
  return { pesan };
}, { metode: 'POST' });

/** POST /api/reset-sandi { token, sandi } */
export const resetSandi = api(async ({ body }) => {
  const t = await bacaToken(String(body.token || ''));
  if (!t || t.tujuan !== 'reset') throw new GalatPengguna('Tautan tidak valid atau sudah kedaluwarsa. Minta tautan baru dari halaman masuk.');
  const u = await ambilSatu('users', 'user_id', t.uid, 'user_id,nama,email,status,password_hash');
  if (!u || String(u.status).toLowerCase() !== 'aktif' || sidik(u) !== t.sidik) {
    throw new GalatPengguna('Tautan ini sudah pernah dipakai atau tidak berlaku lagi. Minta tautan baru dari halaman masuk.');
  }
  const salah = validasiSandi(body.sandi);
  if (salah) throw new GalatPengguna(salah);
  await gantiHash(u.user_id, body.sandi);
  await catatAktivitas(u.user_id, 'Keamanan', 'Mengatur ulang kata sandi lewat tautan email');
  await kabariSandiDiubah(u);
  return { pesan: 'Kata sandi baru tersimpan. Silakan masuk dengan kata sandi tersebut.' };
}, { metode: 'POST' });

async function gantiHash(userId, sandi) {
  const salt = buatSalt();
  const { error } = await db().from('users').update({
    password_hash: hashSandi(sandi, salt), salt, harus_ganti_sandi: 'tidak', sandi_sementara: '', ingat_token: '', ingat_kedaluwarsa: ''
  }).eq('user_id', userId);
  if (error) throw new Error('Gagal menyimpan kata sandi: ' + error.message);
}

async function kabariSandiDiubah(u) {
  if (!relaySiap() || !POLA_EMAIL.test(String(u.email || ''))) return;
  try {
    const cfg = await config();
    const s = emailSandiDiubah({ nama: u.nama, sekolah: cfg.nama_sekolah || 'Sekolah', waktu: stempelWaktu() });
    await relay('email', { ke: u.email, subjek: s.subjek, html: s.html, teks: s.teks, nama_pengirim: 'SIMBK ' + (cfg.nama_sekolah || '') });
  } catch (e) { console.error('kabariSandiDiubah', e.message); }
}

/** Foto profil: users.foto_url (bila kolomnya sudah ada) atau siswa.foto_url. Tidak pernah menggagalkan permintaan. */
/** URL foto mentah dari database (rujukan berkas Drive). */
async function fotoMentah(sesi) {
  try {
    if (sesi.user_id) return (await ambilSatu('users', 'user_id', sesi.user_id, 'foto_url'))?.foto_url || '';
    if (sesi.siswa_id && sesi.jalur === 'siswa') return (await ambilSatu('siswa', 'siswa_id', sesi.siswa_id, 'foto_url'))?.foto_url || '';
  } catch { /* kolom belum ada */ }
  return '';
}

/** Alamat foto siap pakai di <img> untuk pemilik sesi. */
export async function ambilFoto(sesi) {
  return alamatFoto(await fotoMentah(sesi));
}

/**
 * GET /api/foto — foto profil pemilik sesi, dibaca dari Drive lewat relay.
 * Sengaja TIDAK menerima ID berkas dari luar: berkas yang dibaca selalu
 * rujukan milik akun yang sedang masuk, jadi tidak bisa dipakai membaca
 * berkas Drive lain.
 */
export const foto = api(async ({ sesi }, req, res) => {
  const id = idBerkasDrive(await fotoMentah(sesi));
  if (!id) throw new GalatPengguna('Belum ada foto profil.', 404);
  const etag = `"${id}"`;
  if (req.headers['if-none-match'] === etag) { res.statusCode = 304; res.setHeader('ETag', etag); res.end(); return; }
  const r = await relay('ambil', { id });
  res.statusCode = 200;
  res.setHeader('Content-Type', r.mime || 'image/jpeg');
  res.setHeader('Cache-Control', 'private, max-age=604800');
  res.setHeader('ETag', etag);
  res.end(Buffer.from(r.base64, 'base64'));
}, { sesi: true });

/** GET /api/profil */
export const profil = api(async ({ sesi }) => {
  const foto = await ambilFoto(sesi);
  if (sesi.user_id) {
    const u = await ambilSatu('users', 'user_id', sesi.user_id, 'nama,username,email,no_hp,nip,mapel,roles,last_login');
    return {
      jenis: 'internal', foto, nama: u.nama, username: u.username, email: u.email || '', no_hp: u.no_hp || '', nip: u.nip || '', mapel: u.mapel || '',
      peran: pecahPeran(u.roles).map((r) => PERAN[r]?.nama || r), terakhir_masuk: tampilWaktu(u.last_login), foto_bisa_diubah: relaySiap()
    };
  }
  if (sesi.jalur === 'siswa') {
    const s = await ambilSatu('siswa', 'siswa_id', sesi.siswa_id, 'nama,nisn,jk,tempat_lahir,tgl_lahir,kelas_id');
    return { jenis: 'siswa', foto, nama: s.nama, nisn: s.nisn, jk: s.jk, nama_kelas: sesi.nama_kelas || '', peran: sesi.roles.map((r) => PERAN[r]?.nama || r), foto_bisa_diubah: false };
  }
  return { jenis: 'ortu', foto: '', nama: sesi.nama, nama_anak: sesi.nama_anak, nama_kelas: sesi.nama_kelas || '', peran: ['Orang Tua/Wali'], foto_bisa_diubah: false };
}, { sesi: true });

/** POST /api/profil-simpan { email, no_hp } — data kontak milik sendiri (akun guru/staf). */
export const profilSimpan = api(async ({ sesi, body }) => {
  if (!sesi.user_id) throw new GalatPengguna('Data akun siswa dan orang tua diubah melalui Guru BK.', 403);
  const email = String(body.email || '').trim();
  const hp = String(body.no_hp || '').trim();
  if (email && !POLA_EMAIL.test(email)) throw new GalatPengguna('Format email tidak valid.');
  if (hp && !/^(\+62|62|0)8\d{7,12}$/.test(hp.replace(/[\s-]/g, ''))) throw new GalatPengguna('Nomor HP tidak valid. Contoh: 081234567890.');
  if (email) {
    const sama = await ambilSemua('users', 'user_id,email', (q) => q.ilike('email', email.replace(/[%_\\]/g, '')));
    if (sama.some((r) => r.user_id !== sesi.user_id && String(r.email).toLowerCase() === email.toLowerCase())) {
      throw new GalatPengguna('Email ini sudah dipakai akun lain.');
    }
  }
  const { error } = await db().from('users').update({ email, no_hp: hp.replace(/[\s-]/g, ''), updated_at: stempelDb() }).eq('user_id', sesi.user_id);
  if (error) throw new Error('Gagal menyimpan: ' + error.message);
  await catatAktivitas(sesi.user_id, 'Profil', 'Memperbarui email/nomor HP');
  return { pesan: 'Profil tersimpan.' };
}, { metode: 'POST', sesi: true });

/** POST /api/ganti-sandi { lama, baru } */
export const gantiSandi = api(async ({ sesi, body }) => {
  if (!sesi.user_id) throw new GalatPengguna('Akun siswa dan orang tua masuk dengan NISN/NIK, bukan kata sandi.', 403);
  const u = await ambilSatu('users', 'user_id', sesi.user_id, 'user_id,nama,email,password_hash,salt');
  if (!periksaSandi(body.lama, u.password_hash, u.salt)) throw new GalatPengguna('Kata sandi lama salah.');
  const salah = validasiSandi(body.baru);
  if (salah) throw new GalatPengguna(salah);
  if (body.lama === body.baru) throw new GalatPengguna('Kata sandi baru harus berbeda dari yang lama.');
  await gantiHash(u.user_id, body.baru);
  await catatAktivitas(u.user_id, 'Keamanan', 'Mengganti kata sandi sendiri');
  await kabariSandiDiubah(u);
  return { pesan: 'Kata sandi berhasil diganti.' };
}, { metode: 'POST', sesi: true });

/** POST /api/foto-unggah { base64 } — JPEG persegi yang sudah dikecilkan di perangkat (≤ 400 KB). */
export const fotoUnggah = api(async ({ sesi, body }) => {
  if (!sesi.user_id) throw new GalatPengguna('Foto siswa diunggah oleh Guru BK.', 403);
  const b64 = String(body.base64 || '').replace(/^data:image\/\w+;base64,/, '');
  if (!b64 || !/^[A-Za-z0-9+/=]+$/.test(b64)) throw new GalatPengguna('Berkas foto tidak valid.');
  if (b64.length > 550000) throw new GalatPengguna('Ukuran foto terlalu besar.');

  // Pastikan kolom foto_url ada sebelum mengunggah apa pun ke Drive.
  const cek = await db().from('users').select('foto_url').eq('user_id', sesi.user_id).limit(1);
  if (cek.error) throw new GalatPengguna('Fitur foto profil belum diaktifkan di database. Hubungi Koordinator BK.', 503);
  const lama = cek.data?.[0]?.foto_url || '';

  const cfg = await config();
  const folder = idFolder(cfg.folder_drive_id);
  if (!folder) throw new GalatPengguna('Folder Google Drive sekolah belum diatur.', 503);
  const nama = `${sesi.nama} - ${stempelWaktu().replace(/[/: ]/g, '')}.jpg`;
  const r = await relay('unggah', { folder_id: folder, subfolder: 'Foto Profil', nama, mime: 'image/jpeg', base64: b64 });
  const url = urlGambarDrive(r.id);

  const { error } = await db().from('users').update({ foto_url: url }).eq('user_id', sesi.user_id);
  if (error) throw new Error('Gagal menyimpan foto: ' + error.message);
  const idLama = idBerkasDrive(lama);
  if (idLama) relay('hapus', { id: idLama }).catch(() => {});
  await catatAktivitas(sesi.user_id, 'Profil', 'Mengganti foto profil');
  return { pesan: 'Foto profil diperbarui.', foto: alamatFoto(url) };
}, { metode: 'POST', sesi: true });

/** Cek sambungan SIMBK Relay (khusus Koordinator BK): buka /api/relay-cek di peramban. */
export const relayCek = api(async () => {
  if (!relaySiap()) return { tersambung: false, pesan: 'RELAY_URL / RELAY_RAHASIA belum diisi di Vercel (atau belum Redeploy).' };
  try {
    const r = await relay('ping');
    return { tersambung: true, akun_google: r.akun, sisa_kuota_email_hari_ini: r.kuota_email };
  } catch (e) {
    return { tersambung: false, pesan: String(e.message || e) };
  }
}, { sesi: true, peran: ['koordinator'] });
