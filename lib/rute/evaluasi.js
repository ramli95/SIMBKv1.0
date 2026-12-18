/**
 * Evaluasi Kepuasan & Hasil Layanan BK (padanan Evaluasi.gs).
 * Empat instrumen ditranskripsi APA ADANYA dari lampiran POP BK 2016:
 *   ortu (Lampiran 29), guru_kepsek (Lampiran 30), siswa_proses (Lampiran 28),
 *   siswa_hasil (Lampiran 26 — dinilai per sesi bimbingan yang diikuti).
 * Siswa wajib token jenis 'evaluasi' (aturan #23); responden lain langsung mengisi.
 */
import { api, GalatPengguna } from '../http.js';
import { ambilSemua, idBaru, tambah, config } from '../db.js';
import { hariIni, tglNormal } from '../waktu.js';
import { catatAktivitas } from '../aktivitas.js';
import { perananSiswa } from '../cakupan.js';
import { cariToken, catatPakai } from '../token.js';
import { kopCetak } from '../kop.js';

export const EVALUASI_INSTRUMEN = {
  ortu: {
    nama: 'Skala Kepuasan Orang Tua tentang Layanan Bimbingan dan Konseling',
    frekuensi: 'triwulan',
    skala: ['Sangat Tidak Sesuai', 'Tidak Sesuai', 'Sesuai', 'Sangat Sesuai'],
    item: [
      'Saya tahu nama guru bimbingan dan konseling',
      'Saya tahu ruangan kerja guru bimbingan dan konseling di sekolah',
      'Saya faham cara menghubungi guru bimbingan dan konseling',
      'Saya sudah melakukan komunikasi dengan guru bimbingan dan konseling',
      'Guru bimbingan dan konseling menerima kehadiran dengan baik',
      'Guru bimbingan dan konseling memperhatikan permintaan saya dengan cepat',
      'Guru bimbingan dan konseling melakukan dialog dengan penuh penghargaan',
      'Layanan bimbingan dan konseling memberikan perubahan yang lebih baik untuk anak saya',
      'Guru bimbingan dan konseling membimbing perencanaan masa depan anak saya'
    ]
  },
  guru_kepsek: {
    nama: 'Skala Kepuasan Guru dan Kepala Sekolah tentang Bimbingan dan Konseling',
    frekuensi: 'triwulan',
    skala: ['Sangat Tidak Baik', 'Tidak Baik', 'Baik', 'Sangat Baik'],
    item: [
      'Saya mengetahui peran dan tugas guru bimbingan dan konseling di sekolah saya',
      'Saya tahu bagaimana menghubungi staf kantor bimbingan dan konseling',
      'Saya faham prosedur bagi peserta didik untuk mengakses layanan bimbingan dan konseling sekolah',
      'Guru bimbingan dan konseling bersedia untuk diajak mendiskusikan isu-isu yang relevan dengan peserta didik yang saya ajar',
      'Guru bimbingan dan konseling mengkomunikasikan secara teratur tentang layanan-layanan bimbingan dan konseling kepada guru dan orang tua',
      'Guru bimbingan dan konseling menyumbang informasi secara konstruktif yang mendukung peran saya sebagai guru',
      'Guru bimbingan dan konseling berkolaborasi dengan guru lain dalam hal membimbing dan penempatan',
      'Program bimbingan dan konseling memiliki dampak positif terhadap perilaku dan tampilan peserta didik',
      'Guru bimbingan dan konseling menanggapi kebutuhan peserta didik dan staf sekolah lainnya secara cepat',
      'Guru bimbingan dan konseling melakukan komunikasi yang baik dengan orang tua'
    ]
  },
  siswa_proses: {
    nama: 'Skala Asesmen Layanan Bimbingan dan Konseling Menurut Peserta Didik',
    frekuensi: 'semester',
    skala: ['Sangat Tidak Sesuai', 'Tidak Sesuai', 'Sesuai', 'Sangat Sesuai'],
    pilihanGanda: [
      {
        pertanyaan: 'Seberapa sering kalian bertemu dengan guru bimbingan dan konseling atau konselor di sekolah ini?',
        opsi: ['Setiap hari', '2-6 hari sekali', '7-30 hari sekali', 'Sangat jarang sekali']
      },
      {
        pertanyaan: 'Berdasarkan pengalaman kalian, peranan guru bimbingan dan konseling atau konselor di sekolah adalah untuk:',
        opsi: ['Mencari kesalahan peserta didik', 'Memanggil peserta didik yang bermasalah', 'Menyelesaikan masalah peserta didik', 'Memfasilitasi tercapainya perkembangan peserta didik']
      }
    ],
    item: [
      'Saya merasa senang ke ruang kerja guru BK',
      'Saya yakin guru BK dapat memberikan bantuan',
      'Guru BK di sekolah, biasanya siap setiap saat dapat membantu',
      'Guru BK selalu melayani secara baik',
      'Saya mempelajari keterampilan-keterampilan yang diajarkan guru BK',
      'Saya yakin bahwa Guru BK mengharapkan peserta didiknya berhasil',
      'Saya tertarik untuk mengikuti kegiatan yang diselenggarakan guru BK',
      'Saya tertarik untuk berpartisipasi dalam bimbingan klasikal yang diselenggarakan oleh guru BK'
    ]
  },
  siswa_hasil: {
    nama: 'Angket Evaluasi Hasil Layanan Bimbingan Klasikal',
    frekuensi: 'sesi',
    skala: ['1', '2', '3', '4'],
    item: [
      'Saya memahami dengan baik tujuan yang diharapkan dari materi yang disampaikan',
      'Saya memperoleh banyak pengetahuan dan informasi dari materi yang disampaikan',
      'Saya menyadari pentingnya bersikap sesuai dengan materi yang disampaikan',
      'Saya meyakini diri akan lebih baik, apabila bersikap sesuai dengan materi yang disampaikan',
      'Saya dapat mengembangkan perilaku yang lebih positif setelah mendapatkan materi yang disampaikan',
      'Saya dapat mengubah perilaku sehingga kehidupan saya menjadi lebih teratur dan bermakna'
    ],
    kategoriSkor: [
      { min: 21, maks: 24, label: 'Sangat Baik' },
      { min: 17, maks: 20, label: 'Baik' },
      { min: 13, maks: 16, label: 'Cukup' },
      { min: 0, maks: 12, label: 'Kurang' }
    ]
  }
};

/** Instrumen yang menjadi hak tiap peran untuk diisi (Koordinator & Guru BK melihat rekap). */
const PETA_RESPONDEN = {
  siswa: ['siswa_proses', 'siswa_hasil'], ketua_kelas: ['siswa_proses', 'siswa_hasil'], wakil_ketua_kelas: ['siswa_proses', 'siswa_hasil'],
  ortu: ['ortu'],
  wali_kelas: ['guru_kepsek'], guru_mapel: ['guru_kepsek'], guru_wali: ['guru_kepsek'], wakasek: ['guru_kepsek'], kepsek: ['guru_kepsek']
};
/** Sesi yang dinilai pada siswa_hasil: layanan berbentuk bimbingan berkelompok/klasikal dari Jurnal Harian. */
const JENIS_SESI = ['Layanan Klasikal', 'Bimbingan Klasikal', 'Bimbingan Kelompok', 'Bimbingan Kelas Besar/Lintas Kelas'];

const teks = (v, maks = 1000) => String(v ?? '').trim().slice(0, maks);
const pisah = (v) => String(v || '').split(',').map((x) => x.trim()).filter(Boolean);
const instrumenSaya = (sesi) => PETA_RESPONDEN[perananSiswa(sesi) ? 'siswa' : sesi.role] || [];
const respondenId = (sesi) => (sesi.jalur === 'ortu' ? `ORTU-${sesi.siswa_id}` : perananSiswa(sesi) ? sesi.siswa_id : sesi.user_id);

/** "2026-Q4" — triwulan kalender (instrumen ortu & guru dapat diisi ulang tiap 3 bulan). */
export function periodeTriwulan(iso = hariIni()) {
  const [y, m] = iso.split('-').map(Number);
  return `${y}-Q${Math.ceil(m / 3)}`;
}

/** Skor total, rata-rata dan kategori. Melempar galat bila belum lengkap. */
export function nilaiJawaban(meta, jawaban) {
  const skorItem = meta.item.map((_, i) => parseInt(jawaban?.[`item_${i}`], 10));
  if (skorItem.some((n) => Number.isNaN(n) || n < 1 || n > 4)) throw new GalatPengguna('Lengkapi semua pernyataan dengan skala 1–4 terlebih dahulu.');
  const bersih = {};
  (meta.pilihanGanda || []).forEach((pg, i) => {
    const v = parseInt(jawaban?.[`pg_${i}`], 10);
    if (Number.isNaN(v) || v < 0 || v >= pg.opsi.length) throw new GalatPengguna('Lengkapi semua pertanyaan pilihan ganda terlebih dahulu.');
    bersih[`pg_${i}`] = String(v);
  });
  skorItem.forEach((n, i) => { bersih[`item_${i}`] = String(n); });
  const total = skorItem.reduce((a, b) => a + b, 0);
  const k = meta.kategoriSkor?.find((x) => total >= x.min && total <= x.maks);
  return { jawaban: bersih, total, rata: (total / skorItem.length).toFixed(2), kategori: k ? k.label : '' };
}

async function sesiBimbinganSiswa(siswaId, kelasId) {
  const batas = new Date(Date.now() - 200 * 864e5).toISOString().slice(0, 10);
  const jurnal = await ambilSemua('jurnal_harian', 'jurnal_id,tanggal,user_id,jenis_layanan,topik,kelas_id,siswa_ids,sasaran_tipe,sasaran_ids', (q) => q.in('jenis_layanan', JENIS_SESI));
  const kena = jurnal.filter((j) => {
    const t = tglNormal(j.tanggal) || '';
    if (!t || t < batas || t > hariIni()) return false;
    const ids = pisah(j.sasaran_ids);
    if (j.sasaran_tipe === 'kelas' && ids.includes(kelasId)) return true;
    if (j.sasaran_tipe === 'siswa' && ids.includes(siswaId)) return true;
    return (j.kelas_id && j.kelas_id === kelasId) || pisah(j.siswa_ids).includes(siswaId);
  });
  if (!kena.length) return [];
  const sudah = new Set((await ambilSemua('evaluasi_layanan', 'ref_jadwal_id', (q) => q.eq('responden_tipe', 'siswa_hasil').eq('responden_id', siswaId))).map((e) => e.ref_jadwal_id));
  const guru = Object.fromEntries((await ambilSemua('users', 'user_id,nama', (q) => q.in('user_id', [...new Set(kena.map((j) => j.user_id))]))).map((u) => [u.user_id, u.nama]));
  return kena.map((j) => ({
    jurnal_id: j.jurnal_id, tanggal: tglNormal(j.tanggal), jenis_layanan: j.jenis_layanan, topik: j.topik || '', guru: guru[j.user_id] || '', sudah_dinilai: sudah.has(j.jurnal_id)
  })).sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)));
}

/** GET /api/evaluasi-saya — instrumen yang harus diisi akun ini + statusnya. */
export const saya = api(async ({ sesi }) => {
  const kode = instrumenSaya(sesi);
  if (!kode.length) throw new GalatPengguna('Peran Anda tidak memiliki formulir evaluasi untuk diisi.', 403);
  const cfg = await config();
  const ta = cfg.tahun_ajaran_aktif || '', sem = cfg.semester_aktif || '', tw = periodeTriwulan();
  const milik = await ambilSemua('evaluasi_layanan', 'responden_tipe,tahun_ajaran,semester,periode_triwulan,tanggal_isi', (q) => q.eq('responden_id', respondenId(sesi)));
  const daftar = [];
  for (const k of kode) {
    const meta = EVALUASI_INSTRUMEN[k];
    const item = { kode: k, ...meta, wajib_token: perananSiswa(sesi) };
    if (k === 'siswa_hasil') item.sesi = await sesiBimbinganSiswa(sesi.siswa_id, sesi.kelas_id);
    else {
      const ada = milik.find((e) => e.responden_tipe === k && (meta.frekuensi === 'triwulan' ? e.periode_triwulan === tw : e.tahun_ajaran === ta && e.semester === sem));
      item.sudah = !!ada;
      item.tanggal_isi = ada ? tglNormal(ada.tanggal_isi) : '';
    }
    daftar.push(item);
  }
  return { tahun_ajaran: ta, semester: sem, triwulan: tw, instrumen: daftar };
}, { sesi: true });

/** POST /api/evaluasi-token-cek { kode, instrumen } */
export const tokenCek = api(async ({ sesi, body }) => {
  if (!perananSiswa(sesi)) throw new GalatPengguna('Token hanya diperlukan untuk akun siswa.', 403);
  if (!['siswa_proses', 'siswa_hasil'].includes(body.instrumen)) throw new GalatPengguna('Instrumen tidak dikenal.');
  await cariToken(body.kode, body.instrumen, sesi.siswa_id, 'evaluasi');
  return { ok: true };
}, { sesi: true, metode: 'POST' });

/** POST /api/evaluasi-kirim { instrumen, jawaban, saran, jurnal_id?, kode? } */
export const kirim = api(async ({ sesi, body }) => {
  const k = String(body.instrumen || '');
  if (!instrumenSaya(sesi).includes(k)) throw new GalatPengguna('Anda tidak berwenang mengisi instrumen ini.', 403);
  const meta = EVALUASI_INSTRUMEN[k];
  const token = perananSiswa(sesi) ? await cariToken(body.kode, k, sesi.siswa_id, 'evaluasi') : null;
  const n = nilaiJawaban(meta, body.jawaban);
  const cfg = await config();
  const ta = cfg.tahun_ajaran_aktif || '', sem = cfg.semester_aktif || '', tw = periodeTriwulan();
  const rid = respondenId(sesi);
  const milik = await ambilSemua('evaluasi_layanan', 'responden_tipe,tahun_ajaran,semester,periode_triwulan,ref_jadwal_id', (q) => q.eq('responden_id', rid).eq('responden_tipe', k));
  let ref = '';
  if (k === 'siswa_hasil') {
    ref = teks(body.jurnal_id, 30);
    const daftar = await sesiBimbinganSiswa(sesi.siswa_id, sesi.kelas_id);
    if (!ref || !daftar.some((s) => s.jurnal_id === ref)) throw new GalatPengguna('Pilih sesi bimbingan yang kamu ikuti.');
    if (milik.some((e) => e.ref_jadwal_id === ref)) throw new GalatPengguna('Kamu sudah menilai sesi ini.');
  } else if (meta.frekuensi === 'triwulan') {
    if (milik.some((e) => e.periode_triwulan === tw)) throw new GalatPengguna(`Anda sudah mengisi evaluasi ini untuk triwulan berjalan (${tw}). Boleh diisi lagi mulai triwulan berikutnya.`);
  } else if (milik.some((e) => e.tahun_ajaran === ta && e.semester === sem)) {
    throw new GalatPengguna('Kamu sudah mengisi evaluasi ini semester ini.');
  }
  const id = await idBaru('EVL');
  await tambah('evaluasi_layanan', {
    evaluasi_id: id, periode: `${ta} Semester ${sem}`, tahun_ajaran: ta, semester: sem,
    periode_triwulan: meta.frekuensi === 'triwulan' ? tw : '', responden_tipe: k, responden_id: rid, ref_jadwal_id: ref,
    jawaban_json: JSON.stringify(n.jawaban), skor_rata: n.rata, skor_total: String(n.total), kategori: n.kategori,
    saran: teks(body.saran), tanggal_isi: hariIni()
  });
  if (token) await catatPakai(token, sesi.siswa_id);
  if (sesi.user_id) await catatAktivitas(sesi.user_id, 'Evaluasi', `Mengisi ${meta.nama}`);
  return { evaluasi_id: id, skor_rata: n.rata, kategori: n.kategori, pesan: 'Terima kasih, evaluasi Anda tersimpan.' };
}, { sesi: true, metode: 'POST' });

/** Rekap satu kumpulan data evaluasi per instrumen (murni — agar mudah diuji). */
export function rekapEvaluasi(data) {
  return Object.entries(EVALUASI_INSTRUMEN).map(([kode, meta]) => {
    const d = data.filter((e) => e.responden_tipe === kode);
    const jw = d.map((e) => { try { return JSON.parse(e.jawaban_json || '{}'); } catch { return {}; } });
    const rata = (arr) => (arr.length ? (arr.reduce((a, b) => a + b, 0) / arr.length) : null);
    const perItem = meta.item.map((t, i) => {
      const r = rata(jw.map((j) => parseFloat(j[`item_${i}`])).filter((x) => !Number.isNaN(x)));
      return { teks: t, rata: r === null ? null : r.toFixed(2) };
    });
    const pg = (meta.pilihanGanda || []).map((p, i) => ({
      pertanyaan: p.pertanyaan,
      opsi: p.opsi.map((o, j) => ({ teks: o, jumlah: jw.filter((x) => String(x[`pg_${i}`]) === String(j)).length }))
    }));
    let kategori = null;
    if (meta.kategoriSkor) {
      kategori = Object.fromEntries(meta.kategoriSkor.map((x) => [x.label, 0]));
      d.forEach((e) => { if (e.kategori) kategori[e.kategori] = (kategori[e.kategori] || 0) + 1; });
    }
    const r = rata(d.map((e) => parseFloat(e.skor_rata)).filter((x) => !Number.isNaN(x)));
    return {
      kode, nama: meta.nama, skala: meta.skala, jumlah_responden: d.length, skor_rata: r === null ? '0.00' : r.toFixed(2),
      kategori_umum: r === null ? '' : r >= 3.25 ? 'Sangat Baik' : r >= 2.5 ? 'Baik' : r >= 1.75 ? 'Cukup' : 'Kurang',
      rata_per_item: perItem, pilihan_ganda: pg, distribusi_kategori: kategori,
      saran: d.filter((e) => String(e.saran || '').trim()).map((e) => ({ teks: e.saran, tanggal: tglNormal(e.tanggal_isi) || '' }))
    };
  });
}

/** GET /api/evaluasi-rekap?tahun_ajaran=&semester= — Koordinator & Guru BK. */
export const rekap = api(async ({ sesi, query }) => {
  const cfg = await config();
  const ta = teks(query.tahun_ajaran, 20) || cfg.tahun_ajaran_aktif || '';
  const sem = teks(query.semester, 10) || cfg.semester_aktif || '';
  const data = await ambilSemua('evaluasi_layanan', 'responden_tipe,jawaban_json,skor_rata,kategori,saran,tanggal_isi', (q) => q.eq('tahun_ajaran', ta).eq('semester', sem));
  const periode = [...new Set((await ambilSemua('evaluasi_layanan', 'tahun_ajaran,semester')).map((e) => `${e.tahun_ajaran}|${e.semester}`))];
  if (!periode.includes(`${ta}|${sem}`)) periode.unshift(`${ta}|${sem}`);
  const kc = await kopCetak(sesi);
  return { ...kc, tahun_ajaran: ta, semester: sem, periode: periode.map((p) => { const [a, b] = p.split('|'); return { tahun_ajaran: a, semester: b }; }), instrumen: rekapEvaluasi(data) };
}, { sesi: true, peran: ['koordinator', 'guru_bk'] });

