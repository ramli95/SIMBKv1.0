/**
 * Pembungkus semua fungsi api/: metode HTTP, pemeriksaan header anti-CSRF,
 * pemulihan sesi, dan format galat yang seragam { galat: '...' }.
 */
import { ambilCookie, bacaToken } from './sesi.js';
import { ambilSatu } from './db.js';
import { PERAN } from './peran.js';

export class GalatPengguna extends Error {
  constructor(pesan, status = 400) { super(pesan); this.status = status; }
}

export function kirim(res, status, isi) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(isi));
}

/**
 * opsi.metode   : 'GET' | 'POST'
 * opsi.sesi     : true  -> wajib login; sesi dimasukkan ke ctx.sesi
 * opsi.peran    : daftar peran yang boleh (opsional)
 */
export function api(fn, opsi = {}) {
  const metode = opsi.metode || 'GET';
  return async function handler(req, res) {
    try {
      if (req.method !== metode) throw new GalatPengguna('Metode tidak diizinkan.', 405);
      // Semua POST wajib membawa header ini. Browser tidak mengirimnya dari
      // situs lain tanpa izin CORS, jadi formulir palsu tidak bisa memicu aksi.
      if (metode === 'POST' && req.headers['x-simbk'] !== '1') throw new GalatPengguna('Permintaan ditolak.', 403);

      const ctx = { body: req.body && typeof req.body === 'object' ? req.body : {}, query: req.query || {} };
      if (opsi.sesi) {
        ctx.sesi = await ambilSesi(req);
        if (!ctx.sesi) throw new GalatPengguna('SESI_HABIS', 401);
        if (opsi.peran && !opsi.peran.includes(ctx.sesi.role)) {
          throw new GalatPengguna(`Peran ${PERAN[ctx.sesi.role]?.nama || ctx.sesi.role} tidak berwenang melakukan tindakan ini.`, 403);
        }
      }
      const hasil = await fn(ctx, req, res);
      if (!res.writableEnded) kirim(res, 200, hasil ?? {});
    } catch (e) {
      const status = e instanceof GalatPengguna ? e.status : 500;
      if (status === 500) console.error(e);
      kirim(res, status, { galat: status === 500 ? 'Terjadi kesalahan di server. Coba lagi sebentar lagi.' : e.message });
    }
  };
}

/**
 * Pulihkan sesi dari cookie, lalu SELARASKAN dengan data terkini:
 * akun yang dinonaktifkan langsung keluar, perubahan peran langsung berlaku.
 */
export async function ambilSesi(req) {
  const token = ambilCookie(req);
  if (!token) return null;
  const s = await bacaToken(token);
  // Token tujuan khusus (mis. tautan atur ulang sandi) tidak pernah berlaku sebagai sesi.
  if (!s || s.tujuan) return null;

  if (s.user_id) {
    const u = await ambilSatu('users', 'user_id', s.user_id, 'user_id,nama,username,roles,role_utama,status,harus_ganti_sandi');
    if (!u || String(u.status).toLowerCase() !== 'aktif') return null;
    const roles = pecahPeran(u.roles);
    if (!roles.length) return null;
    const role = roles.includes(s.role) ? s.role : (roles.includes(u.role_utama) ? u.role_utama : roles[0]);
    return { ...s, nama: u.nama, username: u.username, roles, role, harus_ganti_sandi: String(u.harus_ganti_sandi).toLowerCase() === 'ya' };
  }

  if (s.jalur === 'siswa' && s.siswa_id) {
    const sw = await ambilSatu('siswa', 'siswa_id', s.siswa_id, 'siswa_id,nama,status,kelas_id,is_ketua_kelas,is_wakil_ketua_kelas');
    if (!sw || String(sw.status).toLowerCase() !== 'aktif') return null;
    const roles = peranSiswa(sw);
    return { ...s, nama: sw.nama, kelas_id: sw.kelas_id, roles, role: roles.includes(s.role) ? s.role : 'siswa' };
  }

  if (s.jalur === 'ortu' && s.siswa_id) return s;
  return null;
}

export function pecahPeran(teks) {
  return String(teks || '').split(',').map((x) => x.trim()).filter((x) => PERAN[x]);
}

export function peranSiswa(sw) {
  const r = ['siswa'];
  if (String(sw.is_ketua_kelas).toLowerCase() === 'ya') r.push('ketua_kelas');
  if (String(sw.is_wakil_ketua_kelas).toLowerCase() === 'ya') r.push('wakil_ketua_kelas');
  return r;
}

/** Bentuk sesi yang aman dikirim ke browser (tanpa data internal token). */
export function profilSesi(s, cfg = {}) {
  return {
    nama: s.nama, username: s.username || '', jalur: s.jalur, roles: s.roles, role: s.role,
    peran: PERAN[s.role], daftar_peran: s.roles.map((r) => ({ id: r, ...PERAN[r] })),
    nama_kelas: s.nama_kelas || '', nama_anak: s.nama_anak || '',
    harus_ganti_sandi: !!s.harus_ganti_sandi,
    sekolah: {
      nama: cfg.nama_sekolah || 'Sekolah', tahun_ajaran: cfg.tahun_ajaran_aktif || '', semester: cfg.semester_aktif || ''
    }
  };
}

/* ── Pembatas percobaan login (per instance server, upaya terbaik) ── */
const gagal = new Map();
const GAGAL_MAKS = 5, GAGAL_KUNCI_MS = 15 * 60 * 1000;

export function cekKunci(id) {
  const g = gagal.get(String(id).toLowerCase());
  if (g && g.n >= GAGAL_MAKS && Date.now() - g.t < GAGAL_KUNCI_MS) {
    throw new GalatPengguna('Terlalu banyak percobaan gagal. Coba lagi dalam 15 menit atau minta Koordinator BK mengatur ulang kata sandi Anda.', 429);
  }
}
export function catatGagal(id) {
  const k = String(id).toLowerCase();
  const g = gagal.get(k);
  const n = g && Date.now() - g.t < GAGAL_KUNCI_MS ? g.n + 1 : 1;
  gagal.set(k, { n, t: Date.now() });
  return GAGAL_MAKS - n;
}
export function resetGagal(id) { gagal.delete(String(id).toLowerCase()); }
