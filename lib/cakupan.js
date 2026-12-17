/**
 * Cakupan akses per peran (aturan #22) — padanan _cakupanKelasId di versi
 * Apps Script. Setiap peran hanya melihat kelas/binaan/kelompoknya; peran
 * ganda pada orang yang sama tetap disaring menurut PERAN AKTIF.
 *
 *   null  = tanpa batas (Koordinator, Wakasek, Kepsek)
 *   array = hanya kelas_id di dalamnya
 */
import { ambilSemua, idBaru, tambah } from './db.js';
import { stempelDb } from './waktu.js';

export const perananSiswa = (sesi) => sesi.jalur === 'siswa';

export async function cakupanKelasId(sesi) {
  const r = sesi.role;
  if (['koordinator', 'wakasek', 'kepsek'].includes(r)) return null;
  if (sesi.jalur === 'siswa' || sesi.jalur === 'ortu') return sesi.kelas_id ? [sesi.kelas_id] : [];
  if (r === 'guru_bk') return (await ambilSemua('kelas', 'kelas_id', (q) => q.eq('guru_bk_user_id', sesi.user_id))).map((k) => k.kelas_id);
  if (r === 'wali_kelas') return (await ambilSemua('kelas', 'kelas_id', (q) => q.eq('wali_kelas_user_id', sesi.user_id))).map((k) => k.kelas_id);
  if (r === 'guru_mapel') {
    const t = await ambilSemua('penugasan_mengajar', 'kelas_id,status', (q) => q.eq('user_id', sesi.user_id));
    return [...new Set(t.filter((p) => String(p.status || 'aktif').toLowerCase() !== 'nonaktif').map((p) => p.kelas_id))];
  }
  if (r === 'guru_wali') {
    const ids = await siswaBinaanGuruWali(sesi.user_id);
    if (!ids.length) return [];
    const s = await ambilSemua('siswa', 'kelas_id', (q) => q.in('siswa_id', ids));
    return [...new Set(s.map((x) => x.kelas_id).filter(Boolean))];
  }
  return [];
}

/** Siswa anggota kelompok binaan Guru Wali (tabel bimbingan_wali, kolom siswa_ids dipisah koma). */
export async function siswaBinaanGuruWali(userId) {
  const grup = await ambilSemua('bimbingan_wali', 'siswa_ids,status', (q) => q.eq('guru_wali_user_id', userId));
  const ids = new Set();
  grup.filter((g) => String(g.status || 'aktif').toLowerCase() !== 'nonaktif')
    .forEach((g) => String(g.siswa_ids || '').split(',').map((x) => x.trim()).filter(Boolean).forEach((x) => ids.add(x)));
  return [...ids];
}

export const dalamCakupan = (cakupan, kelasId) => cakupan === null || cakupan.includes(kelasId);

/** Notifikasi ke satu akun (atau satu peran). Email dikirim belakangan oleh pemroses antrean. */
export async function kirimNotifikasi(n) {
  try {
    await tambah('notifikasi', {
      notif_id: await idBaru('NTF'), user_id: n.user_id || '', role: n.role || '',
      judul: n.judul, isi: n.isi || '', kategori: n.kategori || 'umum', tone: n.tone || 'acc',
      ref_modul: n.ref_modul || '', ref_id: n.ref_id || '', dibaca: 'tidak',
      kirim_email: n.kirim_email ? 'ya' : 'tidak', email_terkirim: 'tidak', created_at: stempelDb()
    });
  } catch (e) {
    console.error('kirimNotifikasi', e.message);
  }
}
