/** POST /api/ganti-peran  body: { peran } — alih peran cepat (aturan #11). */
import { api, GalatPengguna, profilSesi } from '../lib/http.js';
import { config } from '../lib/db.js';
import { ambilCookie, bacaToken, buatToken, pasangCookie } from '../lib/sesi.js';
import { catatAktivitas } from '../lib/aktivitas.js';
import { PERAN } from '../lib/peran.js';

export default api(async ({ sesi, body }, req, res) => {
  const peran = String(body.peran || '');
  if (!sesi.roles.includes(peran)) throw new GalatPengguna('Anda tidak memiliki peran tersebut.', 403);

  // Terbitkan ulang token dengan peran baru, masa berlaku tetap sama.
  const lama = await bacaToken(ambilCookie(req));
  const sisaDetik = Math.max(60, (lama?.exp || 0) - Math.floor(Date.now() / 1000));
  const { iat, exp, ...isi } = lama || {};
  const baru = { ...isi, role: peran };
  pasangCookie(res, await buatToken(baru, sisaDetik), sisaDetik);

  await catatAktivitas(sesi.user_id, 'Autentikasi', 'Beralih peran aktif ke ' + (PERAN[peran]?.nama || peran));
  return profilSesi({ ...sesi, role: peran }, await config());
}, { metode: 'POST', sesi: true });
