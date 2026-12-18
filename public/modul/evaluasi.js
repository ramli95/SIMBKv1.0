/* Modul Evaluasi Layanan BK — pengisian (siswa dengan token, orang tua, guru, kepala sekolah) dan rekap untuk Koordinator/Guru BK. */
import { kopSurat, tandaTangan, cetakDokumen, esc as escC, tglCetak } from './cetak.js';

const WARNA = { ortu: '#C026D3', guru_kepsek: '#2B4C9B', siswa_proses: '#0C8794', siswa_hasil: '#C0561D' };
const WARNA_KAT = { 'Sangat Baik': '#1B8048', Baik: '#1B5FB8', Cukup: '#B67D0B', Kurang: '#B4282D' };

let X;
const S = {};
const tglPendek = (iso) => { const [y, m, d] = String(iso || '').split('-'); return d ? `${d}/${m}/${y}` : '–'; };
const galat = (e) => { if (e.message !== 'SESI_HABIS') X.toast(e.message); };

export async function buka(konteks) {
  X = konteks;
  for (const k of Object.keys(S)) delete S[k];
  const rekap = ['koordinator', 'guru_bk'].includes(X.APP.sesi.role);
  Object.assign(S, { mode: rekap ? 'rekap' : 'isi', layar: 'daftar', data: null, isian: null, token: {}, sibuk: false, periode: '' });
  const awal = X.APP.tokenAwal; X.APP.tokenAwal = null;
  await muat();
  if (awal?.jenis === 'evaluasi' && S.mode === 'isi' && S.data) {
    const m = S.data.instrumen.find((x) => x.kode === awal.instrumen);
    if (!m) return;
    S.isian = { meta: m, jurnal_id: '', jawaban: {}, saran: '' }; S.layar = 'token'; gambar();
    X.$('#evToken').value = awal.kode; X.$('#evCekToken').click();
  }
}

async function muat() {
  gambar();
  try {
    if (S.mode === 'rekap') {
      const [ta, sem] = S.periode ? S.periode.split('|') : ['', ''];
      S.data = await X.panggil(`/api/evaluasi-rekap?${new URLSearchParams({ tahun_ajaran: ta, semester: sem })}`);
      S.periode = `${S.data.tahun_ajaran}|${S.data.semester}`;
    } else S.data = await X.panggil('/api/evaluasi-saya');
  } catch (e) { galat(e); S.data = S.data || { galat: e.message }; }
  gambar();
}

function kerangka(isi) {
  const { ik } = X;
  const judul = S.layar === 'daftar' ? (S.mode === 'rekap' ? 'Rekap Evaluasi BK' : 'Evaluasi BK') : 'Isi Evaluasi';
  X.$('#app').innerHTML = `<main class="halaman"><header class="appbar"><button class="tombol-kaca" id="evKembali" aria-label="Kembali">${ik('kiriP')}</button><h1>${judul}</h1><span class="ruang"></span></header><div class="isi-halaman">${isi}</div></main>`;
  X.$('#evKembali').addEventListener('click', () => {
    if (S.layar === 'form' && Object.keys(S.isian.jawaban).length && !confirm('Jawaban belum dikirim. Keluar?')) return;
    if (S.layar !== 'daftar') { S.layar = 'daftar'; S.isian = null; gambar(); return; }
    X.kembali();
  });
}
function gambar() {
  let isi;
  if (!S.data) isi = '<div class="kosong">Memuat…</div>';
  else if (S.data.galat) isi = `<div class="kosong">${X.esc(S.data.galat)}</div>`;
  else if (S.layar === 'token') isi = isiToken();
  else if (S.layar === 'form') isi = isiForm();
  else isi = S.mode === 'rekap' ? isiRekap() : isiDaftar();
  kerangka(isi); pasang();
}

/* ══════════ Pengisian ══════════ */
function isiDaftar() {
  const { esc, ik } = X; const d = S.data;
  const tombol = (kode, jurnal = '') => `<button class="tombol-utama kecil" data-isi="${kode}" data-jurnal="${esc(jurnal)}">${X.APP.sesi.jalur === 'siswa' ? ik('kunci') : ik('star')}${jurnal ? 'Nilai' : 'Isi'}</button>`;
  return `<p class="ket-kartu" style="margin:0 4px">Masukan Anda membantu Guru BK meningkatkan layanan. Jawaban dijaga kerahasiaannya.${X.APP.sesi.jalur === 'siswa' ? ' Siswa memerlukan token 5 karakter dari Guru BK.' : ''}</p>
  <ul class="daftar-kasus">${d.instrumen.map((m) => {
    let kaki;
    if (m.kode === 'siswa_hasil') {
      kaki = m.sesi.length ? `<ul class="daftar-sesi-eval">${m.sesi.slice(0, 20).map((s) => `<li><span class="tx"><b>${tglPendek(s.tanggal)} · ${esc(s.topik || s.jenis_layanan)}</b><small>${esc(s.jenis_layanan)}${s.guru ? ' · ' + esc(s.guru) : ''}</small></span>
        ${s.sudah_dinilai ? '<span class="lencana-st" style="background:#E6F5EC;color:#145F35;text-transform:none">Sudah dinilai</span>' : tombol(m.kode, s.jurnal_id)}</li>`).join('')}</ul>`
        : '<span class="kaki">Belum ada sesi bimbingan klasikal/kelompok yang kamu ikuti untuk dinilai.</span>';
    } else {
      kaki = `<span class="kaki">${m.sudah ? `Sudah diisi ${tglPendek(m.tanggal_isi)} — ${m.frekuensi === 'triwulan' ? 'dapat diisi lagi triwulan berikutnya' : 'terima kasih!'}` : `${m.item.length} pernyataan${m.pilihanGanda ? ` + ${m.pilihanGanda.length} pertanyaan` : ''} · ${m.frekuensi === 'triwulan' ? 'diisi tiap 3 bulan' : 'sekali per semester'}`}
        ${m.sudah ? '' : `<span style="margin-left:auto">${tombol(m.kode)}</span>`}</span>`;
    }
    return `<li><div class="kartu-kasus baris-instrumen" style="--warna:${WARNA[m.kode]}">
      <span class="kepala-kasus"><b><i class="titik-jenis" style="background:${WARNA[m.kode]}"></i>${esc(m.nama)}</b>${m.sudah ? '<span class="lencana-st" style="background:#E6F5EC;color:#145F35">Sudah diisi</span>' : ''}</span>
      ${kaki}</div></li>`;
  }).join('')}</ul>`;
}

function isiToken() {
  const { ik, esc } = X;
  return `<section class="kartu-kontrol form-tumpuk">
    <h3 class="judul-kartu">${ik('kunci')}${esc(S.isian.meta.nama)}</h3>
    <p class="ket-kartu">Masukkan token akses 5 karakter dari Guru BK.</p>
    <input id="evToken" class="input-token" maxlength="5" autocomplete="off" autocapitalize="characters" placeholder="X7K2M">
    <button class="tombol-utama" id="evCekToken" ${S.sibuk ? 'disabled' : ''}>${S.sibuk ? 'Memeriksa…' : 'Lanjut'}</button>
  </section>`;
}

function isiForm() {
  const { esc } = X; const f = S.isian; const m = f.meta;
  const sesi = f.jurnal_id && m.sesi?.find((s) => s.jurnal_id === f.jurnal_id);
  const pg = (m.pilihanGanda || []).map((p, i) => `<li class="soal"><p><b>${i + 1}.</b> ${esc(p.pertanyaan)}</p><div class="opsi-soal">${p.opsi.map((o, j) => `<button type="button" data-jawab="pg_${i}" data-nilai="${j}" aria-pressed="${f.jawaban[`pg_${i}`] === String(j)}"><b>${String.fromCharCode(97 + j)}</b>${esc(o)}</button>`).join('')}</div></li>`);
  const off = pg.length;
  const item = m.item.map((t, i) => `<li class="soal"><p><b>${off + i + 1}.</b> ${esc(t)}</p><div class="opsi-soal likert">${m.skala.map((l, j) => `<button type="button" data-jawab="item_${i}" data-nilai="${j + 1}" aria-pressed="${f.jawaban[`item_${i}`] === String(j + 1)}"><b>${j + 1}</b>${m.kode === 'siswa_hasil' ? ['Tidak sesuai', 'Kurang sesuai', 'Sesuai', 'Sangat sesuai'][j] : esc(l)}</button>`).join('')}</div></li>`);
  const total = pg.length + item.length, terjawab = Object.keys(f.jawaban).length;
  return `${sesi ? `<div class="info-kecil">Sesi ${tglPendek(sesi.tanggal)} · ${esc(sesi.topik || sesi.jenis_layanan)}</div>` : ''}
  <p class="ket-kartu" style="margin:0 4px">Pilih jawaban yang paling sesuai: 1 = paling rendah, 4 = paling tinggi.</p>
  <ol class="daftar-soal">${pg.join('')}${item.join('')}
    <li class="soal"><label class="pilih">Saran (opsional)<textarea id="evSaran" maxlength="1000" placeholder="Tulis saran untuk layanan BK">${esc(f.saran)}</textarea></label></li></ol>
  <div class="bilah-simpan"><span>${terjawab} dari ${total} terjawab</span>
    <button class="tombol-utama" id="evKirim" ${S.sibuk || terjawab < total ? 'disabled' : ''}>${S.sibuk ? 'Mengirim…' : 'Kirim evaluasi'}</button></div>`;
}

/* ══════════ Rekap ══════════ */
function isiRekap() {
  const { esc, ik } = X; const d = S.data;
  return `<section class="kartu-kontrol form-tumpuk">
    <label class="pilih">Periode<select id="evPeriode">${d.periode.map((p) => `<option value="${esc(p.tahun_ajaran)}|${esc(p.semester)}" ${S.periode === `${p.tahun_ajaran}|${p.semester}` ? 'selected' : ''}>${esc(p.tahun_ajaran)} ${esc(p.semester)}</option>`).join('')}</select></label>
    <button class="tombol-kedua" id="evCetak">${ik('print')}Cetak rekap evaluasi (F4)</button>
    <p class="ket-kartu" style="margin:0">Siswa mengisi dengan token jenis Evaluasi (buat di menu Asesmen & Token). Orang tua, guru, dan kepala sekolah mengisi langsung dari menu Evaluasi BK.</p></section>
  <div class="kisi-angka">${d.instrumen.map((m) => `<div style="background:${WARNA[m.kode]}"><small>${esc(labelPendek(m.kode))}</small><b>${m.jumlah_responden}</b></div>`).join('')}</div>
  ${d.instrumen.map((m) => `<section class="kartu-kontrol kartu-hasil" style="--warna:${WARNA[m.kode]}">
    <div class="kepala-hasil"><span class="ik-hasil">${ik('star')}</span><span class="tx"><b>${esc(m.nama)}</b><small>${m.jumlah_responden} responden${m.jumlah_responden ? ` · rata-rata ${m.skor_rata.replace('.', ',')} dari 4 · ${esc(m.kategori_umum)}` : ''}</small></span></div>
    ${!m.jumlah_responden ? '<p class="ket-kartu" style="margin:0">Belum ada responden pada periode ini.</p>' : `
    ${m.pilihan_ganda.map((p) => `<h4 class="sub-judul">${esc(p.pertanyaan)}</h4>${p.opsi.map((o, i) => `<div class="batang-skor"><span>${esc(o.teks)}</span><span class="rel"><i style="width:${Math.round((o.jumlah / m.jumlah_responden) * 100)}%;background:${['#1668C2', '#0C8794', '#C0561D', '#7C3AED'][i]}"></i></span><b>${o.jumlah}</b></div>`).join('')}`).join('')}
    <h4 class="sub-judul">Rata-rata per pernyataan</h4>
    ${m.rata_per_item.map((it, i) => { const r = parseFloat(it.rata || 0); return `<div class="batang-item"><span>${i + 1}. ${esc(it.teks)}</span><span class="rel"><i style="width:${(r / 4) * 100}%;background:${r < 2.5 ? '#B4282D' : r < 3.25 ? '#1B5FB8' : '#1B8048'}"></i></span><b>${it.rata ? it.rata.replace('.', ',') : '–'}</b></div>`; }).join('')}
    ${m.distribusi_kategori ? `<h4 class="sub-judul">Sebaran kategori hasil</h4><div class="cip-kategori">${Object.entries(m.distribusi_kategori).map(([k, v]) => `<span style="background:${WARNA_KAT[k]}1F;color:${WARNA_KAT[k]}">${esc(k)}: ${v}</span>`).join('')}</div>` : ''}
    ${m.saran.length ? `<details class="nama-lipat"><summary>Saran masuk (${m.saran.length})</summary>${m.saran.map((s) => `<p>“${esc(s.teks)}” <small>${tglPendek(s.tanggal)}</small></p>`).join('')}</details>` : ''}`}
  </section>`).join('')}`;
}
const labelPendek = (k) => ({ ortu: 'Orang tua', guru_kepsek: 'Guru & Kepsek', siswa_proses: 'Siswa · proses', siswa_hasil: 'Siswa · hasil' }[k] || k);

function cetakRekap() {
  const d = S.data; const e = escC;
  const isi = d.instrumen.map((m, idx) => `
    <p style="margin:10pt 0 3pt"><b>${String.fromCharCode(65 + idx)}. ${e(m.nama)}</b></p>
    <p style="margin:0 0 4pt">Jumlah responden: ${m.jumlah_responden} · Skor rata-rata: ${m.skor_rata.replace('.', ',')} dari 4${m.kategori_umum ? ` (${e(m.kategori_umum)})` : ''}</p>
    ${m.jumlah_responden ? `<table class="ck-tabel"><thead><tr><th style="width:6%">No.</th><th>Pernyataan</th><th style="width:14%">Rata-rata</th></tr></thead>
      <tbody>${m.rata_per_item.map((it, i) => `<tr><td class="t">${i + 1}</td><td>${e(it.teks)}</td><td class="t">${it.rata ? it.rata.replace('.', ',') : '-'}</td></tr>`).join('')}</tbody></table>
      ${m.pilihan_ganda.map((p) => `<p style="margin:6pt 0 3pt">${e(p.pertanyaan)}</p><table class="ck-tabel"><thead><tr><th>Pilihan</th><th style="width:16%">Jumlah</th><th style="width:16%">Persentase</th></tr></thead><tbody>${p.opsi.map((o) => `<tr><td>${e(o.teks)}</td><td class="t">${o.jumlah}</td><td class="t">${Math.round((o.jumlah / m.jumlah_responden) * 100)}%</td></tr>`).join('')}</tbody></table>`).join('')}
      ${m.distribusi_kategori ? `<p style="margin:4pt 0 0">Sebaran kategori: ${Object.entries(m.distribusi_kategori).map(([k, v]) => `${e(k)} ${v}`).join(', ')}</p>` : ''}
      ${m.saran.length ? `<p style="margin:6pt 0 2pt">Saran responden:</p><ol style="margin:0;padding-left:16pt">${m.saran.map((s) => `<li>${e(s.teks)}</li>`).join('')}</ol>` : ''}` : ''}`).join('');
  const html = `${kopSurat(d.kop)}
    <div class="ck-judul">Rekap Evaluasi Kepuasan dan Hasil Layanan Bimbingan dan Konseling</div>
    <div class="ck-subjudul">Tahun Ajaran ${e(d.tahun_ajaran)} Semester ${e(d.semester)}</div>
    ${isi}
    <p class="ck-catatan">Skala 1–4. Kategori umum: ≥ 3,25 Sangat Baik; 2,50–3,24 Baik; 1,75–2,49 Cukup; &lt; 1,75 Kurang. Dicetak ${tglCetak(d.ttd.tanggal)}.</p>
    ${tandaTangan(d.ttd)}`;
  cetakDokumen(html, `Rekap Evaluasi BK ${d.tahun_ajaran} ${d.semester}`);
}

/* ══════════ Peristiwa ══════════ */
function mulaiIsi(kode, jurnal) {
  const meta = S.data.instrumen.find((m) => m.kode === kode);
  S.isian = { meta, jurnal_id: jurnal || '', jawaban: {}, saran: '' };
  S.layar = meta.wajib_token && !S.token[kode] ? 'token' : 'form';
  gambar(); window.scrollTo(0, 0);
  X.$('#evToken')?.focus();
}

function pasang() {
  const $ = X.$; const on = (sel, ev, fn) => $(sel)?.addEventListener(ev, fn);
  document.querySelectorAll('[data-isi]').forEach((b) => b.addEventListener('click', () => mulaiIsi(b.dataset.isi, b.dataset.jurnal)));
  on('#evToken', 'input', (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });
  on('#evCekToken', 'click', async () => {
    const kode = $('#evToken').value.trim();
    if (kode.length !== 5) return X.toast('Token terdiri dari 5 karakter.');
    S.sibuk = true; gambar();
    try {
      await X.panggil('/api/evaluasi-token-cek', { kode, instrumen: S.isian.meta.kode });
      S.token[S.isian.meta.kode] = kode;
      // Evaluasi hasil dinilai per sesi: kembali ke daftar sesi bila belum memilih.
      S.layar = S.isian.meta.kode === 'siswa_hasil' && !S.isian.jurnal_id ? 'daftar' : 'form';
      if (S.layar === 'daftar') X.toast('Token benar. Pilih sesi yang ingin kamu nilai.');
    } catch (e) { galat(e); }
    S.sibuk = false; gambar(); window.scrollTo(0, 0);
    if (S.layar === 'token') $('#evToken').value = kode;
  });
  document.querySelectorAll('[data-jawab]').forEach((b) => b.addEventListener('click', () => {
    S.isian.saran = $('#evSaran')?.value ?? S.isian.saran;
    S.isian.jawaban[b.dataset.jawab] = b.dataset.nilai;
    const y = window.scrollY; gambar(); window.scrollTo(0, y);
  }));
  on('#evSaran', 'input', (e) => { S.isian.saran = e.target.value; });
  on('#evKirim', 'click', async () => {
    if (!confirm('Kirim evaluasi sekarang? Jawaban tidak bisa diubah setelah dikirim.')) return;
    S.sibuk = true; gambar();
    try {
      const f = S.isian;
      const r = await X.panggil('/api/evaluasi-kirim', { instrumen: f.meta.kode, jawaban: f.jawaban, saran: f.saran, jurnal_id: f.jurnal_id, kode: S.token[f.meta.kode] || '' });
      X.toast(r.kategori ? `${r.pesan} Kategori: ${r.kategori}.` : r.pesan);
      S.sibuk = false; S.isian = null; S.layar = 'daftar'; await muat(); window.scrollTo(0, 0); return;
    } catch (e) { galat(e); }
    S.sibuk = false; gambar();
  });
  on('#evPeriode', 'change', (e) => { S.periode = e.target.value; muat(); });
  on('#evCetak', 'click', cetakRekap);
}
