/**
 * Akses Supabase dari server (folder api/). Memakai service role key,
 * jadi HANYA boleh dipanggil dari kode server — kunci ini tidak pernah
 * dikirim ke browser. Pembatasan akses per peran dilakukan di api/.
 */
import { createClient } from '@supabase/supabase-js';

let klien = null;

export function db() {
  if (klien) return klien;
  const url = process.env.SUPABASE_URL;
  // Kunci baru Supabase (sb_secret_...) diutamakan; kunci lama service_role tetap diterima.
  const kunci = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !kunci) {
    throw new Error('Konfigurasi server belum lengkap (SUPABASE_URL / SUPABASE_SECRET_KEY).');
  }
  klien = createClient(url, kunci, { auth: { persistSession: false, autoRefreshToken: false } });
  return klien;
}

/** Hanya untuk pengujian: ganti klien dengan tiruan. */
export function _setKlien(k) { klien = k; }

function periksa({ data, error }) {
  if (error) throw new Error('Gagal membaca database: ' + error.message);
  return data;
}

/**
 * Ambil SEMUA baris, bertahap per 1000 (batas bawaan PostgREST).
 * `atur(q)` dipakai untuk menambah filter: q => q.eq('status', 'aktif').
 */
export async function ambilSemua(tabel, kolom = '*', atur = (q) => q) {
  const PER = 1000;
  const hasil = [];
  for (let dari = 0; ; dari += PER) {
    const baris = periksa(await atur(db().from(tabel).select(kolom)).range(dari, dari + PER - 1));
    hasil.push(...baris);
    if (baris.length < PER) break;
  }
  return hasil;
}

export async function ambilSatu(tabel, kolomId, nilai, kolom = '*') {
  const baris = periksa(await db().from(tabel).select(kolom).eq(kolomId, nilai).limit(1));
  return baris[0] || null;
}

export async function hitung(tabel, atur = (q) => q) {
  const { count, error } = await atur(db().from(tabel).select('*', { count: 'exact', head: true }));
  if (error) throw new Error('Gagal menghitung data: ' + error.message);
  return count || 0;
}

export async function ubah(tabel, kolomId, nilai, isi) {
  periksa(await db().from(tabel).update(isi).eq(kolomId, nilai).select(kolomId));
}

export async function tambah(tabel, isi) {
  periksa(await db().from(tabel).insert(isi).select());
}

/**
 * ID berurutan dari tabel id_counters (prefix, next_val), mis. 'AKT-0025'.
 * Pembaruan bersyarat (next_val masih sama) supaya dua permintaan
 * bersamaan tidak pernah mendapat nomor yang sama.
 */
export async function idBaru(prefix, lebar = 4) {
  for (let coba = 0; coba < 5; coba++) {
    const baris = await ambilSatu('id_counters', 'prefix', prefix, 'prefix,next_val');
    const n = parseInt(baris?.next_val || '1', 10) || 1;
    if (!baris) {
      const { error } = await db().from('id_counters').insert({ prefix, next_val: String(n + 1) });
      if (!error) return `${prefix}-${String(n).padStart(lebar, '0')}`;
      continue;
    }
    const { data, error } = await db().from('id_counters')
      .update({ next_val: String(n + 1) }).eq('prefix', prefix).eq('next_val', baris.next_val).select('prefix');
    if (!error && data && data.length) return `${prefix}-${String(n).padStart(lebar, '0')}`;
  }
  throw new Error('Gagal membuat nomor data baru. Coba lagi.');
}

let cacheCfg = null, cacheCfgWaktu = 0;
/** Tabel config sebagai objek {key: value}; disimpan 60 detik. */
export async function config() {
  if (cacheCfg && Date.now() - cacheCfgWaktu < 60000) return cacheCfg;
  const baris = await ambilSemua('config', 'key,value');
  cacheCfg = Object.fromEntries(baris.map((r) => [r.key, r.value]));
  cacheCfgWaktu = Date.now();
  return cacheCfg;
}
