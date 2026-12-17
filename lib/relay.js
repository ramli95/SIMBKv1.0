/**
 * Panggil SIMBK Relay (Apps Script milik sekolah, lihat relay-gas/Relay.gs)
 * untuk mengirim email lewat akun Google sekolah dan menyimpan berkas di Drive.
 */
import { GalatPengguna } from './http.js';

export function relaySiap() {
  return !!(process.env.RELAY_URL && process.env.RELAY_RAHASIA);
}

export async function relay(aksi, data = {}) {
  if (!relaySiap()) throw new GalatPengguna('Layanan email & Google Drive sekolah belum disambungkan. Hubungi Koordinator BK.', 503);
  let res;
  try {
    res = await fetch(process.env.RELAY_URL, {
      method: 'POST',
      // text/plain agar Apps Script menerima tanpa preflight; isi tetap JSON.
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ rahasia: process.env.RELAY_RAHASIA, aksi, ...data }),
      redirect: 'follow'
    });
  } catch {
    throw new Error('Relay tidak dapat dihubungi.');
  }
  const isi = await res.json().catch(() => null);
  if (!isi?.ok) throw new Error('Relay gagal: ' + (isi?.galat || res.status));
  return isi;
}

/** Ambil ID folder dari nilai config folder_drive_id (boleh URL lengkap atau ID saja). */
export function idFolder(nilai) {
  const s = String(nilai || '').trim();
  const m = s.match(/folders\/([A-Za-z0-9_-]{10,})/) || s.match(/^([A-Za-z0-9_-]{10,})$/);
  return m ? m[1] : '';
}

/** Alamat gambar Drive (disimpan di database sebagai rujukan berkas). */
export const urlGambarDrive = (id) => `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w320`;

/** ID berkas Drive dari URL apa pun (thumbnail?id=, open?id=, /file/d/ID/, uc?id=). */
export function idBerkasDrive(url) {
  const s = String(url || '');
  const m = s.match(/[?&]id=([A-Za-z0-9_-]{6,})/) || s.match(/\/d\/([A-Za-z0-9_-]{6,})/);
  return m ? m[1] : '';
}

/**
 * Alamat foto untuk <img> di SIMBK. Akun belajar.id melarang tautan publik,
 * jadi gambar tidak bisa dibuka langsung dari Drive: SIMBK mengambilnya
 * lewat relay (GET /api/foto). ?v= berubah tiap ganti foto agar cache segar.
 */
export function alamatFoto(fotoUrl) {
  const id = idBerkasDrive(fotoUrl);
  if (id) return `/api/foto?v=${id}`;
  return /^https:\/\//.test(String(fotoUrl || '')) ? fotoUrl : '';
}
