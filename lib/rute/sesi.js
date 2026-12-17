/** GET /api/sesi — pulihkan sesi saat aplikasi dibuka ulang. */
import { api, profilSesi } from '../http.js';
import { config } from '../db.js';

export default api(async ({ sesi }) => profilSesi(sesi, await config()), { sesi: true });
