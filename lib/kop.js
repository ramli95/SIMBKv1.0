/**
 * Kop surat & penanda tangan untuk dokumen cetak (aturan #19, #21).
 * Kiri selalu Kepala Sekolah; kanan menyesuaikan peran yang mencetak.
 */
import { ambilSatu, config } from './db.js';
import { hariIni } from './waktu.js';

const JABATAN = { koordinator: 'Koordinator BK', guru_bk: 'Guru BK', wali_kelas: 'Wali Kelas', guru_mapel: 'Guru Mata Pelajaran', guru_wali: 'Guru Wali' };

export function kopSekolah(cfg) {
  return {
    pemerintah: cfg.nama_pemerintah || '', dinas: cfg.nama_dinas || '', sekolah: cfg.nama_sekolah || '',
    alamat: [cfg.alamat_sekolah, cfg.kode_pos_sekolah ? 'Kode Pos ' + cfg.kode_pos_sekolah : ''].filter(Boolean).join(', '),
    kontak: [cfg.telepon_sekolah && 'Telp. ' + cfg.telepon_sekolah, cfg.website_sekolah && 'Laman ' + cfg.website_sekolah, cfg.email_sekolah && 'Pos-el ' + cfg.email_sekolah].filter(Boolean).join('  ·  '),
    identitas: [cfg.npsn_sekolah && 'NPSN ' + cfg.npsn_sekolah, cfg.akreditasi_sekolah && 'Akreditasi ' + cfg.akreditasi_sekolah].filter(Boolean).join('  ·  '),
    logo_kiri: cfg.logo_kiri_url || '', logo_kanan: cfg.logo_kanan_url || cfg.logo_url || ''
  };
}

/** { tahun_ajaran, semester, kop, ttd } — penanda tangan kanan = akun yang mencetak. */
export async function kopCetak(sesi) {
  const cfg = await config();
  const saya = sesi.user_id ? await ambilSatu('users', 'user_id', sesi.user_id, 'nama,nip') : null;
  return {
    tahun_ajaran: cfg.tahun_ajaran_aktif || '', semester: cfg.semester_aktif || '',
    kop: kopSekolah(cfg),
    ttd: {
      kota: cfg.kota_ttd || 'Makassar', tanggal: hariIni(),
      kiri: { jabatan: 'Kepala Sekolah', nama: cfg.nama_kepala_sekolah || '', nip: cfg.nip_kepala_sekolah || '' },
      kanan: { jabatan: JABATAN[sesi.role] || 'Guru', nama: saya?.nama || sesi.nama || '', nip: saya?.nip || '' }
    }
  };
}
