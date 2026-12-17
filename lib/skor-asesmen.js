/**
 * Mesin skor asesmen — padanan _hitungSkor_, _hitungSkorDikotomi_ dan
 * _simpanHasilDedicated_ di Asesmen.gs. Logika SENGAJA sama persis agar
 * hasil lama (dari Apps Script) dan baru bisa dibandingkan langsung.
 */
import { DAFTAR_INSTRUMEN, BANK_SOAL, _pitaInterpretasi_ } from './instrumen.js';

export const TABEL_HASIL_INSTRUMEN = { 'A-02': 'asesmen_gaya_belajar', 'A-03': 'asesmen_kepribadian', 'A-04': 'asesmen_bakat', 'A-05': 'asesmen_minat' };
export const metaInstrumen = (kode) => DAFTAR_INSTRUMEN.find((x) => x.kode === kode);
const slug = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');

export function dimensiInstrumen(kode) {
  const bank = BANK_SOAL[kode], meta = metaInstrumen(kode);
  if (meta?.tipe === 'pilihan_ganda') return [...new Set(bank.pertanyaan.flatMap((p) => p.opsi.map((o) => o.dim)))];
  if (meta?.tipe === 'dikotomi') return bank.pasangan.map((p) => p.kode);
  return Object.keys(bank);
}

/** Semua id butir yang wajib dijawab pada satu instrumen. */
export function idButir(kode) {
  const bank = BANK_SOAL[kode], meta = metaInstrumen(kode);
  if (meta.tipe === 'pilihan_ganda' || meta.tipe === 'dikotomi') return bank.pertanyaan.map((p) => p.id);
  return Object.values(bank).flat().map((s) => s.id);
}

/** Bersihkan jawaban: hanya id butir yang dikenal dan nilai yang sah. */
export function rapikanJawaban(kode, jawaban) {
  const meta = metaInstrumen(kode), bank = BANK_SOAL[kode], hasil = {};
  if (meta.tipe === 'pilihan_ganda' || meta.tipe === 'dikotomi') {
    bank.pertanyaan.forEach((p) => { const h = String(jawaban?.[p.id] ?? ''); if (p.opsi.some((o) => o.huruf === h)) hasil[p.id] = h; });
  } else if (meta.tipe === 'checklist') {
    idButir(kode).forEach((id) => { hasil[id] = jawaban?.[id] === true || jawaban?.[id] === 'true'; });
  } else {
    idButir(kode).forEach((id) => { const n = parseInt(jawaban?.[id], 10); if (n >= 1 && n <= 4) hasil[id] = String(n); });
  }
  return hasil;
}

function skorDikotomi(bank, jawaban) {
  const skor = {};
  bank.pasangan.forEach((p) => { skor[p.kode] = { kutub: Object.fromEntries(p.kode.split('').map((k) => [k, 0])), menang: null, seri: false }; });
  bank.pertanyaan.forEach((p) => { const o = p.opsi.find((x) => x.huruf === jawaban[p.id]); if (o) skor[p.pasangan].kutub[o.kutub]++; });
  let kode = '';
  bank.pasangan.forEach((p) => {
    const [a, b] = Object.keys(skor[p.kode].kutub);
    const na = skor[p.kode].kutub[a], nb = skor[p.kode].kutub[b];
    skor[p.kode].menang = na >= nb ? a : b; // seri → kutub pertama (konvensi baku)
    skor[p.kode].seri = na === nb;
    kode += skor[p.kode].menang;
  });
  return {
    skor, dominan: kode, interpretasi: `Tipe kepribadian: ${kode}.`,
    rekomendasi: `Diskusikan makna tipe ${kode} bersama Guru BK untuk memahami kekuatan, potensi tantangan, dan gaya belajar yang cocok bagi siswa ini.`
  };
}

export function hitungSkor(kode, jawaban) {
  const bank = BANK_SOAL[kode], meta = metaInstrumen(kode);
  if (!bank || !meta) throw new Error('Instrumen tidak dikenal.');
  if (meta.tipe === 'dikotomi') return skorDikotomi(bank, jawaban);
  const skor = {};
  const pakaiJumlah = meta.tipe === 'checklist' || meta.tipe === 'pilihan_ganda';
  if (meta.tipe === 'pilihan_ganda') {
    dimensiInstrumen(kode).forEach((d) => { skor[d] = { jumlah: 0, total: bank.pertanyaan.length }; });
    bank.pertanyaan.forEach((p) => { const o = p.opsi.find((x) => x.huruf === jawaban[p.id]); if (o) skor[o.dim].jumlah++; });
    Object.values(skor).forEach((s) => { s.persen = Math.round((s.jumlah / s.total) * 100); });
  } else {
    Object.entries(bank).forEach(([dim, butir]) => {
      if (meta.tipe === 'checklist') {
        const jumlah = butir.filter((s) => jawaban[s.id] === true).length;
        skor[dim] = { jumlah, total: butir.length, persen: Math.round((jumlah / butir.length) * 100) };
      } else {
        let total = 0, terisi = 0;
        butir.forEach((s) => { const n = parseInt(jawaban[s.id], 10); if (n >= 1 && n <= 4) { total += n; terisi++; } });
        const rataRata = terisi ? Math.round((total / terisi) * 100) / 100 : 0;
        skor[dim] = { rataRata, terisi, total: butir.length, pita: _pitaInterpretasi_(rataRata) };
      }
    });
  }
  const nilai = (d) => (pakaiJumlah ? skor[d].persen : skor[d].rataRata);
  const urut = Object.keys(skor).sort((a, b) => nilai(b) - nilai(a));
  const top = urut[0];
  let interpretasi, rekomendasi;
  if (pakaiJumlah && meta.arah === 'masalah') {
    interpretasi = `Bidang dengan masalah terbanyak: ${top} (${skor[top].jumlah} dari ${skor[top].total} item, ${skor[top].persen}%).`;
    rekomendasi = `Prioritaskan layanan BK pada bidang ${top} untuk siswa ini. Lihat rincian per bidang untuk merancang layanan yang sesuai.`;
  } else if (pakaiJumlah) {
    interpretasi = `Kecenderungan paling dominan: ${top} (${skor[top].jumlah} dari ${skor[top].total} ${meta.tipe === 'pilihan_ganda' ? 'pertanyaan' : 'item'}, ${skor[top].persen}%).`;
    rekomendasi = `Pertimbangkan pendekatan layanan/pengajaran yang menyesuaikan dengan kecenderungan ${top} siswa ini.`;
  } else {
    interpretasi = `Dimensi dominan: ${top} (rata-rata ${skor[top].rataRata} dari 4, kategori ${skor[top].pita}).`;
    rekomendasi = `Pertimbangkan pendekatan layanan yang menyesuaikan dengan kecenderungan ${top} siswa ini.`;
  }
  return { skor, interpretasi, rekomendasi, dominan: top };
}

/** Baris tabel "lebar" per instrumen (satu kolom per butir) untuk diolah di luar SIMBK. */
export function barisTabelLebar(kode, dasar, jawaban, skor) {
  const tabel = TABEL_HASIL_INSTRUMEN[kode];
  if (!tabel) return null;
  const bank = BANK_SOAL[kode];
  const baris = { ...dasar };
  if (kode === 'A-03') {
    bank.pertanyaan.forEach((p) => { baris[p.id] = jawaban[p.id] || ''; });
    bank.pasangan.forEach((ps) => ps.kode.split('').forEach((k) => { baris['skor_' + k.toLowerCase()] = skor[ps.kode]?.kutub[k] || 0; }));
    baris.tipe_kepribadian = bank.pasangan.map((ps) => skor[ps.kode]?.menang || '').join('');
  } else if (kode === 'A-02') {
    bank.pertanyaan.forEach((p) => { baris[p.id] = jawaban[p.id] || ''; });
    dimensiInstrumen(kode).forEach((d) => { baris['skor_' + slug(d)] = skor[d]?.jumlah || 0; });
    baris.dominan = Object.keys(skor).sort((a, b) => skor[b].jumlah - skor[a].jumlah)[0] || '';
  } else {
    Object.values(bank).flat().forEach((s) => { baris[s.id] = !!jawaban[s.id]; });
    Object.keys(skor).forEach((d) => { baris['skor_' + slug(d)] = skor[d].jumlah; });
    baris.dominan = Object.keys(skor).sort((a, b) => skor[b].jumlah - skor[a].jumlah)[0] || '';
  }
  return { tabel, baris };
}
