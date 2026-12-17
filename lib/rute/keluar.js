/** POST /api/keluar — hapus cookie sesi. */
import { api, ambilSesi } from '../http.js';
import { hapusCookie } from '../sesi.js';
import { catatAktivitas } from '../aktivitas.js';

export default api(async (_ctx, req, res) => {
  try {
    const s = await ambilSesi(req);
    if (s?.user_id) await catatAktivitas(s.user_id, 'Autentikasi', 'Keluar dari SIMBK');
  } catch { /* keluar tetap jalan walau pencatatan gagal */ }
  hapusCookie(res);
  return { keluar: true };
}, { metode: 'POST' });
