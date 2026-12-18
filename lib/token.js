/**
 * Token akses 5 karakter (aturan #23) — dipakai bersama oleh asesmen
 * individual, sosiometri (A-07) dan evaluasi layanan oleh siswa.
 */
import { GalatPengguna } from './http.js';
import { ambilSemua, idBaru, tambah } from './db.js';
import { hariIni, tglNormal, stempelDb } from './waktu.js';
import { DAFTAR_INSTRUMEN } from './instrumen.js';

/** Instrumen evaluasi yang diisi siswa — wajib token (aturan #23). */
export const EVALUASI_SISWA = {
  siswa_proses: 'Evaluasi Proses Layanan BK',
  siswa_hasil: 'Evaluasi Hasil Bimbingan Klasikal'
};

export const namaInstrumenToken = (t) => (t.jenis === 'evaluasi'
  ? EVALUASI_SISWA[t.instrumen] || 'Evaluasi layanan'
  : DAFTAR_INSTRUMEN.find((x) => x.kode === t.instrumen)?.nama || 'Semua instrumen');

/** Cari token yang sah untuk (jenis, instrumen, siswa). Melempar galat yang ramah bila tidak sah. */
export async function cariToken(kode, instrumen, siswaId, jenis = 'asesmen') {
  const k = String(kode ?? '').trim().slice(0, 5).toUpperCase();
  if (!/^[A-Z0-9]{5}$/.test(k)) throw new GalatPengguna('Token terdiri dari 5 huruf/angka.');
  const semua = await ambilSemua('token_akses', '*', (q) => q.eq('kode_token', k));
  const t = semua.find((x) => (x.jenis || 'asesmen') === jenis);
  if (!t) {
    if (semua.length) throw new GalatPengguna(`Token ini untuk ${namaInstrumenToken(semua[0])}, bukan untuk formulir ini.`);
    throw new GalatPengguna('Token tidak dikenal. Periksa kembali atau minta ke Guru BK.');
  }
  if (instrumen && t.instrumen && t.instrumen !== instrumen) throw new GalatPengguna(`Token ini untuk ${namaInstrumenToken(t)}, bukan formulir yang dipilih.`);
  const daftar = String(t.siswa_ids || '').split(',').map((x) => x.trim()).filter(Boolean);
  if (daftar.length && !daftar.includes(siswaId)) throw new GalatPengguna('Token ini tidak berlaku untuk akunmu.');
  const batas = tglNormal(t.berlaku_sampai);
  if (batas && batas < hariIni()) throw new GalatPengguna('Masa berlaku token sudah habis. Minta token baru ke Guru BK.');
  return t;
}

/** Token berdasarkan kodenya saja (dipakai kotak "Punya token?" di beranda). */
export async function kenaliToken(kode, siswaId) {
  const k = String(kode ?? '').trim().slice(0, 5).toUpperCase();
  if (!/^[A-Z0-9]{5}$/.test(k)) throw new GalatPengguna('Token terdiri dari 5 huruf/angka.');
  const t = (await ambilSemua('token_akses', '*', (q) => q.eq('kode_token', k)))[0];
  if (!t) throw new GalatPengguna('Token tidak dikenal. Periksa kembali atau minta ke Guru BK.');
  return cariToken(k, t.instrumen, siswaId, t.jenis || 'asesmen');
}

export async function catatPakai(token, siswaId) {
  try { await tambah('token_pemakaian', { pemakaian_id: await idBaru('TPK'), token_id: token.token_id, siswa_id: siswaId, digunakan_pada: stempelDb() }); }
  catch (e) { console.error('pemakaian token', e.message); }
}
