/** POST /api/keluar — hapus cookie sesi. */
import { api, ambilSesi } from '../lib/http.js';
import { hapusCookie } from '../lib/sesi.js';
import { catatAktivitas } from '../lib/aktivitas.js';

export default api(async (_ctx, req, res) => {
  try {
    const s = await ambilSesi(req);
    if (s?.user_id) await catatAktivitas(s.user_id, 'Autentikasi', 'Keluar dari SIMBK');
  } catch { /* keluar tetap jalan walau pencatatan gagal */ }
  hapusCookie(res);
  return { keluar: true };
}, { metode: 'POST' });
