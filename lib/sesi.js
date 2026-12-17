/**
 * Sesi login berbentuk token bertanda tangan (JWT HS256) di cookie
 * httpOnly. Menggantikan CacheService Apps Script: tidak perlu tabel
 * sesi, dan tetap aman karena isinya tidak bisa dipalsukan tanpa
 * SESI_RAHASIA. Peran & status selalu diperiksa ulang ke database pada
 * setiap permintaan (lihat ambilSesi), jadi perubahan peran oleh
 * Koordinator langsung berlaku.
 */
import { SignJWT, jwtVerify } from 'jose';

const NAMA_COOKIE = 'simbk_sesi';

function kunci() {
  const r = process.env.SESI_RAHASIA;
  if (!r || r.length < 32) throw new Error('Konfigurasi server belum lengkap (SESI_RAHASIA).');
  return new TextEncoder().encode(r);
}

export async function buatToken(isi, detik) {
  return new SignJWT(isi)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + detik)
    .sign(kunci());
}

export async function bacaToken(token) {
  try {
    const { payload } = await jwtVerify(token, kunci(), { algorithms: ['HS256'] });
    return payload;
  } catch {
    return null;
  }
}

export function ambilCookie(req, nama = NAMA_COOKIE) {
  const raw = req.headers?.cookie || '';
  for (const bag of raw.split(';')) {
    const i = bag.indexOf('=');
    if (i > 0 && bag.slice(0, i).trim() === nama) return decodeURIComponent(bag.slice(i + 1).trim());
  }
  return '';
}

export function pasangCookie(res, token, detik) {
  res.setHeader('Set-Cookie',
    `${NAMA_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${detik}`);
}

export function hapusCookie(res) {
  res.setHeader('Set-Cookie', `${NAMA_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`);
}

export { NAMA_COOKIE };
