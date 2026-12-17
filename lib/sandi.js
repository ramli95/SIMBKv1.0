/**
 * Hash kata sandi — SAMA PERSIS dengan hashSandi_() versi Apps Script,
 * supaya semua akun yang sudah ada tetap bisa masuk tanpa reset:
 *   h = sandi + '::' + salt
 *   ulangi 1000x: h = base64(SHA-256(utf8(h)))
 */
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';

const HASH_PUTARAN = 1000;

export function hashSandi(sandi, salt) {
  let h = String(sandi) + '::' + String(salt);
  for (let i = 0; i < HASH_PUTARAN; i++) {
    h = createHash('sha256').update(h, 'utf8').digest('base64');
  }
  return h;
}

export function periksaSandi(sandi, hash, salt) {
  if (!hash || !salt) return false;
  const a = Buffer.from(hashSandi(sandi, salt));
  const b = Buffer.from(String(hash));
  return a.length === b.length && timingSafeEqual(a, b);
}

export function buatSalt() {
  return randomUUID();
}

/** Aturan sandi minimum, sama dengan validasiSandi_() lama. */
export function validasiSandi(sandi) {
  if (!sandi || String(sandi).length < 8) return 'Kata sandi minimal 8 karakter.';
  if (!/[a-zA-Z]/.test(sandi) || !/[0-9]/.test(sandi)) return 'Kata sandi harus memuat huruf dan angka.';
  return null;
}
