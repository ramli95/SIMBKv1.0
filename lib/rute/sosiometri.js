/**
 * Sosiometri (A-07) & Sosiometri Bullying (A-08) — padanan bagian bawah Asesmen.gs.
 *
 * A-07: tiap siswa memilih maks. 3 teman sekelas yang paling disukai dan 1 yang
 *       kurang disukai (opsional). Siswa mengisi sendiri dengan token (aturan #23);
 *       Koordinator/Guru BK/Wali Kelas boleh mencatat hasil pengisian kertas.
 *       Sosiogram dihitung di server; klien hanya menggambar.
 * A-08: catatan dugaan perundungan (pelaku–korban) — rahasia BK, hanya
 *       Koordinator dan Guru BK pembina kelas.
 */
import { api, GalatPengguna } from '../http.js';
import { ambilSemua, ambilSatu, idBaru, tambah, hapus, config } from '../db.js';
import { hariIni, tglNormal, stempelDb } from '../waktu.js';
import { catatAktivitas } from '../aktivitas.js';
import { cakupanKelasId, dalamCakupan, perananSiswa } from '../cakupan.js';
import { cariToken, catatPakai } from '../token.js';
import { kopCetak } from '../kop.js';

const PENGELOLA = ['koordinator', 'guru_bk', 'wali_kelas'];
const BK = ['koordinator', 'guru_bk'];
const teks = (v, maks = 300) => String(v ?? '').trim().slice(0, maks);
const pisah = (v) => (Array.isArray(v) ? v : String(v || '').split(',')).map((x) => String(x).trim()).filter(Boolean);
const urutNama = (a, b) => String(a.nama).localeCompare(String(b.nama), 'id');

export const BENTUK_BULLYING = ['Fisik', 'Verbal', 'Sosial/Relasional', 'Siber', 'Lainnya'];
export const FREKUENSI_BULLYING = ['Sekali', 'Kadang-kadang', 'Sering', 'Hampir setiap hari'];

async function periode() {
  const cfg = await config();
  return { ta: cfg.tahun_ajaran_aktif || '', sem: cfg.semester_aktif || '' };
}
async function kelasDalamCakupan(sesi, kelasId) {
  const kid = teks(kelasId, 30);
  if (!kid) throw new GalatPengguna('Pilih kelas terlebih dahulu.');
  if (!dalamCakupan(await cakupanKelasId(sesi), kid)) throw new GalatPengguna('Kelas ini di luar cakupan Anda.', 403);
  const k = await ambilSatu('kelas', 'kelas_id', kid, 'kelas_id,nama_kelas,wali_kelas_user_id');
  if (!k) throw new GalatPengguna('Kelas tidak ditemukan.', 404);
  return k;
}
const siswaAktifKelas = (kid) => ambilSemua('siswa', 'siswa_id,nisn,nama,jk,kelas_id', (q) => q.eq('kelas_id', kid).eq('status', 'aktif'));
async function dataKelas(kid) {
  const { ta, sem } = await periode();
  return ambilSemua('sosiometri', '*', (q) => q.eq('kelas_id', kid).eq('tahun_ajaran', ta).eq('semester', sem));
}

/* ══════════ A-07 · Sosiometri ══════════ */

/** GET /api/sosio-status?kelas_id= — siapa sudah/belum mengisi; pilihan & alasan hanya untuk BK. */
export const status = api(async ({ sesi, query }) => {
  const k = await kelasDalamCakupan(sesi, query.kelas_id);
  const [siswa, data] = await Promise.all([siswaAktifKelas(k.kelas_id), dataKelas(k.kelas_id)]);
  const nama = Object.fromEntries(siswa.map((s) => [s.siswa_id, s.nama]));
  const per = Object.fromEntries(data.map((r) => [r.siswa_id, r]));
  const bk = BK.includes(sesi.role);
  return {
    kelas: { kelas_id: k.kelas_id, nama_kelas: k.nama_kelas },
    siswa: siswa.sort(urutNama).map((s) => {
      const r = per[s.siswa_id];
      return {
        siswa_id: s.siswa_id, nisn: s.nisn || '', nama: s.nama, jk: s.jk || '', sudah_isi: !!r, sosio_id: r?.sosio_id || '',
        ...(r && bk ? {
          pilihan: [r.pilihan_1, r.pilihan_2, r.pilihan_3].filter(Boolean).map((id) => nama[id] || '(siswa lain)'),
          tolakan: r.tolakan_1 ? nama[r.tolakan_1] || '(siswa lain)' : '', alasan: r.alasan || ''
        } : {})
      };
    }),
    bisa_lihat_jawaban: bk
  };
}, { sesi: true, peran: PENGELOLA });

/** GET /api/sosio-teman — untuk siswa: nama teman sekelas saja + status pengisian sendiri. */
export const teman = api(async ({ sesi }) => {
  if (!perananSiswa(sesi)) throw new GalatPengguna('Hanya untuk akun siswa.', 403);
  const { ta, sem } = await periode();
  const [siswa, sudah] = await Promise.all([
    sesi.kelas_id ? siswaAktifKelas(sesi.kelas_id) : [],
    ambilSemua('sosiometri', 'sosio_id', (q) => q.eq('siswa_id', sesi.siswa_id).eq('tahun_ajaran', ta).eq('semester', sem))
  ]);
  return { sudah_isi: sudah.length > 0, teman: siswa.filter((s) => s.siswa_id !== sesi.siswa_id).sort(urutNama).map((s) => ({ siswa_id: s.siswa_id, nama: s.nama })) };
}, { sesi: true });

/** POST /api/sosio-token-cek { kode } */
export const tokenCek = api(async ({ sesi, body }) => {
  if (!perananSiswa(sesi)) throw new GalatPengguna('Hanya untuk akun siswa.', 403);
  await cariToken(body.kode, 'A-07', sesi.siswa_id);
  const { ta, sem } = await periode();
  if ((await ambilSemua('sosiometri', 'sosio_id', (q) => q.eq('siswa_id', sesi.siswa_id).eq('tahun_ajaran', ta).eq('semester', sem))).length) {
    throw new GalatPengguna('Kamu sudah mengisi sosiometri semester ini.');
  }
  return { ok: true };
}, { sesi: true, metode: 'POST' });

/**
 * POST /api/sosio-simpan { kode?, siswa_id?, pilihan: [id,id,id], tolakan, alasan }
 * Siswa: wajib token, siswa_id = dirinya. Staf: siswa_id dalam cakupan (pencatatan hasil kertas).
 */
export const simpan = api(async ({ sesi, body }) => {
  const dariSiswa = perananSiswa(sesi);
  if (!dariSiswa && !PENGELOLA.includes(sesi.role)) throw new GalatPengguna('Anda tidak berwenang mencatat sosiometri.', 403);
  const s = await ambilSatu('siswa', 'siswa_id', dariSiswa ? sesi.siswa_id : teks(body.siswa_id, 30), 'siswa_id,nama,kelas_id,status');
  if (!s) throw new GalatPengguna('Siswa tidak ditemukan.', 404);
  let token = null;
  if (dariSiswa) token = await cariToken(body.kode, 'A-07', s.siswa_id);
  else if (!dalamCakupan(await cakupanKelasId(sesi), s.kelas_id)) throw new GalatPengguna('Siswa ini di luar cakupan Anda.', 403);

  const pilihan = pisah(body.pilihan).slice(0, 3);
  const tolakan = teks(body.tolakan, 30);
  if (!pilihan.length) throw new GalatPengguna('Pilih minimal satu teman.');
  if (new Set(pilihan).size !== pilihan.length) throw new GalatPengguna('Pilihan 1, 2, dan 3 tidak boleh teman yang sama.');
  if (tolakan && pilihan.includes(tolakan)) throw new GalatPengguna('Teman yang kurang disukai tidak boleh sama dengan teman yang dipilih.');
  const semua = [...pilihan, ...(tolakan ? [tolakan] : [])];
  if (semua.includes(s.siswa_id)) throw new GalatPengguna('Tidak boleh memilih diri sendiri.');
  const sekelas = new Set((await siswaAktifKelas(s.kelas_id)).map((x) => x.siswa_id));
  if (semua.some((id) => !sekelas.has(id))) throw new GalatPengguna('Pilihan harus teman satu kelas.');

  const { ta, sem } = await periode();
  if ((await ambilSemua('sosiometri', 'sosio_id', (q) => q.eq('siswa_id', s.siswa_id).eq('tahun_ajaran', ta).eq('semester', sem))).length) {
    throw new GalatPengguna(dariSiswa ? 'Kamu sudah mengisi sosiometri semester ini.' : `${s.nama} sudah memiliki data sosiometri semester ini. Hapus dulu bila ingin mencatat ulang.`);
  }
  const id = await idBaru('SSM');
  await tambah('sosiometri', {
    sosio_id: id, kelas_id: s.kelas_id, siswa_id: s.siswa_id, tahun_ajaran: ta, semester: sem, tanggal_isi: hariIni(),
    pilihan_1: pilihan[0] || '', pilihan_2: pilihan[1] || '', pilihan_3: pilihan[2] || '', tolakan_1: tolakan,
    alasan: teks(body.alasan, 500), created_at: stempelDb()
  });
  if (token) await catatPakai(token, s.siswa_id);
  else await catatAktivitas(sesi.user_id, 'Asesmen', `Mencatat sosiometri: ${s.nama}`);
  return { sosio_id: id, pesan: dariSiswa ? 'Terima kasih, jawabanmu tersimpan dan dirahasiakan.' : `Sosiometri ${s.nama} tersimpan.` };
}, { sesi: true, metode: 'POST' });

/** POST /api/sosio-hapus { id } */
export const hapusData = api(async ({ sesi, body }) => {
  const r = await ambilSatu('sosiometri', 'sosio_id', teks(body.id, 30), 'sosio_id,kelas_id,siswa_id');
  if (!r) throw new GalatPengguna('Data sosiometri tidak ditemukan.', 404);
  if (!dalamCakupan(await cakupanKelasId(sesi), r.kelas_id)) throw new GalatPengguna('Anda tidak berwenang menghapus data ini.', 403);
  await hapus('sosiometri', 'sosio_id', r.sosio_id);
  const s = await ambilSatu('siswa', 'siswa_id', r.siswa_id, 'nama');
  await catatAktivitas(sesi.user_id, 'Asesmen', `Menghapus sosiometri: ${s?.nama || r.siswa_id}`);
  return { pesan: 'Data sosiometri dihapus. Siswa dapat mengisi ulang.' };
}, { sesi: true, peran: PENGELOLA, metode: 'POST' });

/**
 * Analisis sosiogram satu kelas (murni, tanpa basis data — agar mudah diuji).
 * Status siswa mengikuti klasifikasi sosiometri yang lazim:
 *   Populer (bintang)  : dipilih ≥ 2 dan ≥ rata-rata + simpangan baku
 *   Kontroversial      : dipilih ≥ 2 dan ditolak ≥ 2
 *   Ditolak            : ditolak ≥ 2 dan lebih banyak ditolak daripada dipilih
 *   Terisolasi         : tidak dipilih siapa pun
 *   Rata-rata          : selain itu
 */
export function analisisSosiogram(siswa, data) {
  const ids = new Set(siswa.map((s) => s.siswa_id));
  const dipilih = {}, ditolak = {}, mengisi = new Set();
  siswa.forEach((s) => { dipilih[s.siswa_id] = 0; ditolak[s.siswa_id] = 0; });
  const edges = [];
  data.forEach((r) => {
    if (!ids.has(r.siswa_id)) return;
    mengisi.add(r.siswa_id);
    [r.pilihan_1, r.pilihan_2, r.pilihan_3].forEach((ke, i) => {
      if (ke && ids.has(ke)) { dipilih[ke]++; edges.push({ dari: r.siswa_id, ke, jenis: 'pilih', urutan: i + 1 }); }
    });
    if (r.tolakan_1 && ids.has(r.tolakan_1)) { ditolak[r.tolakan_1]++; edges.push({ dari: r.siswa_id, ke: r.tolakan_1, jenis: 'tolak' }); }
  });
  const setPilih = new Set(edges.filter((e) => e.jenis === 'pilih').map((e) => `${e.dari}>${e.ke}`));
  edges.forEach((e) => { if (e.jenis === 'pilih') e.mutual = setPilih.has(`${e.ke}>${e.dari}`); });

  const n = siswa.length;
  const nilai = siswa.map((s) => dipilih[s.siswa_id]);
  const rata = n ? nilai.reduce((a, b) => a + b, 0) / n : 0;
  const sd = n ? Math.sqrt(nilai.reduce((a, b) => a + (b - rata) ** 2, 0) / n) : 0;
  const mutualPer = {};
  edges.filter((e) => e.mutual).forEach((e) => { mutualPer[e.dari] = (mutualPer[e.dari] || 0) + 1; });

  const status = (id) => {
    const p = dipilih[id], t = ditolak[id];
    if (p >= 2 && t >= 2) return 'Kontroversial';
    if (p >= 2 && p >= rata + sd) return 'Populer';
    if (t >= 2 && t > p) return 'Ditolak';
    if (p === 0) return 'Terisolasi';
    return 'Rata-rata';
  };
  const nodes = siswa.slice().sort(urutNama).map((s) => ({
    siswa_id: s.siswa_id, nisn: s.nisn || '', nama: s.nama, jk: s.jk || '', mengisi: mengisi.has(s.siswa_id),
    dipilih: dipilih[s.siswa_id], ditolak: ditolak[s.siswa_id], mutual: mutualPer[s.siswa_id] || 0,
    indeks: n > 1 ? Math.round((dipilih[s.siswa_id] / (n - 1)) * 100) / 100 : 0, status: status(s.siswa_id)
  }));

  // Kelompok akrab = klik maksimal (≥ 3 anggota) pada graf pilihan timbal-balik:
  // setiap anggota saling memilih dengan semua anggota lain (Bron–Kerbosch).
  const tetangga = {};
  edges.filter((e) => e.mutual).forEach((e) => { (tetangga[e.dari] ||= new Set()).add(e.ke); });
  const nama = Object.fromEntries(siswa.map((s) => [s.siswa_id, s.nama]));
  const klik = [];
  const bk = (R, P, Xs) => {
    if (!P.length && !Xs.length) { if (R.length >= 3) klik.push(R); return; }
    [...P].forEach((v) => {
      const N = tetangga[v] || new Set();
      bk([...R, v], P.filter((x) => N.has(x)), Xs.filter((x) => N.has(x)));
      P = P.filter((x) => x !== v); Xs = [...Xs, v];
    });
  };
  bk([], Object.keys(tetangga), []);
  const kelompok = klik.map((k) => k.map((id) => nama[id]).sort((a, b) => a.localeCompare(b, 'id')))
    .sort((a, b) => b.length - a.length || a[0].localeCompare(b[0], 'id')).slice(0, 12);
  const pasangan = [];
  edges.filter((e) => e.mutual && e.dari < e.ke).forEach((e) => pasangan.push([nama[e.dari], nama[e.ke]]));

  const hitung = (st) => nodes.filter((x) => x.status === st).length;
  return {
    jumlah_siswa: n, jumlah_responden: mengisi.size, rata_dipilih: Math.round(rata * 100) / 100,
    ringkasan: { Populer: hitung('Populer'), Kontroversial: hitung('Kontroversial'), 'Rata-rata': hitung('Rata-rata'), Ditolak: hitung('Ditolak'), Terisolasi: hitung('Terisolasi') },
    nodes, edges, pasangan_mutual: pasangan, kelompok
  };
}

/** GET /api/sosiogram?kelas_id= */
export const sosiogram = api(async ({ sesi, query }) => {
  const k = await kelasDalamCakupan(sesi, query.kelas_id);
  const [siswa, data] = await Promise.all([siswaAktifKelas(k.kelas_id), dataKelas(k.kelas_id)]);
  if (!data.length) throw new GalatPengguna('Belum ada data sosiometri untuk kelas ini pada semester berjalan.');
  const wali = k.wali_kelas_user_id ? await ambilSatu('users', 'user_id', k.wali_kelas_user_id, 'nama') : null;
  return { kelas: { kelas_id: k.kelas_id, nama_kelas: k.nama_kelas, wali_kelas: wali?.nama || '' }, ...analisisSosiogram(siswa, data), ...(await kopCetak(sesi)) };
}, { sesi: true, peran: PENGELOLA });

/* ══════════ A-08 · Sosiometri Bullying ══════════ */

/** GET /api/bullying-daftar?kelas_id= */
export const bullyingDaftar = api(async ({ sesi, query }) => {
  const cakupan = await cakupanKelasId(sesi);
  const kid = teks(query.kelas_id, 30);
  if (kid && !dalamCakupan(cakupan, kid)) throw new GalatPengguna('Kelas ini di luar cakupan Anda.', 403);
  let data = await ambilSemua('sosiometri_bullying', '*', (q) => (kid ? q.eq('kelas_id', kid) : q));
  data = data.filter((r) => dalamCakupan(cakupan, r.kelas_id));
  const idSiswa = [...new Set(data.flatMap((r) => [...pisah(r.pelaku_ids), ...pisah(r.korban_ids)]))];
  const siswa = idSiswa.length ? await ambilSemua('siswa', 'siswa_id,nisn,nama,jk', (q) => q.in('siswa_id', idSiswa)) : [];
  const ps = Object.fromEntries(siswa.map((s) => [s.siswa_id, s]));
  const kelas = Object.fromEntries((await ambilSemua('kelas', 'kelas_id,nama_kelas')).map((x) => [x.kelas_id, x.nama_kelas]));
  const orang = (ids) => pisah(ids).map((id) => ({ siswa_id: id, nama: ps[id]?.nama || id, nisn: ps[id]?.nisn || '', jk: ps[id]?.jk || '' }));
  const baris = data.map((r) => ({
    sosiob_id: r.sosiob_id, kelas_id: r.kelas_id, nama_kelas: kelas[r.kelas_id] || '', tanggal_isi: tglNormal(r.tanggal_isi) || '',
    pelaku: orang(r.pelaku_ids), korban: orang(r.korban_ids), bentuk: r.bentuk || '', lokasi: r.lokasi || '', frekuensi: r.frekuensi || '',
    tahun_ajaran: r.tahun_ajaran, semester: r.semester
  })).sort((a, b) => String(b.tanggal_isi).localeCompare(String(a.tanggal_isi)) || String(b.sosiob_id).localeCompare(String(a.sosiob_id)));
  // Rekap per siswa: berapa kali disebut sebagai pelaku/korban.
  const rekap = {};
  baris.forEach((r) => {
    r.pelaku.forEach((p) => { (rekap[p.siswa_id] ||= { ...p, pelaku: 0, korban: 0 }).pelaku++; });
    r.korban.forEach((p) => { (rekap[p.siswa_id] ||= { ...p, pelaku: 0, korban: 0 }).korban++; });
  });
  return {
    data: baris, bentuk: BENTUK_BULLYING, frekuensi: FREKUENSI_BULLYING,
    rekap: Object.values(rekap).sort((a, b) => (b.pelaku + b.korban) - (a.pelaku + a.korban) || urutNama(a, b)),
    ...(await kopCetak(sesi))
  };
}, { sesi: true, peran: BK });

/** POST /api/bullying-simpan { kelas_id, tanggal_isi, pelaku_ids, korban_ids, bentuk, lokasi, frekuensi } */
export const bullyingSimpan = api(async ({ sesi, body }) => {
  const k = await kelasDalamCakupan(sesi, body.kelas_id);
  const pelaku = [...new Set(pisah(body.pelaku_ids))].slice(0, 20), korban = [...new Set(pisah(body.korban_ids))].slice(0, 20);
  if (!pelaku.length && !korban.length) throw new GalatPengguna('Isi minimal satu pelaku atau korban.');
  if (pelaku.some((id) => korban.includes(id))) throw new GalatPengguna('Siswa yang sama tidak boleh menjadi pelaku sekaligus korban pada satu catatan.');
  const sekelas = new Set((await siswaAktifKelas(k.kelas_id)).map((s) => s.siswa_id));
  if ([...pelaku, ...korban].some((id) => !sekelas.has(id))) throw new GalatPengguna('Pelaku dan korban harus siswa aktif di kelas yang dipilih.');
  const bentuk = teks(body.bentuk, 100);
  if (!bentuk) throw new GalatPengguna('Bentuk perundungan wajib dipilih.');
  const tanggal = tglNormal(body.tanggal_isi) || hariIni();
  if (tanggal > hariIni()) throw new GalatPengguna('Tanggal tidak boleh melewati hari ini.');
  const { ta, sem } = await periode();
  const id = await idBaru('SSB');
  await tambah('sosiometri_bullying', {
    sosiob_id: id, kelas_id: k.kelas_id, siswa_id: pelaku[0] || korban[0], tahun_ajaran: ta, semester: sem, tanggal_isi: tanggal,
    pelaku_ids: pelaku.join(','), korban_ids: korban.join(','), bentuk, lokasi: teks(body.lokasi, 150), frekuensi: teks(body.frekuensi, 50), created_at: stempelDb()
  });
  await catatAktivitas(sesi.user_id, 'Asesmen', `Mencatat sosiometri bullying kelas ${k.nama_kelas}`);
  return { sosiob_id: id, pesan: 'Catatan tersimpan.' };
}, { sesi: true, peran: BK, metode: 'POST' });

/** POST /api/bullying-hapus { id } */
export const bullyingHapus = api(async ({ sesi, body }) => {
  const r = await ambilSatu('sosiometri_bullying', 'sosiob_id', teks(body.id, 30), 'sosiob_id,kelas_id');
  if (!r) throw new GalatPengguna('Catatan tidak ditemukan.', 404);
  if (!dalamCakupan(await cakupanKelasId(sesi), r.kelas_id)) throw new GalatPengguna('Anda tidak berwenang menghapus catatan ini.', 403);
  await hapus('sosiometri_bullying', 'sosiob_id', r.sosiob_id);
  await catatAktivitas(sesi.user_id, 'Asesmen', 'Menghapus catatan sosiometri bullying');
  return { pesan: 'Catatan dihapus.' };
}, { sesi: true, peran: BK, metode: 'POST' });
