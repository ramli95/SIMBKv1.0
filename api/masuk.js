/**
 * POST /api/masuk
 * body: { jalur: 'internal' | 'siswa' | 'ortu', id, sandi, ingat }
 *  - internal : id = nama pengguna, sandi = kata sandi   (Konselor, Guru, Manajemen)
 *  - siswa    : id = NISN (10 digit), sandi = tanggal lahir siswa
 *  - ortu     : id = NIK orang tua/wali (16 digit), sandi = tanggal lahir orang tua/wali
 */
import { api, GalatPengguna, cekKunci, catatGagal, resetGagal, pecahPeran, peranSiswa, profilSesi } from '../lib/http.js';
import { ambilSatu, ambilSemua, ubah, config } from '../lib/db.js';
import { periksaSandi } from '../lib/sandi.js';
import { buatToken, pasangCookie } from '../lib/sesi.js';
import { tglNormal, stempelDb } from '../lib/waktu.js';
import { catatAktivitas } from '../lib/aktivitas.js';

function pesanSisa(sisa) {
  return sisa > 0 && sisa <= 2 ? ` Sisa ${sisa} percobaan.` : '';
}

async function masukInternal(id, sandi) {
  const username = String(id || '').trim();
  if (!username || !sandi) throw new GalatPengguna('Nama pengguna dan kata sandi wajib diisi.');
  cekKunci('int:' + username);

  const daftar = await ambilSemua('users', 'user_id,username,nama,password_hash,salt,jalur,roles,role_utama,status,harus_ganti_sandi',
    (q) => q.ilike('username', username.replace(/[%_\\]/g, '\\$&')));
  const u = daftar.find((r) => String(r.username || '').toLowerCase() === username.toLowerCase());

  if (!u || !periksaSandi(sandi, u.password_hash, u.salt)) {
    throw new GalatPengguna('Nama pengguna atau kata sandi salah.' + pesanSisa(catatGagal('int:' + username)), 401);
  }
  const status = String(u.status).toLowerCase();
  if (status === 'menunggu') throw new GalatPengguna('Pendaftaran akun ini masih menunggu persetujuan Koordinator BK.', 403);
  if (status !== 'aktif') throw new GalatPengguna('Akun ini dinonaktifkan. Hubungi Koordinator BK.', 403);

  const roles = pecahPeran(u.roles);
  if (!roles.length) throw new GalatPengguna('Akun ini belum diberi peran. Hubungi Koordinator BK.', 403);
  resetGagal('int:' + username);

  await ubah('users', 'user_id', u.user_id, { last_login: stempelDb() });
  await catatAktivitas(u.user_id, 'Autentikasi', 'Masuk ke SIMBK');

  return {
    user_id: u.user_id, siswa_id: '', nama: u.nama, username: u.username, jalur: u.jalur,
    roles, role: roles.includes(u.role_utama) ? u.role_utama : roles[0],
    harus_ganti_sandi: String(u.harus_ganti_sandi).toLowerCase() === 'ya'
  };
}

async function masukSiswa(id, sandi) {
  const nisn = String(id || '').trim();
  const tgl = tglNormal(sandi);
  if (!/^\d{10}$/.test(nisn)) throw new GalatPengguna('NISN harus 10 digit angka.');
  if (!tgl) throw new GalatPengguna('Tanggal lahir wajib diisi dengan format dd/mm/yyyy.');
  cekKunci('sis:' + nisn);

  const s = await ambilSatu('siswa', 'nisn', nisn, 'siswa_id,nisn,nama,tgl_lahir,status,kelas_id,is_ketua_kelas,is_wakil_ketua_kelas');
  if (!s || String(s.status).toLowerCase() !== 'aktif' || tglNormal(s.tgl_lahir) !== tgl) {
    throw new GalatPengguna('NISN atau tanggal lahir tidak cocok. Hubungi Guru BK bila data Anda belum terdaftar.' +
      pesanSisa(catatGagal('sis:' + nisn)), 401);
  }
  resetGagal('sis:' + nisn);
  const kelas = s.kelas_id ? await ambilSatu('kelas', 'kelas_id', s.kelas_id, 'nama_kelas') : null;
  await ubah('siswa', 'siswa_id', s.siswa_id, { terakhir_login: stempelDb() });

  return {
    user_id: '', siswa_id: s.siswa_id, nama: s.nama, username: nisn, jalur: 'siswa',
    roles: peranSiswa(s), role: 'siswa', kelas_id: s.kelas_id, nama_kelas: kelas?.nama_kelas || '', harus_ganti_sandi: false
  };
}

async function masukOrtu(id, sandi) {
  const nik = String(id || '').trim();
  const tgl = tglNormal(sandi);
  if (!/^\d{16}$/.test(nik)) throw new GalatPengguna('NIK harus 16 digit angka.');
  if (!tgl) throw new GalatPengguna('Tanggal lahir wajib diisi dengan format dd/mm/yyyy.');
  cekKunci('ortu:' + nik);

  // Sumber utama: siswa_ortu (NIK ayah, ibu, atau wali). Cadangan: kolom lama di tabel siswa.
  const kandidat = await ambilSemua('siswa_ortu',
    'siswa_id,nama_ayah,nik_ayah,tgl_lahir_ayah,nama_ibu,nik_ibu,tgl_lahir_ibu,nama_wali,nik_wali,tgl_lahir_wali',
    (q) => q.or(`nik_ayah.eq.${nik},nik_ibu.eq.${nik},nik_wali.eq.${nik}`));

  let siswa = null, namaOrtu = '';
  for (const o of kandidat) {
    const cocok =
      (String(o.nik_ayah).trim() === nik && tglNormal(o.tgl_lahir_ayah) === tgl && o.nama_ayah) ||
      (String(o.nik_ibu).trim() === nik && tglNormal(o.tgl_lahir_ibu) === tgl && o.nama_ibu) ||
      (String(o.nik_wali).trim() === nik && tglNormal(o.tgl_lahir_wali) === tgl && o.nama_wali);
    if (!cocok) continue;
    const s = await ambilSatu('siswa', 'siswa_id', o.siswa_id, 'siswa_id,nama,status,kelas_id');
    if (s && String(s.status).toLowerCase() === 'aktif') { siswa = s; namaOrtu = cocok; break; }
  }
  if (!siswa) {
    const lama = await ambilSemua('siswa', 'siswa_id,nama,status,kelas_id,tgl_lahir_ortu,nama_wali,nama_ayah,nama_ibu',
      (q) => q.eq('nik_ortu', nik));
    const s = lama.find((r) => String(r.status).toLowerCase() === 'aktif' && tglNormal(r.tgl_lahir_ortu) === tgl);
    if (s) { siswa = s; namaOrtu = s.nama_wali || s.nama_ayah || s.nama_ibu || ''; }
  }
  if (!siswa) {
    throw new GalatPengguna('NIK atau tanggal lahir tidak cocok, atau belum didaftarkan oleh sekolah. Hubungi Guru BK bila ini pertama kali mencoba masuk.' +
      pesanSisa(catatGagal('ortu:' + nik)), 401);
  }
  resetGagal('ortu:' + nik);
  const kelas = siswa.kelas_id ? await ambilSatu('kelas', 'kelas_id', siswa.kelas_id, 'nama_kelas') : null;

  return {
    user_id: '', siswa_id: siswa.siswa_id, nama: String(namaOrtu || 'Orang Tua/Wali').trim(), username: nik, jalur: 'ortu',
    roles: ['ortu'], role: 'ortu', nama_anak: siswa.nama, kelas_id: siswa.kelas_id, nama_kelas: kelas?.nama_kelas || '',
    harus_ganti_sandi: false
  };
}

export default api(async ({ body }, req, res) => {
  const jalur = body.jalur;
  let sesi;
  if (jalur === 'internal') sesi = await masukInternal(body.id, body.sandi);
  else if (jalur === 'siswa') sesi = await masukSiswa(body.id, body.sandi);
  else if (jalur === 'ortu') sesi = await masukOrtu(body.id, body.sandi);
  else throw new GalatPengguna('Jalur masuk tidak dikenal.');

  const cfg = await config();
  const jam = parseInt(cfg.durasi_sesi_jam || '8', 10) || 8;
  const detik = body.ingat ? 30 * 24 * 3600 : jam * 3600;
  pasangCookie(res, await buatToken(sesi, detik), detik);
  return profilSesi(sesi, cfg);
}, { metode: 'POST' });
