/**
 * Satu pintu untuk semua alamat /api/<rute> — dipanggil oleh api/[rute].js.
 * Menambah modul cukup dengan mendaftarkan rutenya di sini — jumlah fungsi
 * server di Vercel tetap satu, jadi tidak terbentur batas paket gratis dan
 * fungsi lebih sering "hangat" (cepat merespons).
 */
import { kirim } from './http.js';
import masuk from './rute/masuk.js';
import sesi from './rute/sesi.js';
import keluar from './rute/keluar.js';
import gantiPeran from './rute/ganti-peran.js';
import beranda from './rute/beranda.js';
import bootstrap from './rute/bootstrap.js';
import * as presensi from './rute/presensi.js';
import * as akun from './rute/akun.js';
import * as kasus from './rute/kasus.js';
import * as layanan from './rute/layanan.js';
import * as data from './rute/data.js';
import * as asesmen from './rute/asesmen.js';
import * as sosio from './rute/sosiometri.js';
import * as evaluasi from './rute/evaluasi.js';

export const RUTE = {
  'masuk': masuk,
  'sesi': sesi,
  'keluar': keluar,
  'ganti-peran': gantiPeran,
  'beranda': beranda,
  'bootstrap': bootstrap,
  'presensi-kelas': presensi.kelas,
  'presensi-harian': presensi.harian,
  'presensi-simpan-harian': presensi.simpanHarian,
  'presensi-rekap-saya': presensi.rekapSaya,
  'presensi-sesi-jadwal': presensi.sesiJadwal,
  'presensi-sesi': presensi.sesiAmbil,
  'presensi-simpan-sesi': presensi.simpanSesi,
  'presensi-rekap-opsi': presensi.rekapOpsi,
  'presensi-rekap': presensi.rekapKelas,
  'lupa-sandi': akun.lupaSandi,
  'reset-sandi': akun.resetSandi,
  'profil': akun.profil,
  'profil-simpan': akun.profilSimpan,
  'relay-cek': akun.relayCek,
  foto: akun.foto,
  'kasus-opsi': kasus.opsi,
  'kasus-siswa': kasus.cariSiswa,
  'kejadian-buat': kasus.kejadianBuat,
  'kejadian-daftar': kasus.kejadianDaftar,
  'kejadian-detail': kasus.kejadianDetail,
  'kejadian-tindak': kasus.kejadianTindak,
  'kartu-buat': kasus.kartuBuat,
  'kartu-ubah': kasus.kartuUbah,
  'kartu-daftar': kasus.kartuDaftar,
  'kartu-detail': kasus.kartuDetail,
  'kartu-rekap': kasus.kartuRekap,
  'konseling-buat': kasus.konselingBuat,
  'catatan-buat': kasus.catatanBuat,
  'catatan-daftar': kasus.catatanDaftar,
  'catatan-hapus': kasus.catatanHapus,
  'layanan-opsi': layanan.opsi,
  'jurnal-daftar': layanan.jurnalDaftar,
  'jurnal-detail': layanan.jurnalDetail,
  'jurnal-simpan': layanan.jurnalSimpan,
  'jurnal-hapus': layanan.jurnalHapus,
  'jurnal-cetak': layanan.jurnalCetak,
  'rpl-daftar': layanan.rplDaftar,
  'rpl-detail': layanan.rplDetail,
  'rpl-simpan': layanan.rplSimpan,
  'rpl-final': layanan.rplFinal,
  'rpl-hapus': layanan.rplHapus,
  'rpl-pilihan': layanan.rplPilihan,
  'laporan-layanan-daftar': layanan.laporanDaftar,
  'laporan-layanan-detail': layanan.laporanDetail,
  'laporan-layanan-simpan': layanan.laporanSimpan,
  'laporan-layanan-hapus': layanan.laporanHapus,
  'siswa-daftar': data.siswaDaftar,
  'siswa-detail': data.siswaDetail,
  'siswa-simpan': data.siswaSimpan,
  'siswa-pengurus': data.siswaPengurus,
  'siswa-mutasi-keluar': data.siswaMutasiKeluar,
  'siswa-lulus': data.siswaLulus,
  'kelas-daftar': data.kelasDaftar,
  'kelas-simpan': data.kelasSimpan,
  'kelas-hapus': data.kelasHapus,
  'guru-daftar': data.guruDaftar,
  'penugasan-daftar': data.penugasanDaftar,
  'penugasan-simpan': data.penugasanSimpan,
  'penugasan-hapus': data.penugasanHapus,
  'grup-wali-daftar': data.grupWaliDaftar,
  'grup-wali-simpan': data.grupWaliSimpan,
  'grup-wali-hapus': data.grupWaliHapus,
  'pengguna-daftar': data.penggunaDaftar,
  'pengguna-simpan': data.penggunaSimpan,
  'pengguna-reset': data.penggunaReset,
  'pengguna-status': data.penggunaStatus,
  pengaturan: data.pengaturanBaca,
  'asesmen-opsi': asesmen.opsi,
  'asesmen-saya': asesmen.saya,
  'asesmen-token-cek': asesmen.tokenCek,
  'asesmen-kirim': asesmen.kirim,
  'asesmen-daftar': asesmen.daftar,
  'asesmen-detail': asesmen.detail,
  'asesmen-hapus': asesmen.hapusHasil,
  'asesmen-kelengkapan': asesmen.kelengkapan,
  'token-daftar': asesmen.tokenDaftar,
  'token-buat': asesmen.tokenBuat,
  'token-hapus': asesmen.tokenHapus,
  'asesmen-profil-kelas': asesmen.profilKelas,
  'sosio-status': sosio.status,
  'sosio-teman': sosio.teman,
  'sosio-token-cek': sosio.tokenCek,
  'sosio-simpan': sosio.simpan,
  'sosio-hapus': sosio.hapusData,
  'sosiogram': sosio.sosiogram,
  'bullying-daftar': sosio.bullyingDaftar,
  'bullying-simpan': sosio.bullyingSimpan,
  'bullying-hapus': sosio.bullyingHapus,
  'evaluasi-saya': evaluasi.saya,
  'evaluasi-token-cek': evaluasi.tokenCek,
  'evaluasi-kirim': evaluasi.kirim,
  'evaluasi-rekap': evaluasi.rekap,
  'pengaturan-simpan': data.pengaturanSimpan,
  'ganti-sandi': akun.gantiSandi,
  'foto-unggah': akun.fotoUnggah
};

export function jalurDari(req) {
  const q = req.query || {};
  // 1) Dari nama berkas [rute] → req.query.rute.
  let j = q.rute ?? q.jalur ?? q['...jalur'];
  if (Array.isArray(j)) j = j.join('-');
  j = String(j || '').replace(/^\/+|\/+$/g, '');
  if (RUTE[j]) return j;
  // 2) Cadangan: baca langsung dari alamat yang diminta (garis miring dianggap tanda hubung).
  const p = new URL(req.url || '/', 'http://x').pathname.replace(/^\/api\/?/, '').replace(/^\/+|\/+$/g, '').replace(/\//g, '-');
  return RUTE[p] ? p : j;
}

export default async function handler(req, res) {
  const rute = RUTE[jalurDari(req)];
  if (!rute) return kirim(res, 404, { galat: 'Alamat tidak ditemukan.' });
  return rute(req, res);
}
