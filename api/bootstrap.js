/** GET /api/bootstrap — data publik untuk halaman masuk (tanpa login). */
import { api } from '../lib/http.js';
import { config } from '../lib/db.js';

export default api(async () => {
  const c = await config();
  return {
    sekolah: {
      nama: c.nama_sekolah || 'Sekolah',
      tahun_ajaran: c.tahun_ajaran_aktif || '',
      semester: c.semester_aktif || '',
      logo: c.logo_url || ''
    }
  };
});
