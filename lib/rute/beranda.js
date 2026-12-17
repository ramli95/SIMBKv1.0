/**
 * GET /api/beranda — isi beranda sesuai PERAN AKTIF.
 * Aturan #22: setiap peran hanya melihat kelas/binaan/anggotanya sendiri.
 * Wakasek & Kepala Sekolah hanya menerima rekap angka, tanpa rincian kasus.
 */
import { api } from '../http.js';
import { ambilSemua, hitung, config } from '../db.js';
import { hariIni, awalBulan, namaHari } from '../waktu.js';
import { PERAN } from '../peran.js';
import { ambilFoto } from './akun.js';

const JUMLAH_INSTRUMEN = 8;

/* ── Pembantu ── */
const unik = (arr) => [...new Set(arr.filter(Boolean))];
const fmtTgl = (iso) => { const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${m[3]}/${m[2]}/${m[1]}` : ''; };
const angka = (n) => String(n).replace('.', ',');

/** Akumulasi presensi = (Hadir + Terlambat) / semua catatan × 100 (aturan #14). */
function presensi(baris) {
  if (!baris.length) return null;
  const ht = baris.filter((r) => r.status === 'Hadir' || r.status === 'Terlambat').length;
  const p = Math.round((ht / baris.length) * 1000) / 10;
  return { persen: p, teks: angka(p) + '%', ht, total: baris.length };
}

function tambahHari(iso, n) {
  const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

async function pengumuman(sesi, hari) {
  const semua = await ambilSemua('pengumuman', 'pengumuman_id,judul,isi,target_peran,tanggal_mulai,tanggal_selesai,status,penting',
    (q) => q.eq('status', 'aktif'));
  return semua
    .filter((p) => {
      const t = String(p.target_peran || 'semua').split(',').map((x) => x.trim());
      const cocok = t.includes('semua') || t.includes(sesi.role) || t.includes(sesi.jalur);
      const mulai = !p.tanggal_mulai || p.tanggal_mulai <= hari;
      const selesai = !p.tanggal_selesai || p.tanggal_selesai >= hari;
      return cocok && mulai && selesai;
    })
    .sort((a, b) => (String(b.penting) === 'ya') - (String(a.penting) === 'ya') || String(b.tanggal_mulai).localeCompare(String(a.tanggal_mulai)))
    .slice(0, 4)
    .map((p) => ({ judul: p.judul, isi: String(p.isi || '').slice(0, 160), tanggal: fmtTgl(p.tanggal_mulai) }));
}

async function notifBelumDibaca(sesi) {
  const id = sesi.user_id || sesi.siswa_id;
  if (!id) return 0;
  return hitung('notifikasi', (q) => q.eq('user_id', id).neq('dibaca', 'ya'));
}

function kartu(l, n, k, warna) { return { l, n: String(n), k, w: warna }; }
function item(j, k, tag, nada, ikon) { return { j, k, tag, nada, ikon }; }

/* ── Cakupan data per peran ── */
async function kelasMilik(kolom, uid) {
  return ambilSemua('kelas', 'kelas_id,nama_kelas', (q) => q.eq(kolom, uid));
}

async function siswaAktif(filter) {
  const s = await ambilSemua('siswa', 'siswa_id,kelas_id', (q) => q.eq('status', 'aktif'));
  return filter ? s.filter(filter) : s;
}

/* ── Isi per peran ── */
async function berandaBK(sesi, cfg, hari) {
  const semua = sesi.role === 'koordinator';
  const kelas = semua ? await ambilSemua('kelas', 'kelas_id,nama_kelas') : await kelasMilik('guru_bk_user_id', sesi.user_id);
  const idKelas = new Set(kelas.map((k) => k.kelas_id));
  const namaKelas = Object.fromEntries(kelas.map((k) => [k.kelas_id, k.nama_kelas]));
  const dalam = (kid) => semua || idKelas.has(kid);

  const [siswa, kejadian, kasus, hadir, asesmen, jadwal] = await Promise.all([
    siswaAktif((s) => dalam(s.kelas_id)),
    ambilSemua('laporan_kejadian', 'kejadian_id,kelas_id,sumber,tanggal_lapor,status', (q) => q.eq('status', 'baru')),
    ambilSemua('kartu_masalah', 'kartu_id,siswa_id,tingkat,status', (q) => q.neq('status', 'selesai')),
    ambilSemua('kehadiran', 'status,kelas_id', (q) => q.eq('tipe', 'harian').eq('tanggal', hari)),
    ambilSemua('asesmen_hasil', 'siswa_id', (q) => q.eq('tahun_ajaran', cfg.tahun_ajaran_aktif || '')),
    ambilSemua('jadwal_konseling', 'jadwal_id,kelas_id,guru_bk_user_id,tanggal,jam,status',
      (q) => q.gte('tanggal', hari).lte('tanggal', tambahHari(hari, 7)))
  ]);
  const idSiswa = new Set(siswa.map((s) => s.siswa_id));
  const lap = kejadian.filter((k) => dalam(k.kelas_id)).sort((a, b) => String(b.tanggal_lapor).localeCompare(String(a.tanggal_lapor)));
  const kas = kasus.filter((k) => idSiswa.has(k.siswa_id));
  const berat = kas.filter((k) => k.tingkat === 'Berat').length;
  const pHari = presensi(hadir.filter((h) => dalam(h.kelas_id)));
  const sudahAsesmen = unik(asesmen.map((a) => a.siswa_id)).filter((id) => idSiswa.has(id)).length;
  const jdw = jadwal.filter((j) => semua ? true : j.guru_bk_user_id === sesi.user_id);
  const menunggu = jdw.filter((j) => j.status === 'menunggu');

  const stat = [
    kartu('Laporan masuk', lap.length, 'menunggu tindak lanjut', 0),
    kartu('Kasus aktif', kas.length, berat ? `${berat} kategori berat` : 'tidak ada kategori berat', 1),
    semua
      ? kartu('Presensi hari ini', pHari ? pHari.teks : '–', pHari ? 'Hadir + Terlambat' : 'belum ada absensi', 2)
      : kartu('Jadwal konseling', jdw.length, '7 hari ke depan', 3),
    kartu('Asesmen terisi', sudahAsesmen, `dari ${siswa.length} siswa`, semua ? 3 : 2)
  ];
  const daftar = [
    ...lap.slice(0, 2).map((k) => item(`Laporan kejadian · ${namaKelas[k.kelas_id] || 'tanpa kelas'}`,
      `Dari ${PERAN[k.sumber]?.nama || k.sumber || 'pelapor'} · ${fmtTgl(k.tanggal_lapor)}`, 'Baru', 'merah', 'flag')),
    ...menunggu.slice(0, 1).map((j) => item('Permintaan konseling', `${fmtTgl(j.tanggal)} · ${j.jam || ''}`.trim(), 'Jadwal', 'kuning', 'clock'))
  ].slice(0, 3);
  return { stat, daftar, lencana: { laporan_masuk: lap.length } };
}

async function berandaWali(sesi, cfg, hari) {
  const kelas = await kelasMilik('wali_kelas_user_id', sesi.user_id);
  const id = new Set(kelas.map((k) => k.kelas_id));
  const bln = awalBulan();
  const [siswa, hariIniRows, alpa, laporan, asesmen] = await Promise.all([
    siswaAktif((s) => id.has(s.kelas_id)),
    ambilSemua('kehadiran', 'status,kelas_id,siswa_id', (q) => q.eq('tipe', 'harian').eq('tanggal', hari)),
    ambilSemua('kehadiran', 'siswa_id,kelas_id', (q) => q.eq('tipe', 'harian').eq('status', 'Alpa').gte('tanggal', bln).lte('tanggal', hari)),
    ambilSemua('laporan_kejadian', 'kejadian_id,status,tanggal_lapor', (q) => q.eq('pelapor_user_id', sesi.user_id)),
    ambilSemua('asesmen_hasil', 'siswa_id', (q) => q.eq('tahun_ajaran', cfg.tahun_ajaran_aktif || ''))
  ]);
  const idSiswa = new Set(siswa.map((s) => s.siswa_id));
  const hr = hariIniRows.filter((h) => id.has(h.kelas_id));
  const p = presensi(hr);
  const al = alpa.filter((a) => id.has(a.kelas_id));
  const belum = Math.max(0, siswa.length - unik(hr.map((h) => h.siswa_id)).length);
  const nama = kelas.map((k) => k.nama_kelas).join(', ');
  const lapTerbaru = laporan.sort((a, b) => String(b.tanggal_lapor).localeCompare(String(a.tanggal_lapor)))[0];

  return {
    sub: kelas.length ? `Kelas ${nama} · ${siswa.length} siswa` : 'Belum ditugaskan sebagai wali kelas',
    stat: [
      kartu('Presensi hari ini', p ? p.teks : '–', p ? `${p.ht} dari ${siswa.length} siswa` : 'belum diabsen', 2),
      kartu('Alpa bulan ini', al.length, `${unik(al.map((a) => a.siswa_id)).length} siswa`, 1),
      kartu('Laporan dikirim', laporan.length, 'ke Guru BK', 0),
      kartu('Asesmen kelas', `${unik(asesmen.map((a) => a.siswa_id)).filter((x) => idSiswa.has(x)).length}/${siswa.length}`, 'siswa selesai', 3)
    ],
    daftar: [
      ...(kelas.length && belum ? [item(`${belum} siswa belum ada keterangan`, `Absensi harian · ${fmtTgl(hari)}`, 'Cek', 'merah', 'cek')] : []),
      ...(lapTerbaru ? [item('Laporan terakhir Anda', `Status: ${lapTerbaru.status} · ${fmtTgl(lapTerbaru.tanggal_lapor)}`, 'Info', 'biru', 'folder')] : [])
    ]
  };
}

async function berandaMapel(sesi, cfg, hari) {
  const tugas = await ambilSemua('penugasan_mengajar', 'kelas_id,mapel,hari,jam_ke_mulai,jam_ke_selesai,status,tahun_ajaran',
    (q) => q.eq('user_id', sesi.user_id));
  const aktif = tugas.filter((t) => (!t.tahun_ajaran || t.tahun_ajaran === cfg.tahun_ajaran_aktif) && String(t.status || 'aktif') !== 'nonaktif');
  const idKelas = unik(aktif.map((t) => t.kelas_id));
  const mapel = new Set(aktif.map((t) => t.mapel));
  const hariNama = namaHari();
  const sesiHariIni = aktif.filter((t) => t.hari === hariNama).sort((a, b) => Number(a.jam_ke_mulai) - Number(b.jam_ke_mulai));
  const kelas = idKelas.length ? await ambilSemua('kelas', 'kelas_id,nama_kelas', (q) => q.in('kelas_id', idKelas)) : [];
  const namaKelas = Object.fromEntries(kelas.map((k) => [k.kelas_id, k.nama_kelas]));

  const [rowsHari, rowsBulan, siswa, laporan] = await Promise.all([
    idKelas.length ? ambilSemua('kehadiran', 'kelas_id,jam_ke', (q) => q.eq('tipe', 'per_sesi').eq('tanggal', hari).in('kelas_id', idKelas)) : [],
    idKelas.length ? ambilSemua('kehadiran', 'status,mapel', (q) => q.eq('tipe', 'per_sesi').gte('tanggal', awalBulan()).lte('tanggal', hari).in('kelas_id', idKelas)) : [],
    siswaAktif((s) => idKelas.includes(s.kelas_id)),
    hitung('laporan_kejadian', (q) => q.eq('pelapor_user_id', sesi.user_id))
  ]);
  const sudah = (t) => rowsHari.some((r) => r.kelas_id === t.kelas_id && String(r.jam_ke) === String(t.jam_ke_mulai));
  const p = presensi(rowsBulan.filter((r) => mapel.has(r.mapel)));

  return {
    sub: `${[...mapel].join(', ') || 'Mapel'} · ${idKelas.length} kelas diampu`,
    stat: [
      kartu('Sesi hari ini', sesiHariIni.length, `${sesiHariIni.filter(sudah).length} sudah diabsen`, 0),
      kartu('Presensi mapel', p ? p.teks : '–', 'bulan ini', 2),
      kartu('Kelas diampu', idKelas.length, `${siswa.length} siswa`, 4),
      kartu('Laporan dikirim', laporan, 'ke Guru BK', 1)
    ],
    daftar: sesiHariIni.slice(0, 3).map((t) => item(
      `Jam ke-${t.jam_ke_mulai}${t.jam_ke_selesai && t.jam_ke_selesai !== t.jam_ke_mulai ? '–' + t.jam_ke_selesai : ''} · ${namaKelas[t.kelas_id] || t.kelas_id}`,
      `${t.mapel} · ${sudah(t) ? 'Sudah diabsen' : 'Belum diabsen'}`,
      sudah(t) ? 'Selesai' : 'Absen', sudah(t) ? 'hijau' : 'merah', 'cek'))
  };
}

async function berandaGuruWali(sesi, cfg, hari) {
  const grup = await ambilSemua('bimbingan_wali', 'grup_id,nama_grup,siswa_ids,status', (q) => q.eq('guru_wali_user_id', sesi.user_id));
  const ids = unik(grup.filter((g) => String(g.status || 'aktif') !== 'nonaktif').flatMap((g) => String(g.siswa_ids || '').split(',').map((x) => x.trim())));
  if (!ids.length) {
    return { sub: 'Belum ada kelompok binaan', stat: [kartu('Siswa binaan', 0, 'belum ditetapkan', 4), kartu('Presensi binaan', '–', 'bulan ini', 2), kartu('Kasus dipantau', 0, 'oleh Guru BK', 1), kartu('Asesmen binaan', '0/0', 'siswa selesai', 3)], daftar: [] };
  }
  const [rows, kasus, asesmen] = await Promise.all([
    ambilSemua('kehadiran', 'status,siswa_id,tanggal', (q) => q.eq('tipe', 'harian').gte('tanggal', awalBulan()).lte('tanggal', hari).in('siswa_id', ids)),
    ambilSemua('kartu_masalah', 'kartu_id', (q) => q.neq('status', 'selesai').in('siswa_id', ids)),
    ambilSemua('asesmen_hasil', 'siswa_id', (q) => q.eq('tahun_ajaran', cfg.tahun_ajaran_aktif || '').in('siswa_id', ids))
  ]);
  const p = presensi(rows);
  const pekan = tambahHari(hari, -6);
  const alpaPekan = unik(rows.filter((r) => r.status === 'Alpa' && r.tanggal >= pekan).map((r) => r.siswa_id)).length;
  return {
    sub: `Kelompok binaan · ${ids.length} siswa`,
    stat: [
      kartu('Siswa binaan', ids.length, `${grup.length} kelompok`, 4),
      kartu('Presensi binaan', p ? p.teks : '–', 'bulan ini', 2),
      kartu('Kasus dipantau', kasus.length, 'oleh Guru BK', 1),
      kartu('Asesmen binaan', `${unik(asesmen.map((a) => a.siswa_id)).length}/${ids.length}`, 'siswa selesai', 3)
    ],
    daftar: alpaPekan ? [item(`${alpaPekan} siswa binaan alpa pekan ini`, `${fmtTgl(pekan)} – ${fmtTgl(hari)}`, 'Cek', 'merah', 'cek')] : []
  };
}

async function berandaManajemen(sesi, cfg, hari) {
  const bln = awalBulan();
  const [jurnal, kasus, rows, evaluasi, program] = await Promise.all([
    hitung('jurnal_harian', (q) => q.gte('tanggal', bln).lte('tanggal', hari)),
    ambilSemua('kartu_masalah', 'tingkat', (q) => q.neq('status', 'selesai')),
    ambilSemua('kehadiran', 'status', (q) => q.eq('tipe', 'harian').gte('tanggal', bln).lte('tanggal', hari)),
    ambilSemua('evaluasi_layanan', 'skor_rata', (q) => q.eq('tahun_ajaran', cfg.tahun_ajaran_aktif || '')),
    ambilSemua('program_bk', 'program_id,status_persetujuan')
  ]);
  const p = presensi(rows);
  const skor = evaluasi.map((e) => parseFloat(String(e.skor_rata).replace(',', '.'))).filter((x) => !isNaN(x));
  const rata = skor.length ? angka(Math.round((skor.reduce((a, b) => a + b, 0) / skor.length) * 10) / 10) : '–';
  const menunggu = program.filter((x) => /menunggu|diajukan/i.test(String(x.status_persetujuan || ''))).length;
  const berat = kasus.filter((k) => k.tingkat === 'Berat').length;
  const kep = sesi.role === 'kepsek';

  const stat = [
    kep ? kartu('Menunggu persetujuan', menunggu, 'program BK', 1) : kartu('Layanan BK', jurnal, 'jurnal bulan ini', 0),
    kep ? kartu('Layanan BK', jurnal, 'jurnal bulan ini', 0) : kartu('Kasus aktif', kasus.length, 'rekap per kategori', 1),
    kartu('Presensi sekolah', p ? p.teks : '–', 'bulan ini', 2),
    kartu('Kepuasan layanan', rata, skor.length ? `${skor.length} responden` : 'belum ada responden', 3)
  ];
  const daftar = kep
    ? (menunggu ? [item('Program BK menunggu persetujuan', `${menunggu} kegiatan diajukan`, 'Tinjau', 'kuning', 'setuju')] : [])
    : [item(`${kasus.length} kasus aktif`, `${berat} kategori berat · rekap tanpa rincian`, 'Info', 'biru', 'folder')];
  return { stat, daftar, lencana: { persetujuan: menunggu } };
}

async function berandaSiswaOrtu(sesi, cfg, hari) {
  const sid = sesi.siswa_id;
  const [rows, asesmen, jadwal] = await Promise.all([
    ambilSemua('kehadiran', 'status,tanggal', (q) => q.eq('tipe', 'harian').eq('siswa_id', sid).gte('tanggal', awalBulan()).lte('tanggal', hari)),
    ambilSemua('asesmen_hasil', 'instrumen', (q) => q.eq('siswa_id', sid).eq('tahun_ajaran', cfg.tahun_ajaran_aktif || '')),
    ambilSemua('jadwal_konseling', 'tanggal,jam,status,metode', (q) => q.eq('siswa_id', sid).gte('tanggal', hari).order('tanggal'))
  ]);
  const p = presensi(rows);
  const nAses = unik(asesmen.map((a) => a.instrumen)).length;
  const terima = jadwal.find((j) => /terima|setuju/i.test(String(j.status)));
  const izinSakit = rows.filter((r) => r.status === 'Izin' || r.status === 'Sakit').length;
  const telat = rows.filter((r) => r.status === 'Terlambat' || r.status === 'Alpa').sort((a, b) => b.tanggal.localeCompare(a.tanggal))[0];
  const ortu = sesi.role === 'ortu';

  return {
    sub: ortu ? `${sesi.nama_anak || ''} · Kelas ${sesi.nama_kelas || '-'}` : `NISN ${sesi.username} · Kelas ${sesi.nama_kelas || '-'}`,
    token: !ortu,
    stat: ortu
      ? [kartu('Presensi anak', p ? p.teks : '–', 'bulan ini', 2), kartu('Izin/Sakit', izinSakit, 'hari bulan ini', 5),
         kartu('Asesmen anak', `${nAses}/${JUMLAH_INSTRUMEN}`, 'selesai', 3), kartu('Kehadiran tercatat', rows.length, 'hari bulan ini', 0)]
      : [kartu('Presensi', p ? p.teks : '–', 'bulan ini', 2), kartu('Asesmen', `${nAses}/${JUMLAH_INSTRUMEN}`, 'selesai', 3),
         kartu('Konseling', terima ? fmtTgl(terima.tanggal).slice(0, 5) : '–', terima ? `${terima.jam || ''} WITA`.trim() : 'belum ada jadwal', 5),
         kartu('Kehadiran tercatat', rows.length, 'hari bulan ini', 0)],
    daftar: [
      ...(terima ? [item('Jadwal konseling diterima', `${fmtTgl(terima.tanggal)} · ${terima.jam || ''}`, 'Diterima', 'hijau', 'ok')] : []),
      ...(telat ? [item(`${ortu ? (sesi.nama_anak || 'Anak') : 'Kamu'} tercatat ${telat.status.toLowerCase()}`, fmtTgl(telat.tanggal), telat.status, telat.status === 'Alpa' ? 'merah' : 'kuning', 'clock')] : [])
    ]
  };
}

export default api(async ({ sesi }) => {
  const cfg = await config();
  const hari = hariIni();
  const r = sesi.role;
  let isi;
  if (r === 'koordinator' || r === 'guru_bk') isi = await berandaBK(sesi, cfg, hari);
  else if (r === 'wali_kelas') isi = await berandaWali(sesi, cfg, hari);
  else if (r === 'guru_mapel') isi = await berandaMapel(sesi, cfg, hari);
  else if (r === 'guru_wali') isi = await berandaGuruWali(sesi, cfg, hari);
  else if (r === 'wakasek' || r === 'kepsek') isi = await berandaManajemen(sesi, cfg, hari);
  else isi = await berandaSiswaOrtu(sesi, cfg, hari);

  const [info, notif, foto] = await Promise.all([pengumuman(sesi, hari), notifBelumDibaca(sesi), ambilFoto(sesi)]);
  return { tanggal: hari, ...isi, pengumuman: info, notif, foto };
}, { sesi: true });
