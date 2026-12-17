/** GET /api/sesi — pulihkan sesi saat aplikasi dibuka ulang. */
import { api, profilSesi } from '../lib/http.js';
import { config } from '../lib/db.js';

export default api(async ({ sesi }) => profilSesi(sesi, await config()), { sesi: true });
