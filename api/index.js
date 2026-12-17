/**
 * Satu pintu untuk semua alamat /api/... (lihat rewrites di vercel.json).
 * Menambah modul cukup dengan mendaftarkan rutenya di sini — jumlah fungsi
 * server di Vercel tetap satu, jadi tidak terbentur batas paket gratis dan
 * fungsi lebih sering "hangat" (cepat merespons).
 */
import { kirim } from '../lib/http.js';
import masuk from '../lib/rute/masuk.js';
import sesi from '../lib/rute/sesi.js';
import keluar from '../lib/rute/keluar.js';
import gantiPeran from '../lib/rute/ganti-peran.js';
import beranda from '../lib/rute/beranda.js';
import bootstrap from '../lib/rute/bootstrap.js';
import * as presensi from '../lib/rute/presensi.js';

export const RUTE = {
  'masuk': masuk,
  'sesi': sesi,
  'keluar': keluar,
  'ganti-peran': gantiPeran,
  'beranda': beranda,
  'bootstrap': bootstrap,
  'presensi/kelas': presensi.kelas,
  'presensi/harian': presensi.harian,
  'presensi/simpan-harian': presensi.simpanHarian,
  'presensi/rekap-saya': presensi.rekapSaya
};

export function jalurDari(req) {
  let j = req.query?.jalur;
  if (Array.isArray(j)) j = j.join('/');
  if (!j) j = new URL(req.url || '/', 'http://x').pathname.replace(/^\/api\/?/, '');
  return String(j || '').replace(/^\/+|\/+$/g, '');
}

export default async function handler(req, res) {
  const rute = RUTE[jalurDari(req)];
  if (!rute) return kirim(res, 404, { galat: 'Alamat tidak ditemukan.' });
  return rute(req, res);
}
