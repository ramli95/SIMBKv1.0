/**
 * Asesmen individual A-01 s.d. A-06 (padanan Asesmen.gs + token akses):
 *   - Guru BK/Koordinator membuat token 5 karakter untuk siswa/kelas (aturan #23)
 *   - Siswa mengisi instrumen HANYA dengan token yang berlaku untuk dirinya
 *   - Skor dihitung di server (mesin sama dengan versi Apps Script)
 *   - Hasil: daftar & kelengkapan (staf sesuai cakupan), Potensi Saya (siswa/ortu)
 */
import { randomInt } from 'node:crypto';
import { api, GalatPengguna } from '../http.js';
import { ambilSemua, ambilSatu, idBaru, tambah, hapus, config } from '../db.js';
import { hariIni, tglNormal, stempelDb } from '../waktu.js';
import { catatAktivitas } from '../aktivitas.js';
import { cakupanKelasId, dalamCakupan, siswaBinaanGuruWali, perananSiswa } from '../cakupan.js';
import { DAFTAR_INSTRUMEN, SKALA_LIKERT, BANK_SOAL } from '../instrumen.js';
import { hitungSkor, rapikanJawaban, idButir, metaInstrumen, barisTabelLebar } from '../skor-asesmen.js';
import { DESKRIPSI } from '../deskripsi.js';

const INDIVIDUAL = DAFTAR_INSTRUMEN.filter((x) => x.tipe !== 'matriks');
const teks = (v, maks = 200) => String(v ?? '').trim().slice(0, maks);
const BK = ['koordinator', 'guru_bk'];
const parse = (s) => { try { return JSON.parse(s || '{}'); } catch { return {}; } };

/** Ringkasan hasil + narasi deskriptif per dimensi dominan (aturan #26). */
function ringkasHasil(h) {
  const meta = metaInstrumen(h.instrumen) || {};
  const skor = parse(h.skor_json);
  let urut;
  if (meta.tipe === 'dikotomi') urut = [Object.values(skor).map((p) => p.menang).join('')];
  else urut = Object.keys(skor).sort((a, b) => ((skor[b].persen ?? skor[b].rataRata) - (skor[a].persen ?? skor[a].rataRata)));
  const kamus = DESKRIPSI[h.instrumen] || {};
  const teratas = meta.tipe === 'dikotomi' ? urut : urut.filter((d, i) => i === 0 || (skor[d].persen ?? skor[d].rataRata) === (skor[urut[0]].persen ?? skor[urut[0]].rataRata));
  return {
    hasil_id: h.hasil_id, instrumen: h.instrumen, nama_instrumen: meta.nama || h.instrumen, tipe: meta.tipe, arah: meta.arah || '',
    tanggal_isi: tglNormal(h.tanggal_isi) || '', tahun_ajaran: h.tahun_ajaran, semester: h.semester,
    skor, interpretasi: h.interpretasi, rekomendasi: h.rekomendasi, dominan: teratas,
    deskripsi: teratas.filter((d) => kamus[d]).map((d) => ({ kunci: d, ...kamus[d] }))
  };
}

async function siswaDalamCakupan(sesi, siswaId) {
  const s = await ambilSatu('siswa', 'siswa_id', siswaId, 'siswa_id,nama,kelas_id');
  if (!s) return null;
  if (sesi.role === 'koordinator') return s;
  if (sesi.role === 'guru_wali') return (await siswaBinaanGuruWali(sesi.user_id)).includes(s.siswa_id) ? s : null;
  return dalamCakupan(await cakupanKelasId(sesi), s.kelas_id) ? s : null;
}

/* ══════════ Untuk siswa / orang tua ══════════ */

/** GET /api/asesmen-opsi — daftar instrumen + bank soal (untuk formulir). */
export const opsi = api(async () => ({ instrumen: INDIVIDUAL, skalaLikert: SKALA_LIKERT, bankSoal: BANK_SOAL }), { sesi: true });

/** GET /api/asesmen-saya — status pengisian semester ini + hasil terbaru per instrumen (siswa & orang tua). */
export const saya = api(async ({ sesi }) => {
  if (!sesi.siswa_id) throw new GalatPengguna('Hanya untuk akun siswa dan orang tua.', 403);
  const cfg = await config();
  const hasil = await ambilSemua('asesmen_hasil', '*', (q) => q.eq('siswa_id', sesi.siswa_id));
  const terbaru = {};
  hasil.sort((a, b) => String(a.hasil_id).localeCompare(String(b.hasil_id))).forEach((h) => { terbaru[h.instrumen] = h; });
  return {
    tahun_ajaran: cfg.tahun_ajaran_aktif || '', semester: cfg.semester_aktif || '',
    instrumen: INDIVIDUAL.map((m) => {
      const h = terbaru[m.kode];
      const semIni = hasil.some((x) => x.instrumen === m.kode && x.tahun_ajaran === cfg.tahun_ajaran_aktif && x.semester === cfg.semester_aktif);
      return { ...m, jumlah_butir: idButir(m.kode).length, sudah_semester_ini: semIni, hasil: h ? ringkasHasil(h) : null };
    })
  };
}, { sesi: true });

async function cariToken(kode, instrumen, siswaId) {
  const k = teks(kode, 5).toUpperCase();
  if (!/^[A-Z0-9]{5}$/.test(k)) throw new GalatPengguna('Token terdiri dari 5 huruf/angka.');
  const t = (await ambilSemua('token_akses', '*', (q) => q.eq('kode_token', k))).find((x) => (x.jenis || 'asesmen') === 'asesmen');
  if (!t) throw new GalatPengguna('Token tidak dikenal. Periksa kembali atau minta ke Guru BK.');
  if (t.instrumen && t.instrumen !== instrumen) throw new GalatPengguna(`Token ini untuk instrumen ${metaInstrumen(t.instrumen)?.nama || t.instrumen}, bukan instrumen yang dipilih.`);
  const daftar = String(t.siswa_ids || '').split(',').map((x) => x.trim()).filter(Boolean);
  if (daftar.length && !daftar.includes(siswaId)) throw new GalatPengguna('Token ini tidak berlaku untuk akunmu.');
  const batas = tglNormal(t.berlaku_sampai);
  if (batas && batas < hariIni()) throw new GalatPengguna('Masa berlaku token sudah habis. Minta token baru ke Guru BK.');
  return t;
}

async function sudahIsi(siswaId, instrumen) {
  const cfg = await config();
  return (await ambilSemua('asesmen_hasil', 'hasil_id', (q) => q.eq('siswa_id', siswaId).eq('instrumen', instrumen).eq('tahun_ajaran', cfg.tahun_ajaran_aktif || '').eq('semester', cfg.semester_aktif || ''))).length > 0;
}

/** POST /api/asesmen-token-cek { kode, instrumen } */
export const tokenCek = api(async ({ sesi, body }) => {
  if (!perananSiswa(sesi)) throw new GalatPengguna('Pengisian asesmen hanya untuk akun siswa.', 403);
  const m = metaInstrumen(body.instrumen);
  if (!m || m.tipe === 'matriks') throw new GalatPengguna('Instrumen tidak dikenal.');
  await cariToken(body.kode, m.kode, sesi.siswa_id);
  if (await sudahIsi(sesi.siswa_id, m.kode)) throw new GalatPengguna('Kamu sudah mengisi instrumen ini semester ini. Hubungi Guru BK bila perlu mengubahnya.');
  return { ok: true, pesan: 'Token benar. Silakan isi asesmen.' };
}, { sesi: true, metode: 'POST' });

/** POST /api/asesmen-kirim { kode, instrumen, jawaban } — semua butir wajib dijawab. */
export const kirim = api(async ({ sesi, body }) => {
  if (!perananSiswa(sesi)) throw new GalatPengguna('Pengisian asesmen hanya untuk akun siswa.', 403);
  const m = metaInstrumen(body.instrumen);
  if (!m || m.tipe === 'matriks') throw new GalatPengguna('Instrumen tidak dikenal.');
  const token = await cariToken(body.kode, m.kode, sesi.siswa_id);
  if (await sudahIsi(sesi.siswa_id, m.kode)) throw new GalatPengguna('Kamu sudah mengisi instrumen ini semester ini.');
  const jawaban = rapikanJawaban(m.kode, body.jawaban || {});
  if (m.tipe !== 'checklist') {
    const kurang = idButir(m.kode).filter((id) => jawaban[id] === undefined).length;
    if (kurang) throw new GalatPengguna(`Masih ada ${kurang} pertanyaan yang belum dijawab.`);
  }
  const h = hitungSkor(m.kode, jawaban);
  const cfg = await config();
  const id = await idBaru('HSL');
  const dasar = { hasil_id: id, siswa_id: sesi.siswa_id, tahun_ajaran: cfg.tahun_ajaran_aktif || '', semester: cfg.semester_aktif || '', tanggal_isi: hariIni() };
  await tambah('asesmen_hasil', {
    ...dasar, instrumen: m.kode, jawaban_json: JSON.stringify(jawaban), skor_json: JSON.stringify(h.skor),
    interpretasi: h.interpretasi, rekomendasi: h.rekomendasi, status: 'final', created_at: stempelDb()
  });
  const lebar = barisTabelLebar(m.kode, dasar, jawaban, h.skor);
  if (lebar) { try { await tambah(lebar.tabel, lebar.baris); } catch (e) { console.error('tabel lebar', e.message); } }
  try { await tambah('token_pemakaian', { pemakaian_id: await idBaru('TPK'), token_id: token.token_id, siswa_id: sesi.siswa_id, digunakan_pada: stempelDb() }); } catch (e) { console.error('pemakaian token', e.message); }
  const baris = await ambilSatu('asesmen_hasil', 'hasil_id', id);
  return { hasil: ringkasHasil(baris), pesan: 'Jawaban terkirim. Terima kasih!' };
}, { sesi: true, metode: 'POST' });

/* ══════════ Untuk staf ══════════ */

/** GET /api/asesmen-daftar?instrumen=&kelas_id=&cari= */
export const daftar = api(async ({ sesi, query }) => {
  if (perananSiswa(sesi) || sesi.jalur === 'ortu' || ['wakasek', 'kepsek'].includes(sesi.role)) throw new GalatPengguna('Tidak tersedia untuk peran ini.', 403);
  const cakupan = await cakupanKelasId(sesi);
  const binaan = sesi.role === 'guru_wali' ? new Set(await siswaBinaanGuruWali(sesi.user_id)) : null;
  const siswa = (await ambilSemua('siswa', 'siswa_id,nisn,nama,jk,kelas_id', (q) => {
    let x = q.eq('status', 'aktif');
    if (cakupan) x = x.in('kelas_id', cakupan.length ? cakupan : ['-']);
    if (query.kelas_id) x = x.eq('kelas_id', query.kelas_id);
    return x;
  })).filter((s) => !binaan || binaan.has(s.siswa_id));
  const cari = teks(query.cari, 60).toLowerCase();
  const peta = Object.fromEntries(siswa.filter((s) => !cari || s.nama.toLowerCase().includes(cari)).map((s) => [s.siswa_id, s]));
  const ids = Object.keys(peta);
  let hasil = [];
  for (let i = 0; i < ids.length; i += 150) {
    hasil.push(...await ambilSemua('asesmen_hasil', 'hasil_id,siswa_id,instrumen,tanggal_isi,interpretasi,tahun_ajaran,semester', (q) => {
      let x = q.in('siswa_id', ids.slice(i, i + 150));
      if (query.instrumen) x = x.eq('instrumen', query.instrumen);
      return x;
    }));
  }
  const kelas = Object.fromEntries((await ambilSemua('kelas', 'kelas_id,nama_kelas')).map((k) => [k.kelas_id, k.nama_kelas]));
  return {
    hasil: hasil.map((h) => ({ ...h, tanggal_isi: tglNormal(h.tanggal_isi) || '', nama_siswa: peta[h.siswa_id].nama, nisn: peta[h.siswa_id].nisn, nama_kelas: kelas[peta[h.siswa_id].kelas_id] || '', nama_instrumen: metaInstrumen(h.instrumen)?.nama || h.instrumen }))
      .sort((a, b) => String(b.tanggal_isi).localeCompare(String(a.tanggal_isi)) || String(a.nama_siswa).localeCompare(String(b.nama_siswa), 'id')),
    bisa_kelola: BK.includes(sesi.role)
  };
}, { sesi: true });

/** GET /api/asesmen-detail?id= — staf dalam cakupan, siswa pemilik, atau orang tuanya. */
export const detail = api(async ({ sesi, query }) => {
  const h = await ambilSatu('asesmen_hasil', 'hasil_id', teks(query.id, 30));
  if (!h) throw new GalatPengguna('Hasil asesmen tidak ditemukan.', 404);
  const milik = sesi.siswa_id && sesi.siswa_id === h.siswa_id && (perananSiswa(sesi) || sesi.jalur === 'ortu');
  const s = milik ? await ambilSatu('siswa', 'siswa_id', h.siswa_id, 'siswa_id,nama,kelas_id') : await siswaDalamCakupan(sesi, h.siswa_id);
  if (!s || (!milik && ['wakasek', 'kepsek'].includes(sesi.role))) throw new GalatPengguna('Anda tidak berwenang melihat hasil asesmen ini.', 403);
  const kelas = await ambilSatu('kelas', 'kelas_id', s.kelas_id, 'nama_kelas');
  return { ...ringkasHasil(h), siswa_id: s.siswa_id, nama_siswa: s.nama, nama_kelas: kelas?.nama_kelas || '', bisa_hapus: !milik && BK.includes(sesi.role) };
}, { sesi: true });

/** POST /api/asesmen-hapus { id } — agar siswa bisa mengisi ulang (Guru BK pembina / Koordinator). */
export const hapusHasil = api(async ({ sesi, body }) => {
  const h = await ambilSatu('asesmen_hasil', 'hasil_id', teks(body.id, 30), 'hasil_id,siswa_id,instrumen');
  if (!h) throw new GalatPengguna('Hasil asesmen tidak ditemukan.', 404);
  const s = await siswaDalamCakupan(sesi, h.siswa_id);
  if (!s) throw new GalatPengguna('Anda tidak berwenang menghapus hasil ini.', 403);
  await hapus('asesmen_hasil', 'hasil_id', h.hasil_id);
  const lebar = { 'A-02': 'asesmen_gaya_belajar', 'A-03': 'asesmen_kepribadian', 'A-04': 'asesmen_bakat', 'A-05': 'asesmen_minat' }[h.instrumen];
  if (lebar) await hapus(lebar, 'hasil_id', h.hasil_id).catch(() => {});
  await catatAktivitas(sesi.user_id, 'Asesmen', `Menghapus hasil ${metaInstrumen(h.instrumen)?.nama || h.instrumen}: ${s.nama}`);
  return { pesan: `Hasil dihapus. ${s.nama} dapat mengisi ulang dengan token.` };
}, { sesi: true, peran: BK, metode: 'POST' });

/** GET /api/asesmen-kelengkapan?kelas_id= — siapa yang sudah/belum mengisi tiap instrumen semester ini. */
export const kelengkapan = api(async ({ sesi, query }) => {
  const cakupan = await cakupanKelasId(sesi);
  const kid = teks(query.kelas_id, 30);
  if (!kid) throw new GalatPengguna('Pilih kelas terlebih dahulu.');
  if (!dalamCakupan(cakupan, kid)) throw new GalatPengguna('Kelas ini di luar cakupan Anda.', 403);
  const cfg = await config();
  const siswa = await ambilSemua('siswa', 'siswa_id,nama,jk', (q) => q.eq('kelas_id', kid).eq('status', 'aktif'));
  const ids = siswa.map((s) => s.siswa_id);
  const hasil = ids.length ? await ambilSemua('asesmen_hasil', 'siswa_id,instrumen', (q) => q.in('siswa_id', ids).eq('tahun_ajaran', cfg.tahun_ajaran_aktif || '').eq('semester', cfg.semester_aktif || '')) : [];
  const ada = new Set(hasil.map((h) => `${h.siswa_id}|${h.instrumen}`));
  return {
    instrumen: INDIVIDUAL.map((m) => ({ kode: m.kode, nama: m.nama })),
    siswa: siswa.sort((a, b) => a.nama.localeCompare(b.nama, 'id')).map((s) => ({ ...s, isi: Object.fromEntries(INDIVIDUAL.map((m) => [m.kode, ada.has(`${s.siswa_id}|${m.kode}`)])) }))
  };
}, { sesi: true, peran: ['koordinator', 'guru_bk', 'wali_kelas'] });

/* ══════════ Token akses ══════════ */

function kodeAcak() {
  const huruf = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // tanpa O/0/I/1 agar tidak tertukar
  return Array.from({ length: 5 }, () => huruf[randomInt(huruf.length)]).join('');
}

/** GET /api/token-daftar */
export const tokenDaftar = api(async ({ sesi }) => {
  let data = await ambilSemua('token_akses', '*', (q) => (sesi.role === 'guru_bk' ? q.eq('dibuat_oleh', sesi.user_id) : q));
  data = data.filter((t) => (t.jenis || 'asesmen') === 'asesmen');
  const pakai = data.length ? await ambilSemua('token_pemakaian', 'token_id', (q) => q.in('token_id', data.map((t) => t.token_id))) : [];
  const n = {}; pakai.forEach((p) => { n[p.token_id] = (n[p.token_id] || 0) + 1; });
  const users = Object.fromEntries((await ambilSemua('users', 'user_id,nama')).map((u) => [u.user_id, u.nama]));
  return {
    token: data.map(({ _created_at, ...t }) => ({
      ...t, nama_instrumen: metaInstrumen(t.instrumen)?.nama || 'Semua instrumen', jumlah_siswa: String(t.siswa_ids || '').split(',').filter(Boolean).length,
      dipakai: n[t.token_id] || 0, pembuat: users[t.dibuat_oleh] || '', kedaluwarsa: !!(tglNormal(t.berlaku_sampai) && tglNormal(t.berlaku_sampai) < hariIni())
    })).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
  };
}, { sesi: true, peran: BK });

/** POST /api/token-buat { instrumen, target: siswa|kelas, siswa_id, kelas_ids, berlaku_sampai } */
export const tokenBuat = api(async ({ sesi, body }) => {
  const m = metaInstrumen(body.instrumen);
  if (!m || m.tipe === 'matriks') throw new GalatPengguna('Pilih instrumen asesmen.');
  const cakupan = await cakupanKelasId(sesi);
  let siswaIds = [], ket;
  if (body.target === 'kelas') {
    const kelas = [...new Set((Array.isArray(body.kelas_ids) ? body.kelas_ids : []).map((x) => teks(x, 30)).filter(Boolean))];
    if (!kelas.length) throw new GalatPengguna('Pilih minimal satu kelas.');
    if (kelas.some((k) => !dalamCakupan(cakupan, k))) throw new GalatPengguna('Ada kelas di luar binaan Anda.', 403);
    siswaIds = (await ambilSemua('siswa', 'siswa_id', (q) => q.in('kelas_id', kelas).eq('status', 'aktif'))).map((s) => s.siswa_id);
    if (!siswaIds.length) throw new GalatPengguna('Kelas yang dipilih belum memiliki siswa aktif.');
    ket = `${kelas.length} kelas`;
  } else {
    const s = await siswaDalamCakupan(sesi, teks(body.siswa_id, 30));
    if (!s) throw new GalatPengguna('Siswa tidak ditemukan atau di luar binaan Anda.');
    siswaIds = [s.siswa_id]; ket = s.nama;
  }
  const batas = tglNormal(body.berlaku_sampai) || '';
  if (batas && batas < hariIni()) throw new GalatPengguna('Tanggal berlaku tidak boleh sebelum hari ini.');
  const ada = new Set((await ambilSemua('token_akses', 'kode_token')).map((t) => t.kode_token));
  let kode = kodeAcak();
  for (let i = 0; ada.has(kode) && i < 20; i++) kode = kodeAcak();
  const id = await idBaru('TKN');
  await tambah('token_akses', { token_id: id, kode_token: kode, jenis: 'asesmen', instrumen: m.kode, siswa_ids: siswaIds.join(','), dibuat_oleh: sesi.user_id, berlaku_sampai: batas, created_at: stempelDb() });
  await catatAktivitas(sesi.user_id, 'Asesmen', `Membuat token ${m.nama} untuk ${ket}`);
  return { token_id: id, kode_token: kode, jumlah_siswa: siswaIds.length, pesan: `Token ${kode} dibuat untuk ${ket} (${siswaIds.length} siswa).` };
}, { sesi: true, peran: BK, metode: 'POST' });

/** POST /api/token-hapus { id } */
export const tokenHapus = api(async ({ sesi, body }) => {
  const t = await ambilSatu('token_akses', 'token_id', teks(body.id, 30), 'token_id,dibuat_oleh,kode_token');
  if (!t) throw new GalatPengguna('Token tidak ditemukan.', 404);
  if (sesi.role !== 'koordinator' && t.dibuat_oleh !== sesi.user_id) throw new GalatPengguna('Anda hanya bisa menghapus token buatan sendiri.', 403);
  await hapus('token_akses', 'token_id', t.token_id);
  return { pesan: `Token ${t.kode_token} dihapus.` };
}, { sesi: true, peran: BK, metode: 'POST' });
