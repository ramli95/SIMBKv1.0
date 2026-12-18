/* SIMBK v2 — aplikasi klien (tanpa framework). Bahasa antarmuka: Indonesia baku. */

/* ══════════ Ikon (stroke, satu path) ══════════ */
const I = {
  jaring: 'M12 3a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5zM5 16a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5zM19 16a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5zM12 8v4M12 12l-5.3 4.3M12 12l5.3 4.3M7.5 18.5h9',
  topi: 'M22 10 12 5 2 10l10 5 10-5zM6 12v5c3 2 9 2 12 0v-5',
  mail: 'M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3 7l9 6 9-6',
  gembok: 'M6 11h12a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2zM8 11V7a4 4 0 0 1 8 0v4',
  mata: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
  kanan: 'M5 12h14M13 6l6 6-6 6',
  kiriP: 'm15 6-6 6 6 6', kananP: 'm9 6 6 6-6 6', bawahP: 'm6 9 6 6 6-6',
  lonceng: 'M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0',
  tukar: 'M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7',
  cari: 'M4 11a7 7 0 1 0 14 0a7 7 0 1 0-14 0M20 20l-3.5-3.5',
  kal: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM16 3v4M8 3v4M3 10h18',
  mega: 'M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1zM15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12',
  rumah: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  orang: 'M8 8a4 4 0 1 0 8 0a4 4 0 1 0-8 0M4 21a8 8 0 0 1 16 0',
  keluar: 'M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3',
  perisai: 'M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z',
  book: 'M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z',
  clip: 'M7 4h10a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM9 4V3h6v1M9 11h6M9 15h4',
  file: 'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M8 13h8M8 17h5',
  folder: 'M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM12 10v4M12 17h.01',
  inbox: 'M22 12h-6l-2 3h-4l-2-3H2M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z',
  spark: 'M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7-4.7-1.8 4.7-1.8zM19 15l.8 2.2 2.2.8-2.2.8L19 21l-.8-2.2-2.2-.8 2.2-.8z',
  calcek: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM16 3v4M8 3v4M3 10h18M9 15l2 2 4-4',
  clock: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 7v5l3 2',
  note: 'M4 4h16v11l-5 5H4zM15 20v-5h5',
  users: 'M5.5 8a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6',
  school: 'M3 21h18M5 21V10l7-5 7 5v11M9 21v-5h6v5M12 10h.01',
  userAdd: 'M5 8a4 4 0 1 0 8 0a4 4 0 1 0-8 0M2 21a7 7 0 0 1 12-4.9M19 15v6M16 18h6',
  star: 'm12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  camera: 'M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zM9 13a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
  award: 'M8 9a4 4 0 1 0 8 0a4 4 0 1 0-8 0M9 12.5 8 21l4-2 4 2-1-8.5',
  gear: 'M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1',
  log: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2',
  chat: 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z',
  flag: 'M5 21V4h12l-2 4 2 4H5',
  cek: 'M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2',
  print: 'M6 9V3h12v6M6 17H4a1 1 0 0 1-1-1v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a1 1 0 0 1-1 1h-2M6 14h12v7H6z',
  crown: 'M3 19h18M4 16 3 7l5 4 4-6 4 6 5-4-1 9z',
  idc: 'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM6 10a2 2 0 1 0 4 0a2 2 0 1 0-4 0M5 16a3 3 0 0 1 6 0M14 10h4M14 14h4',
  setuju: 'M12 3l2.5 2 3.2-.3.8 3.1 2.7 1.8-1.2 3 1.2 3-2.7 1.8-.8 3.1-3.2-.3L12 21l-2.5-2-3.2.3-.8-3.1-2.7-1.8 1.2-3-1.2-3 2.7-1.8.8-3.1 3.2.3zM8.5 12l2.5 2.5 4.5-5',
  pie: 'M12 3v9h9a9 9 0 1 1-9-9zM15 3.5A9 9 0 0 1 20.5 9H15z',
  tren: 'M3 17l6-6 4 4 8-8M15 7h6v6',
  heart: 'M12 20s-8-4.5-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.5 12 20 12 20z',
  grid: 'M4 3h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM15 3h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM4 14h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1zM15 14h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1z',
  ok: 'm5 12 5 5 9-10',
  kunci: 'M5 15a4 4 0 1 0 8 0a4 4 0 1 0-8 0M10.8 12.2 20 3M17 6l3 3M15 8l2 2'
};
const ik = (n, kelas = '') => `<svg class="ik ${kelas}" viewBox="0 0 24 24" aria-hidden="true"><path d="${I[n] || I.grid}"/></svg>`;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (sel, el = document) => el.querySelector(sel);

/* ══════════ Warna ══════════ */
const C = {
  biru: ['#2F80ED', '#1B5FB8'], ungu: ['#8E5BE8', '#6A3BC4'], teal: ['#0FA3B1', '#0A7883'], merah: ['#E5484D', '#B4282D'],
  oranye: ['#F2994A', '#C46F1F'], pink: ['#E0559A', '#B03272'], hijau: ['#27AE60', '#1B8048'], kuning: ['#E8A317', '#B67D0B'],
  langit: ['#3BA0D9', '#2378AA'], tosca: ['#14B8A6', '#0E8C7E'], indigo: ['#6C63FF', '#4B43D1'], zaitun: ['#5C951F', '#3F6B12'],
  abu: ['#64748B', '#475569'], coklat: ['#B7791F', '#8A5A12'], magenta: ['#C026D3', '#9216A2'], navy: ['#2B4C9B', '#1B3370']
};
const ST = [['#1A5FA3', '#DCE7F4'], ['#B4282D', '#F8DADB'], ['#1B8048', '#D5F0E0'], ['#6A3BC4', '#E6DCF8'], ['#0A7883', '#D3F0F2'], ['#B4560F', '#FBE3D0']];
const NADA = { merah: ['#FDE8E8', '#B4282D', '#8A1C20'], kuning: ['#FFF1DC', '#B67D0B', '#6E4A05'], hijau: ['#E6F5EC', '#1B8048', '#145F35'], biru: ['#E3F0FC', '#1B5FB8', '#0C447C'] };
const IKON_PERAN = { koordinator: 'perisai', guru_bk: 'book', wali_kelas: 'users', guru_mapel: 'book', guru_wali: 'users', wakasek: 'chart', kepsek: 'school', siswa: 'topi', ketua_kelas: 'crown', wakil_ketua_kelas: 'crown', ortu: 'heart' };

/* ══════════ Menu per peran (aturan #22) ══════════ */
const M = (n, i, w, extra = {}) => ({ n, i, w, ...extra });
const MENU_BK = [
  M('Jurnal Harian', 'book', 'biru'), M('RPL', 'clip', 'ungu'), M('Laporan Layanan', 'file', 'teal'), M('Kartu Masalah', 'folder', 'merah'),
  M('Laporan Masuk', 'inbox', 'oranye', { lencana: 'laporan_masuk' }), M('Asesmen & Token', 'spark', 'pink'), M('Sosiometri', 'jaring', 'magenta'), M('Presensi', 'calcek', 'hijau'), M('Jadwal Konseling', 'clock', 'kuning')
];
const MENU = {
  koordinator: [...MENU_BK, M('Catatan Masalah', 'note', 'langit'), M('Data Siswa', 'users', 'tosca'), M('Rombel & Penugasan', 'school', 'navy'), M('Pengguna', 'userAdd', 'indigo'),
    M('Evaluasi', 'star', 'magenta'), M('Program BK', 'chart', 'zaitun'), M('Pengumuman', 'mega', 'oranye'), M('Dokumentasi', 'camera', 'abu'),
    M('Laporan Tambahan', 'award', 'coklat'), M('Pengaturan Sekolah', 'gear', 'abu'), M('Log Aktivitas', 'log', 'navy')],
  guru_bk: [...MENU_BK, M('Catatan Masalah', 'note', 'langit'), M('Siswa Binaan', 'users', 'tosca'), M('Chat Siswa', 'chat', 'indigo'), M('Evaluasi', 'star', 'magenta'),
    M('Program BK', 'chart', 'zaitun'), M('Pengumuman', 'mega', 'oranye'), M('Dokumentasi', 'camera', 'abu'), M('Laporan Tambahan', 'award', 'coklat')],
  wali_kelas: [M('Absensi Harian', 'cek', 'hijau'), M('Rekap Presensi', 'calcek', 'teal'), M('Siswa Kelas', 'users', 'tosca'), M('Laporan Kejadian', 'flag', 'merah'),
    M('Catatan Siswa', 'note', 'langit'), M('Kartu Masalah', 'folder', 'oranye'), M('Profil Asesmen', 'spark', 'pink'), M('Sosiometri', 'jaring', 'magenta'), M('Pengurus Kelas', 'crown', 'kuning'),
    M('Pengumuman', 'mega', 'oranye'), M('Evaluasi BK', 'star', 'magenta'), M('Cetak Rekap', 'print', 'abu')],
  guru_mapel: [M('Absensi per Sesi', 'cek', 'hijau'), M('Jadwal Mengajar', 'clock', 'kuning'), M('Rekap Presensi', 'calcek', 'teal'), M('Laporan Kejadian', 'flag', 'merah'),
    M('Kelas Diampu', 'school', 'navy'), M('Catatan Siswa', 'note', 'langit'), M('Profil Asesmen', 'spark', 'pink'), M('Pengumuman', 'mega', 'oranye'), M('Evaluasi BK', 'star', 'magenta')],
  guru_wali: [M('Kelompok Binaan', 'users', 'tosca'), M('Presensi Binaan', 'calcek', 'hijau'), M('Laporan Kejadian', 'flag', 'merah'), M('Profil Asesmen', 'spark', 'pink'),
    M('Kartu Masalah', 'folder', 'oranye'), M('Catatan Siswa', 'note', 'langit'), M('Pengumuman', 'mega', 'kuning'), M('Evaluasi BK', 'star', 'magenta')],
  wakasek: [M('Dasbor Statistik', 'pie', 'biru'), M('Laporan BK', 'file', 'teal'), M('Rekap Presensi', 'calcek', 'hijau'), M('Rekap Kasus', 'folder', 'merah'),
    M('Catatan Masalah', 'note', 'langit'), M('Pengumuman', 'mega', 'oranye'), M('Evaluasi BK', 'star', 'magenta'), M('Cetak Laporan', 'print', 'abu')],
  kepsek: [M('Dasbor Eksekutif', 'pie', 'biru'), M('Persetujuan Program', 'setuju', 'hijau', { lencana: 'persetujuan' }), M('Laporan BK', 'file', 'teal'), M('Grafik Kinerja BK', 'tren', 'ungu'),
    M('Rekap Presensi', 'calcek', 'zaitun'), M('Rekap Kasus', 'folder', 'merah'), M('Pengumuman', 'mega', 'oranye'), M('Evaluasi BK', 'star', 'magenta'), M('Cetak Laporan', 'print', 'abu')],
  siswa: [M('Asesmen', 'spark', 'pink'), M('Potensi Saya', 'orang', 'ungu'), M('Lapor Kejadian', 'flag', 'merah'), M('Chat BK', 'chat', 'biru'),
    M('Jadwal Konseling', 'clock', 'kuning'), M('Presensi', 'calcek', 'hijau'), M('Evaluasi', 'star', 'indigo'), M('Pengumuman', 'mega', 'oranye'),
    M('Biodata', 'idc', 'tosca'), M('Riwayat Layanan', 'log', 'navy')],
  ortu: [M('Presensi Anak', 'calcek', 'hijau'), M('Potensi Anak', 'spark', 'ungu'), M('Catatan Umum', 'heart', 'pink'), M('Pengumuman', 'mega', 'oranye'),
    M('Profil Anak', 'idc', 'tosca'), M('Evaluasi BK', 'star', 'magenta')]
};
MENU.ketua_kelas = [M('Absensi Kelas', 'cek', 'hijau'), M('Absensi per Sesi', 'clock', 'kuning'), ...MENU.siswa];
MENU.wakil_ketua_kelas = MENU.ketua_kelas;

/* Kelompok menu untuk menu samping (desktop). Menu tanpa kelompok masuk "Lainnya". */
const GRUP = [
  { id: 'layanan', n: 'Layanan BK', i: 'book', w: '#2F80ED', menu: ['Jurnal Harian', 'RPL', 'Laporan Layanan', 'Jadwal Konseling', 'Program BK', 'Laporan Tambahan', 'Dokumentasi', 'Chat Siswa', 'Chat BK'] },
  { id: 'kasus', n: 'Penanganan Kasus', i: 'folder', w: '#E5484D', menu: ['Laporan Masuk', 'Kartu Masalah', 'Catatan Masalah', 'Laporan Kejadian', 'Lapor Kejadian', 'Catatan Siswa', 'Rekap Kasus'] },
  { id: 'kehadiran', n: 'Kehadiran', i: 'calcek', w: '#27AE60', menu: ['Presensi', 'Absensi Harian', 'Absensi Kelas', 'Absensi per Sesi', 'Rekap Presensi', 'Presensi Binaan', 'Presensi Anak', 'Jadwal Mengajar', 'Cetak Rekap'] },
  { id: 'asesmen', n: 'Asesmen & Evaluasi', i: 'spark', w: '#E0559A', menu: ['Asesmen & Token', 'Sosiometri', 'Asesmen', 'Profil Asesmen', 'Potensi Saya', 'Potensi Anak', 'Evaluasi', 'Evaluasi BK'] },
  { id: 'siswa', n: 'Data Siswa & Kelas', i: 'users', w: '#14B8A6', menu: ['Data Siswa', 'Siswa Binaan', 'Siswa Kelas', 'Kelompok Binaan', 'Kelas Diampu', 'Pengurus Kelas', 'Biodata', 'Profil Anak', 'Riwayat Layanan', 'Catatan Umum'] },
  { id: 'laporan', n: 'Laporan & Pemantauan', i: 'chart', w: '#6C63FF', menu: ['Dasbor Statistik', 'Dasbor Eksekutif', 'Laporan BK', 'Grafik Kinerja BK', 'Persetujuan Program', 'Cetak Laporan'] },
  { id: 'info', n: 'Informasi', i: 'mega', w: '#F2994A', menu: ['Pengumuman'] },
  { id: 'atur', n: 'Pengaturan', i: 'gear', w: '#64748B', menu: ['Pengguna', 'Rombel & Penugasan', 'Pengaturan Sekolah', 'Log Aktivitas'] }
];
function kelompokkanMenu(menu) {
  const hasil = GRUP.map((g) => ({ ...g, isi: menu.filter((m) => g.menu.includes(m.n)) })).filter((g) => g.isi.length);
  const sisa = menu.filter((m) => !GRUP.some((g) => g.menu.includes(m.n)));
  if (sisa.length) hasil.push({ id: 'lain', n: 'Lainnya', i: 'grid', w: '#64748B', isi: sisa });
  return hasil;
}

const NAV = {
  koordinator: ['Layanan', 'grid', 'Pesan', 'chat'], guru_bk: ['Layanan', 'grid', 'Pesan', 'chat'],
  wali_kelas: ['Presensi', 'kal', 'Kelas', 'users'], guru_mapel: ['Presensi', 'kal', 'Kelas', 'users'], guru_wali: ['Presensi', 'kal', 'Binaan', 'users'],
  wakasek: ['Laporan', 'chart', 'Pesan', 'chat'], kepsek: ['Laporan', 'chart', 'Pesan', 'chat'],
  siswa: ['Presensi', 'kal', 'Potensi', 'spark'], ketua_kelas: ['Presensi', 'kal', 'Potensi', 'spark'], wakil_ketua_kelas: ['Presensi', 'kal', 'Potensi', 'spark'],
  ortu: ['Presensi', 'kal', 'Pesan', 'chat']
};
const CARI = { koordinator: 'Cari siswa, menu, atau laporan…', guru_bk: 'Cari siswa binaan atau laporan…', wali_kelas: 'Cari siswa di kelas Anda…', guru_mapel: 'Cari kelas atau siswa…',
  guru_wali: 'Cari siswa binaan…', wakasek: 'Cari laporan atau rekap…', kepsek: 'Cari laporan atau program…', ortu: 'Cari informasi tentang anak…' };
const JUDUL_DAFTAR = { koordinator: 'Perlu tindak lanjut', guru_bk: 'Perlu tindak lanjut', wali_kelas: 'Perhatian hari ini', guru_mapel: 'Jadwal hari ini',
  guru_wali: 'Perhatian pekan ini', wakasek: 'Ringkasan', kepsek: 'Perlu keputusan Anda', ortu: 'Kabar terbaru' };

/* ══════════ Komunikasi server ══════════ */
async function panggil(jalur, data) {
  const opsi = { credentials: 'same-origin', headers: {} };
  if (data !== undefined) {
    opsi.method = 'POST';
    opsi.headers = { 'Content-Type': 'application/json', 'X-SIMBK': '1' };
    opsi.body = JSON.stringify(data);
  }
  let res;
  try { res = await fetch(jalur, opsi); } catch { throw new Error('Tidak dapat terhubung. Periksa koneksi internet Anda.'); }
  const isi = await res.json().catch(() => ({}));
  if (res.status === 401 && isi.galat === 'SESI_HABIS') { APP.sesi = null; tampilMasuk('Sesi Anda telah berakhir. Silakan masuk kembali.'); throw new Error('SESI_HABIS'); }
  if (!res.ok) throw new Error(isi.galat || 'Terjadi kesalahan.');
  return isi;
}

function toast(pesan) {
  const t = $('#toast'); t.textContent = pesan; t.classList.add('tampil');
  clearTimeout(toast._w); toast._w = setTimeout(() => t.classList.remove('tampil'), 2800);
}

/* ══════════ Waktu ══════════ */
const ZONA = 'Asia/Makassar';
function salam() {
  const jam = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hour12: false, timeZone: ZONA }).format(new Date()));
  return jam < 10 ? 'Selamat pagi,' : jam < 15 ? 'Selamat siang,' : jam < 18 ? 'Selamat sore,' : 'Selamat malam,';
}
const tglPanjang = () => new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: ZONA }).format(new Date());
const inisial = (nama) => String(nama || '?').replace(/,.*$/, '').split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase();

/* ══════════ Halaman masuk ══════════ */
const APP = { sesi: null, sekolah: { nama: 'UPTD SPF SMPN 19 Makassar' }, jalur: 'guru', layar: 'masuk', beranda: null, foto: '', infoKe: 0, grupBuka: null };
// Tiga jalur saja. "Guru" mencakup Guru BK/Koordinator, guru (wali kelas, mapel, guru wali),
// serta Kepala Sekolah & Wakil Kepala Sekolah — peran pastinya dibaca dari akun.
const JALUR = [
  { id: 'guru', n: 'Guru', ket: 'Guru BK, guru, kepala & wakil kepala sekolah', w: '#1A5FA3', i: 'book', api: 'internal' },
  { id: 'siswa', n: 'Siswa', ket: 'Masuk dengan NISN', w: '#B87814', i: 'topi', api: 'siswa' },
  { id: 'ortu', n: 'Orang Tua', ket: 'Masuk dengan NIK orang tua/wali', w: '#A33A5B', i: 'heart', api: 'ortu' }
];
const KEUNGGULAN = [
  { i: 'book', w: '#2F80ED', j: 'Layanan BK tercatat rapi', k: 'Jurnal harian, RPL, dan laporan layanan sesuai POP BK 2016.' },
  { i: 'spark', w: '#E0559A', j: 'Asesmen & profil potensi', k: 'Instrumen digital dengan token, hasilnya langsung menjadi profil siswa.' },
  { i: 'perisai', w: '#14B8A6', j: 'Kerahasiaan terjaga', k: 'Akses bertingkat sesuai peran dan kode etik konseling.' },
  { i: 'users', w: '#F2994A', j: 'Terhubung satu sekolah', k: 'Guru, siswa, dan orang tua dalam satu aplikasi.' }
];

function panelMerek() {
  return `
    <header class="kepala">
      <div class="lapis"></div>
      <div class="isi merek">
        <div class="logo-ubin">${ik('topi')}</div>
        <div class="merek-teks">
          <h1>SIMBK</h1>
          <p>Sistem Informasi Manajemen Bimbingan dan Konseling</p>
          <span class="cip-sekolah">${esc(APP.sekolah.nama)}</span>
        </div>
        <div class="ilustrasi" aria-hidden="true">
          <div class="ilu-kartu">
            <div class="ilu-baris"><span class="ilu-av" style="background:#FBD206;color:#3D3000">${ik('topi')}</span><span class="ilu-gelembung">Bu, boleh saya konsultasi soal pilihan sekolah lanjutan?</span></div>
            <div class="ilu-baris kanan"><span class="ilu-gelembung biru">Tentu. Kita lihat dulu hasil asesmen minat dan bakatmu, ya.</span><span class="ilu-av" style="background:#fff;color:#1A5FA3">${ik('book')}</span></div>
            <div class="ilu-skor">${['#2F80ED', '#E0559A', '#27AE60', '#F2994A'].map((w, i) => `<i style="background:${w};height:${[62, 88, 48, 74][i]}%"></i>`).join('')}</div>
          </div>
          <span class="ilu-ubin u1" style="background:#E0559A;box-shadow:0 4px 0 #B03272">${ik('spark')}</span>
          <span class="ilu-ubin u2" style="background:#27AE60;box-shadow:0 4px 0 #1B8048">${ik('calcek')}</span>
          <span class="ilu-ubin u3" style="background:#F2994A;box-shadow:0 4px 0 #C46F1F">${ik('chat')}</span>
        </div>
        <ul class="keunggulan">
          ${KEUNGGULAN.map((x) => `<li><span class="ku-ik" style="background:${x.w}">${ik(x.i)}</span><span><b>${x.j}</b><small>${x.k}</small></span></li>`).join('')}
        </ul>
      </div>
    </header>`;
}

function tampilMasuk(pesan = '', jenis = 'galat') {
  if (APP.layar === 'lupa') return tampilLupa();
  const j = JALUR.find((x) => x.id === APP.jalur) || JALUR[0];
  const eks = j.api !== 'internal';
  const label1 = j.api === 'siswa' ? 'NISN' : j.api === 'ortu' ? 'NIK orang tua/wali' : 'Nama pengguna';
  const ph1 = j.api === 'siswa' ? '10 digit NISN' : j.api === 'ortu' ? '16 digit NIK' : 'nama.pengguna';
  const label2 = j.api === 'siswa' ? 'Tanggal lahir siswa' : j.api === 'ortu' ? 'Tanggal lahir orang tua/wali' : 'Kata sandi';

  $('#app').innerHTML = `
  <main class="masuk">
    ${panelMerek()}
    <form class="kartu-masuk" id="formMasuk" novalidate>
      <div><h2>Masuk ke akun Anda</h2><p class="sub">Pilih jalur masuk sesuai peran Anda.</p></div>
      <div class="jalur" role="group" aria-label="Jalur masuk">
        ${JALUR.map((x) => `<button type="button" data-jalur="${x.id}" aria-pressed="${x.id === j.id}" style="${x.id === j.id ? `background:${x.w};border-color:${x.w}` : ''}">
          <span class="jalur-ik" style="${x.id === j.id ? '' : `background:${x.w}`}">${ik(x.i)}</span>${x.n}</button>`).join('')}
      </div>
      <p class="ket-jalur">${esc(j.ket)}</p>
      ${pesan ? `<div class="${jenis === 'ok' ? 'pesan-ok' : 'pesan-galat'}" role="alert">${esc(pesan)}</div>` : ''}
      <label class="isian">${label1}
        <span class="kotak-isi">${ik(eks ? 'idc' : 'orang')}<input id="m_id" name="id" autocomplete="username" ${eks ? 'inputmode="numeric"' : 'autocapitalize="none"'} placeholder="${ph1}" required></span>
      </label>
      <label class="isian">${label2}
        <span class="kotak-isi">${ik(eks ? 'kal' : 'gembok')}
          <input id="m_sandi" name="sandi" ${eks ? 'inputmode="numeric" placeholder="dd/mm/yyyy" maxlength="10" autocomplete="bday"' : 'type="password" placeholder="Kata sandi Anda" autocomplete="current-password"'} required>
          ${eks ? '' : `<button type="button" class="tombol-ikon" id="lihatSandi" aria-label="Tampilkan kata sandi">${ik('mata')}</button>`}
        </span>
      </label>
      <div class="baris-kecil">
        <label><input type="checkbox" id="m_ingat"> Ingat saya</label>
        ${eks ? '' : '<button type="button" class="tombol-teks" id="tLupa">Lupa kata sandi?</button>'}
      </div>
      <button class="tombol-utama" type="submit" id="tombolMasuk">Masuk ${ik('kanan')}</button>
    </form>
    <footer class="kaki-masuk">
      <span>${eks ? 'Belum bisa masuk? Hubungi Guru BK untuk memastikan data Anda terdaftar.' : 'Akun guru dibuatkan oleh Koordinator BK.'}</span>
      <span>Mengacu POP BK 2016 · Permendikbud 111/2014</span>
    </footer>
  </main>`;

  document.querySelectorAll('[data-jalur]').forEach((b) => b.addEventListener('click', () => { APP.jalur = b.dataset.jalur; tampilMasuk(); $('#m_id').focus(); }));
  $('#tLupa')?.addEventListener('click', () => { APP.layar = 'lupa'; tampilLupa(); });
  $('#lihatSandi')?.addEventListener('click', (e) => {
    const inp = $('#m_sandi'); const lihat = inp.type === 'password';
    inp.type = lihat ? 'text' : 'password'; e.currentTarget.setAttribute('aria-label', lihat ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi');
  });
  if (eks) $('#m_sandi').addEventListener('input', (e) => {
    const d = e.target.value.replace(/\D/g, '').slice(0, 8);
    e.target.value = d.length > 4 ? `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}` : d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
  });
  $('#formMasuk').addEventListener('submit', async (e) => {
    e.preventDefault();
    const tombol = $('#tombolMasuk'); tombol.disabled = true; tombol.innerHTML = '<span class="putar" aria-hidden="true"></span> Memeriksa…';
    try {
      APP.sesi = await panggil('/api/masuk', { jalur: j.api, id: $('#m_id').value.trim(), sandi: $('#m_sandi').value, ingat: $('#m_ingat').checked });
      APP.beranda = null; APP.foto = '';
      tampilBeranda();
    } catch (err) {
      if (err.message !== 'SESI_HABIS') { const id = $('#m_id').value; tampilMasuk(err.message); $('#m_id').value = id; $('#m_sandi').focus(); }
    }
  });
}

/* ── Lupa kata sandi (khusus akun guru, lewat email) ── */
function tampilLupa(pesan = '', jenis = 'galat') {
  $('#app').innerHTML = `
  <main class="masuk">
    ${panelMerek()}
    <form class="kartu-masuk" id="formLupa" novalidate>
      <div><h2>Lupa kata sandi</h2><p class="sub">Kami akan mengirim tautan untuk membuat kata sandi baru ke email yang tercatat di akun Anda.</p></div>
      ${pesan ? `<div class="${jenis === 'ok' ? 'pesan-ok' : 'pesan-galat'}" role="alert">${esc(pesan)}</div>` : ''}
      <label class="isian">Nama pengguna atau email
        <span class="kotak-isi">${ik('mail')}<input id="l_id" autocomplete="username" autocapitalize="none" placeholder="nama.pengguna atau nama@email.com" required></span>
      </label>
      <button class="tombol-utama" type="submit" id="tombolLupa">Kirim tautan ${ik('kanan')}</button>
      <button type="button" class="tombol-teks" id="tKembaliMasuk" style="align-self:center">Kembali ke halaman masuk</button>
    </form>
    <footer class="kaki-masuk"><span>Akun yang belum mencantumkan email dapat meminta bantuan Koordinator BK.</span></footer>
  </main>`;
  $('#tKembaliMasuk').addEventListener('click', () => { APP.layar = 'masuk'; tampilMasuk(); });
  $('#formLupa').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = $('#l_id').value.trim();
    if (!id) return tampilLupa('Isi nama pengguna atau email Anda.');
    const t = $('#tombolLupa'); t.disabled = true; t.innerHTML = '<span class="putar" aria-hidden="true"></span> Mengirim…';
    try { const r = await panggil('/api/lupa-sandi', { id }); tampilLupa(r.pesan, 'ok'); }
    catch (err) { tampilLupa(err.message); }
  });
}

/* ── Atur ulang kata sandi dari tautan email (#reset=...) ── */
function tampilReset(token, pesan = '') {
  $('#app').innerHTML = `
  <main class="masuk">
    ${panelMerek()}
    <form class="kartu-masuk" id="formReset" novalidate>
      <div><h2>Buat kata sandi baru</h2><p class="sub">Minimal 8 karakter, memuat huruf dan angka.</p></div>
      ${pesan ? `<div class="pesan-galat" role="alert">${esc(pesan)}</div>` : ''}
      <label class="isian">Kata sandi baru
        <span class="kotak-isi">${ik('gembok')}<input id="r_1" type="password" autocomplete="new-password" required></span>
      </label>
      <label class="isian">Ulangi kata sandi baru
        <span class="kotak-isi">${ik('gembok')}<input id="r_2" type="password" autocomplete="new-password" required></span>
      </label>
      <button class="tombol-utama" type="submit" id="tombolReset">Simpan kata sandi ${ik('kanan')}</button>
    </form>
  </main>`;
  $('#formReset').addEventListener('submit', async (e) => {
    e.preventDefault();
    const a = $('#r_1').value, b = $('#r_2').value;
    if (a !== b) return tampilReset(token, 'Kedua kata sandi tidak sama.');
    const t = $('#tombolReset'); t.disabled = true; t.innerHTML = '<span class="putar" aria-hidden="true"></span> Menyimpan…';
    try {
      const r = await panggil('/api/reset-sandi', { token, sandi: a });
      history.replaceState(null, '', location.pathname);
      APP.layar = 'masuk'; APP.jalur = 'guru'; tampilMasuk(r.pesan, 'ok');
    } catch (err) { tampilReset(token, err.message); }
  });
}

/* ── Avatar: foto profil bila ada, selain itu inisial ── */
function avatar(kelas = 'avatar') {
  const s = APP.sesi;
  return APP.foto
    ? `<span class="${kelas} ada-foto"><img src="${esc(APP.foto)}" alt="" referrerpolicy="no-referrer" onerror="this.parentNode.classList.remove('ada-foto');this.remove()"><b>${esc(inisial(s.nama))}</b></span>`
    : `<span class="${kelas}"><b>${esc(inisial(s.nama))}</b></span>`;
}

/* ══════════ Beranda ══════════ */
function kartuStat(s) {
  const w = ST[s.w] || ST[0];
  return `<div class="stat" style="background:${w[0]}"><div class="l" style="color:${w[1]}">${esc(s.l)}</div><div class="n">${esc(s.n)}</div><div class="k" style="color:${w[1]}">${esc(s.k)}</div></div>`;
}

function tampilBeranda() {
  const s = APP.sesi;
  const role = s.role;
  const warnaPeran = s.peran?.warna || '#1A5FA3';
  const menu = MENU[role] || [];
  const halaman = [];
  for (let i = 0; i < menu.length; i += 8) halaman.push(menu.slice(i, i + 8));
  const nav = NAV[role] || NAV.siswa;
  const sub = APP.beranda?.sub || (role === 'koordinator' || role === 'guru_bk' || role === 'wakasek' || role === 'kepsek'
    ? `TA ${s.sekolah.tahun_ajaran} · Semester ${s.sekolah.semester}` : '');
  const b = APP.beranda;
  const info = b?.pengumuman?.length ? b.pengumuman : [{ judul: 'Selamat datang di SIMBK versi baru', isi: 'Tampilan baru sedang diperkenalkan bertahap. Modul lain menyusul.', tanggal: '' }];
  const ke = Math.min(APP.infoKe, info.length - 1);
  const satu = info[ke];

  const grupMenu = kelompokkanMenu(menu);
  if (APP.grupBuka === null) APP.grupBuka = grupMenu[0]?.id || '';
  const sematkan = bacaSematkan();
  if (b?.foto !== undefined && !APP.fotoDiubah) APP.foto = b.foto || '';

  $('#app').innerHTML = `
  <div class="kerangka-desktop ${sematkan ? 'samping-tetap' : ''}">
  <aside class="samping" aria-label="Menu samping">
    <div class="samping-atas">
      <span class="samping-logo">${ik('topi')}</span>
      <span class="samping-merek-tx"><b>SIMBK</b><small>${esc(s.sekolah.nama)}</small></span>
      <button class="tombol-sematkan" id="tSematkan" aria-pressed="${sematkan}" aria-label="${sematkan ? 'Lepas sematan menu samping (sembunyi otomatis)' : 'Sematkan menu samping'}" title="${sematkan ? 'Sembunyi otomatis' : 'Sematkan menu'}">${ik(sematkan ? 'kiriP' : 'kananP')}</button>
    </div>
    <button class="kartu-peran" id="tProfilSamping" aria-label="Profil saya">
      ${avatar('av-kecil')}
      <span class="tx"><b>${esc(s.nama)}</b><small>${esc(s.peran?.nama || role)}</small></span>
    </button>
    <nav class="samping-nav">
      <button class="nav-i" aria-current="page" title="Beranda">${ik('rumah')}<span class="lbl">Beranda</span></button>
      <button class="nav-i" data-segera="Lapor Kejadian" title="Lapor kejadian">${ik('flag')}<span class="lbl">Lapor kejadian</span></button>
      ${grupMenu.map((g) => { const buka = APP.grupBuka === g.id; const n = g.isi.reduce((t, m) => t + (m.lencana ? (b?.lencana?.[m.lencana] || 0) : 0), 0);
        return `<div class="grup-menu ${buka ? 'buka' : ''}">
        <button class="kepala-grup" data-grup="${g.id}" aria-expanded="${buka}" title="${esc(g.n)}">
          <span class="mini" style="background:${g.w}">${ik(g.i)}</span><span class="lbl">${esc(g.n)}</span>
          ${n ? `<span class="pil">${n}</span>` : ''}<span class="panah">${ik('kananP')}</span>
        </button>
        <div class="isi-grup">${g.isi.map((m) => { const c = C[m.w]; const nm = m.lencana ? b?.lencana?.[m.lencana] : 0;
          return `<button class="nav-i anak" data-segera="${esc(m.n)}"><span class="titik-menu" style="background:${c[0]}"></span><span class="lbl">${esc(m.n)}</span>${nm ? `<span class="pil">${nm}</span>` : ''}</button>`; }).join('')}</div>
      </div>`; }).join('')}
    </nav>
    <div class="samping-kaki">
      ${s.roles.length > 1 ? `<button class="nav-i" id="tPeranSamping" title="Alih peran">${ik('tukar')}<span class="lbl">Alih peran</span></button>` : ''}
      <button class="nav-i" id="tKeluarSamping" title="Keluar">${ik('keluar')}<span class="lbl">Keluar</span></button>
    </div>
  </aside>
  <main class="beranda">
    <header class="kepala">
      <div class="lapis"></div>
      <div class="isi">
        <div class="baris-sapa">
          <button class="tombol-avatar" id="tAvatar" aria-label="Profil saya">${avatar('avatar')}</button>
          <div class="sapa"><small>${salam()}</small><h1>${esc(s.nama)}</h1></div>
          <button class="tombol-lapor-desk" data-segera="Lapor kejadian">${ik('flag')}Lapor kejadian</button>
          <button class="tombol-kaca" id="tNotif" aria-label="Notifikasi${b?.notif ? `, ${b.notif} belum dibaca` : ''}">${ik('lonceng')}${b?.notif ? `<span class="lencana">${b.notif > 99 ? '99+' : b.notif}</span>` : ''}</button>
        </div>
        <div class="baris-peran">
          <button class="cip-peran" id="tPeran" aria-label="Peran aktif ${esc(s.peran?.nama)}${s.roles.length > 1 ? ', ketuk untuk alih peran' : ''}">
            <span class="bulat" style="background:${warnaPeran}">${ik(IKON_PERAN[role] || 'orang')}</span>${esc(s.peran?.nama || role)}${s.roles.length > 1 ? ik('tukar') : ''}
          </button>
          <span class="ket">${esc(sub)}</span>
        </div>
      </div>
    </header>

    <div class="tubuh">
      <label class="cari">${ik('cari')}<span class="sr">Cari</span><input type="search" id="kolomCari" placeholder="${esc(CARI[role] || 'Cari menu atau informasi…')}"></label>

      <div class="kolom-kiri">
      <section class="info" aria-label="Pengumuman">
        <div class="atas">
          <div class="teks">
            <div class="tgl">${ik('kal')}${esc(satu.tanggal || tglPanjang())}</div>
            <h2>${esc(satu.judul)}</h2>
            <p>${esc(satu.isi)}</p>
          </div>
          <div class="ubin-mega" aria-hidden="true">${ik('mega')}</div>
        </div>
        <div class="bawah">
          <div class="titik-titik">${info.map((_, i) => `<button data-info="${i}" aria-label="Pengumuman ${i + 1}" aria-current="${i === ke}"><span></span></button>`).join('')}</div>
          <button class="tombol-pil" data-segera="Detail pengumuman">Lihat detail ${ik('kanan')}</button>
        </div>
      </section>

      ${b?.token ? `
      <section class="sek-token" style="border-radius:20px;background:#15233B;padding:14px;display:flex;flex-direction:column;gap:10px;color:#fff">
        <div style="display:flex;align-items:center;gap:10px">
          <span style="width:36px;height:36px;border-radius:12px;background:var(--kuning);color:var(--kuning-ink);display:grid;place-items:center">${ik('kunci')}</span>
          <div><div style="font-size:13.5px;font-weight:800">Punya token asesmen?</div><div style="font-size:11.5px;color:#B8C3D6">Masukkan 5 karakter dari Guru BK.</div></div>
        </div>
        <form style="display:flex;gap:8px" id="formToken">
          <label class="isi-token"><span class="sr">Token asesmen</span>
            <input maxlength="5" placeholder="Contoh: A7K2Q" autocapitalize="characters" autocomplete="off"></label>
          <button style="height:46px;padding:0 16px;border-radius:14px;border:0;background:var(--kuning);color:var(--kuning-ink);font-weight:800">Mulai</button>
        </form>
      </section>` : ''}

      <section class="panel-menu" aria-label="Menu utama">
        <div class="judul-panel">
          <h2><span class="bintang"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${I.star}"/></svg></span>Menu Utama</h2>
          <div class="navigasi-hal">
            <span class="no" id="noHal">1/${halaman.length}</span>
            <button id="halKiri" aria-label="Halaman menu sebelumnya"><span>${ik('kiriP')}</span></button>
            <button id="halKanan" aria-label="Halaman menu berikutnya"><span>${ik('kananP')}</span></button>
          </div>
        </div>
        <div class="slider" id="slider">
          ${halaman.map((h) => `<div class="hal-menu">${h.map((m) => {
            const c = C[m.w]; const n = m.lencana ? b?.lencana?.[m.lencana] : 0;
            return `<button class="menu" data-segera="${esc(m.n)}"><span class="ubin" style="background:${c[0]};box-shadow:0 4px 0 ${c[1]}">${ik(m.i)}${n ? `<span class="lencana">${n}</span>` : ''}</span>${esc(m.n)}</button>`;
          }).join('')}</div>`).join('')}
        </div>
        <div class="titik-titik" style="justify-content:center" id="titikHal">
          ${halaman.map((_, i) => `<button data-hal="${i}" aria-label="Halaman menu ${i + 1}" aria-current="${i === 0}"><span></span></button>`).join('')}
        </div>
      </section>

      </div>
      <div class="kolom-kanan">
      <section class="sek-stat" aria-label="Statistik">
        <div class="stat-grid">${b ? b.stat.map(kartuStat).join('') : Array(4).fill('<div class="stat kerangka">.</div>').join('')}</div>
      </section>

      <section class="bagian" aria-label="${esc(JUDUL_DAFTAR[role] || 'Agenda saya')}">
        <div class="kepala-bagian"><h2>${esc(JUDUL_DAFTAR[role] || 'Agenda saya')}</h2></div>
        ${!b ? '<div class="kosong">Memuat…</div>' : b.daftar.length ? b.daftar.map((x) => {
          const n = NADA[x.nada] || NADA.biru;
          return `<button class="baris-item" data-segera="${esc(x.j)}"><span class="ik-kotak" style="background:${n[0]};color:${n[1]}">${ik(x.ikon)}</span>
            <span class="tx"><b>${esc(x.j)}</b><small>${esc(x.k)}</small></span><span class="tag" style="background:${n[0]};color:${n[2]}">${esc(x.tag)}</span></button>`;
        }).join('') : '<div class="kosong">Tidak ada yang perlu ditindaklanjuti saat ini.</div>'}
      </section>
      </div>
    </div>

    <nav class="nav-bawah" aria-label="Navigasi utama">
      <button aria-current="page">${ik('rumah')}Beranda</button>
      <button data-segera="${nav[0]}">${ik(nav[1])}${nav[0]}</button>
      <button class="fab" data-segera="Lapor kejadian"><span class="bulat">${ik('flag')}</span>Lapor</button>
      <button data-segera="${nav[2]}">${ik(nav[3])}${nav[2]}</button>
      <button id="tProfil">${ik('orang')}Profil</button>
    </nav>
  </main>
  </div>`;

  pasangSlider(halaman.length);
  document.querySelectorAll('[data-segera]').forEach((el) => el.addEventListener('click', () => bukaMenu(el.dataset.segera)));
  document.querySelectorAll('[data-info]').forEach((el) => el.addEventListener('click', () => { APP.infoKe = Number(el.dataset.info); tampilBeranda(); }));
  $('#tPeran').addEventListener('click', bukaAlihPeran);
  $('#tProfil').addEventListener('click', () => bukaMenu('Profil'));
  $('#tPeranSamping')?.addEventListener('click', bukaAlihPeran);
  $('#tKeluarSamping').addEventListener('click', keluar);
  $('#tProfilSamping').addEventListener('click', () => bukaMenu('Profil'));
  $('#tAvatar').addEventListener('click', () => bukaMenu('Profil'));
  $('#tSematkan').addEventListener('click', () => { simpanSematkan(!bacaSematkan()); tampilBeranda(); });
  document.querySelectorAll('[data-grup]').forEach((el) => el.addEventListener('click', () => {
    // Akordeon: membuka satu kelompok menutup yang lain.
    APP.grupBuka = APP.grupBuka === el.dataset.grup ? '' : el.dataset.grup;
    document.querySelectorAll('.grup-menu').forEach((g) => {
      const ini = g.querySelector('[data-grup]').dataset.grup === APP.grupBuka;
      g.classList.toggle('buka', ini); g.querySelector('[data-grup]').setAttribute('aria-expanded', String(ini));
    });
  }));
  $('#tNotif').addEventListener('click', () => toast('Notifikasi: sedang dipindahkan ke SIMBK versi baru.'));
  $('#formToken')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const inp = e.target.querySelector('input');
    const kode = inp.value.trim().toUpperCase();
    if (kode.length !== 5) return toast('Token terdiri dari 5 karakter.');
    try {
      const t = await panggil('/api/asesmen-token-cek', { kode });
      APP.tokenAwal = { kode, jenis: t.jenis, instrumen: t.instrumen };
      bukaMenu(t.jenis === 'evaluasi' ? 'Evaluasi' : 'Asesmen');
    } catch (err) { if (err.message !== 'SESI_HABIS') toast(err.message); }
  });
  $('#formToken input')?.addEventListener('input', (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });

  if (!b || b._role !== role) muatBeranda();
}

/* ══════════ Modul ══════════ */
// Nama menu → berkas modul di public/modul/. Menu yang belum ada di sini masih menampilkan pesan "sedang dipindahkan".
const MODUL = {
  'Presensi': 'presensi', 'Rekap Presensi': 'presensi', 'Absensi Harian': 'presensi', 'Absensi Kelas': 'presensi',
  'Absensi per Sesi': 'presensi', 'Cetak Rekap': 'presensi',
  'Lapor Kejadian': 'kasus', 'Lapor kejadian': 'kasus', 'Laporan Kejadian': 'kasus', 'Laporan Masuk': 'kasus',
  'Kartu Masalah': 'kasus', 'Catatan Masalah': 'kasus', 'Catatan Siswa': 'kasus', 'Rekap Kasus': 'kasus',
  'Jurnal Harian': 'layanan', 'RPL': 'layanan', 'Laporan Layanan': 'layanan',
  'Data Siswa': 'data', 'Siswa Binaan': 'data', 'Siswa Kelas': 'data', 'Kelompok Binaan': 'data', 'Kelas Diampu': 'data', 'Pengurus Kelas': 'data',
  'Rombel & Penugasan': 'data', 'Pengguna': 'data', 'Pengaturan Sekolah': 'data',
  'Asesmen': 'asesmen', 'Asesmen & Token': 'asesmen', 'Profil Asesmen': 'asesmen', 'Potensi Saya': 'asesmen', 'Potensi Anak': 'asesmen', 'Potensi': 'asesmen',
  'Presensi Anak': 'presensi', 'Presensi Binaan': 'presensi', 'Profil': 'profil',
  'Sosiometri': 'sosiometri', 'Evaluasi': 'evaluasi', 'Evaluasi BK': 'evaluasi'
};

/* Preferensi menu samping disimpan per perangkat (aman bila penyimpanan diblokir). */
function bacaSematkan() { try { return localStorage.getItem('simbk_samping_tetap') === '1'; } catch { return false; } }
function simpanSematkan(v) { try { localStorage.setItem('simbk_samping_tetap', v ? '1' : '0'); } catch { /* abaikan */ } }

async function bukaMenu(nama) {
  // Butir daftar beranda ("Laporan kejadian · VIII-3") membuka antrean laporan masuk.
  if (/^Laporan kejadian ·/.test(nama)) nama = ['koordinator', 'guru_bk'].includes(APP.sesi?.role) ? 'Laporan Masuk' : 'Laporan Kejadian';
  const berkas = MODUL[nama];
  if (!berkas) return toast(`${nama}: sedang dipindahkan ke SIMBK versi baru.`);
  try {
    const m = await import(`/modul/${berkas}.js`);
    window.scrollTo(0, 0);
    await m.buka({ APP, menu: nama, panggil, ik, esc, toast, $, avatar, keluar, bukaAlihPeran, kembali: () => { tampilBeranda(); window.scrollTo(0, 0); } });
  } catch (e) {
    console.error(e);
    toast('Modul gagal dimuat. Periksa koneksi lalu coba lagi.');
  }
}

function pasangSlider(n) {
  const sl = $('#slider'); if (!sl) return;
  const ke = () => Math.round(sl.scrollLeft / sl.clientWidth);
  const segarkan = () => {
    const i = ke();
    $('#noHal').textContent = `${i + 1}/${n}`;
    $('#halKiri').disabled = i <= 0; $('#halKanan').disabled = i >= n - 1;
    document.querySelectorAll('#titikHal [data-hal]').forEach((d, j) => d.setAttribute('aria-current', String(i === j)));
  };
  const geser = (i) => sl.scrollTo({ left: i * sl.clientWidth });
  $('#halKiri').addEventListener('click', () => geser(ke() - 1));
  $('#halKanan').addEventListener('click', () => geser(ke() + 1));
  document.querySelectorAll('#titikHal [data-hal]').forEach((d) => d.addEventListener('click', () => geser(Number(d.dataset.hal))));
  sl.addEventListener('scroll', () => { clearTimeout(sl._t); sl._t = setTimeout(segarkan, 60); }, { passive: true });
  segarkan();
}

async function muatBeranda() {
  const role = APP.sesi.role;
  try {
    const d = await panggil('/api/beranda');
    if (APP.sesi?.role !== role) return;
    APP.beranda = { ...d, _role: role };
    tampilBeranda();
  } catch (e) {
    if (e.message !== 'SESI_HABIS') toast(e.message);
  }
}

/* ══════════ Lembar bawah ══════════ */
function bukaLembar(html) {
  const t = document.createElement('div');
  t.className = 'tirai';
  t.innerHTML = `<div class="lembar" role="dialog" aria-modal="true"><div class="pegangan"></div>${html}</div>`;
  t.addEventListener('click', (e) => { if (e.target === t) t.remove(); });
  document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { t.remove(); document.removeEventListener('keydown', esc); } });
  document.body.appendChild(t);
  t.querySelector('button')?.focus();
  return t;
}

function bukaAlihPeran() {
  const s = APP.sesi;
  if (s.roles.length < 2) return toast(`Akun Anda hanya memiliki peran ${s.peran?.nama}.`);
  const t = bukaLembar(`<h2>Alih peran</h2>${s.daftar_peran.map((p) => `
    <button class="pilihan" data-peran="${p.id}" aria-current="${p.id === s.role}"><span class="bulat" style="background:${p.warna}">${ik(IKON_PERAN[p.id] || 'orang')}</span><b>${esc(p.nama)}</b>${p.id === s.role ? ik('ok') : ''}</button>`).join('')}`);
  t.querySelectorAll('[data-peran]').forEach((b) => b.addEventListener('click', async () => {
    if (b.dataset.peran === s.role) return t.remove();
    try {
      APP.sesi = await panggil('/api/ganti-peran', { peran: b.dataset.peran });
      APP.beranda = null; APP.infoKe = 0; APP.grupBuka = null; t.remove(); tampilBeranda();
      toast(`Peran aktif: ${APP.sesi.peran.nama}`);
    } catch (e) { if (e.message !== 'SESI_HABIS') toast(e.message); }
  }));
}

async function keluar() {
  try { await panggil('/api/keluar', {}); } catch { /* tetap keluar */ }
  APP.sesi = null; APP.beranda = null; APP.foto = ''; APP.fotoDiubah = false; APP.grupBuka = null; APP.layar = 'masuk'; tampilMasuk();
}

/* ══════════ Mulai ══════════ */
async function mulai() {
  const reset = location.hash.match(/^#reset=([\w.-]+)$/);
  try {
    const b = await fetch('/api/bootstrap').then((r) => r.json());
    if (b?.sekolah?.nama) APP.sekolah = b.sekolah;
  } catch { /* tampilkan nama bawaan */ }
  if (reset) return tampilReset(reset[1]);
  try {
    const r = await fetch('/api/sesi', { credentials: 'same-origin' });
    if (r.ok) { APP.sesi = await r.json(); return tampilBeranda(); }
  } catch { /* belum masuk */ }
  tampilMasuk();
}

if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
mulai();
