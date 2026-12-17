/**
 * Rute dinamis Vercel: /api/<rute> (satu segmen, mis. /api/presensi-kelas)
 * masuk ke sini sebagai req.query.rute, lalu diteruskan oleh lib/pintu.js.
 * Catatan: pada proyek non-Next.js, Vercel hanya meneruskan SATU segmen,
 * jadi nama rute memakai tanda hubung, bukan garis miring.
 */
export { default } from '../lib/pintu.js';
