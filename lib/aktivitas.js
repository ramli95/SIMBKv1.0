import { idBaru, tambah } from './db.js';
import { stempelDb } from './waktu.js';

/**
 * Catat riwayat aktivitas akun (aturan #9). Gagal mencatat TIDAK BOLEH
 * menggagalkan aksi utama, jadi semua galat ditelan di sini.
 */
export async function catatAktivitas(userId, kategori, uraian) {
  if (!userId) return;
  try {
    const id = await idBaru('AKT');
    await tambah('riwayat_aktivitas', { aktivitas_id: id, user_id: userId, kategori, uraian, waktu: stempelDb() });
  } catch (e) {
    console.error('catatAktivitas', e.message);
  }
}
