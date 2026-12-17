/* Modul Asesmen — pengisian dengan token (siswa), Potensi Saya (siswa/ortu), hasil, token & kelengkapan (staf). */

const WARNA = { 'A-01': '#1668C2', 'A-02': '#0C8794', 'A-03': '#7C3AED', 'A-04': '#C0561D', 'A-05': '#A33A5B', 'A-06': '#5C951F' };
const PALET = ['#1668C2', '#0C8794', '#C0561D', '#7C3AED', '#A33A5B', '#5C951F', '#B45309', '#0E7A62'];
/** Label kolom narasi deskriptif per instrumen (aturan #26), urutan tampil ikut daftar ini. */
const LABEL_FIELD = {
  'A-02': [['pengenalan', 'Pengenalan'], ['karakteristik', 'Karakteristik dalam belajar'], ['cara_belajar', 'Cara belajar yang tepat'], ['cara_mengajar', 'Untuk guru: cara mengajar yang sesuai']],
  'A-03': [['sebutan_pengenalan', 'Sebutan & pengenalan'], ['karakteristik', 'Karakteristik/sifat umum'], ['potensi_kekuatan', 'Potensi & kekuatan'], ['kelemahan', 'Hal yang perlu diperhatikan'],
    ['hubungan', 'Dalam hubungan/pertemanan'], ['karir', 'Bidang yang mungkin cocok kelak'], ['saran_pengembangan', 'Saran pengembangan diri'], ['tips_sukses', 'Tips sukses']],
  'A-04': [['pengenalan', 'Pengenalan'], ['karakteristik', 'Karakteristik & potensi'], ['cara_mengembangkan', 'Cara mengembangkan diri'], ['profesi', 'Profesi/kegiatan yang cocok']],
  'A-05': [['pengenalan', 'Pengenalan'], ['karakteristik', 'Karakteristik & potensi'], ['cara_mengembangkan', 'Cara mengembangkan diri'], ['profesi', 'Profesi/kegiatan yang cocok']]
};

let X;
const S = {};
const tglPendek = (iso) => { const [y, m, d] = String(iso || '').split('-'); return d ? `${d}/${m}/${y}` : '–'; };
const galat = (e) => { if (e.message !== 'SESI_HABIS') X.toast(e.message); };
const hariIni = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Makassar' }).format(new Date());

export async function buka(konteks) {
  X = konteks;
  for (const k of Object.keys(S)) delete S[k];
  const s = X.APP.sesi;
  const pribadi = s.jalur === 'siswa' || s.jalur === 'ortu';
  Object.assign(S, {
    mode: pribadi ? (s.jalur === 'siswa' && /^Asesmen/.test(X.menu) ? 'isi' : 'potensi') : 'staf',
    layar: 'daftar', saya: null, opsi: null, isian: null, detail: null, sibuk: false,
    tab: 'hasil', f: { instrumen: '', kelas_id: '', cari: '' }, daftar: null, token: null, kelas: null, lengkap: null, kelasLengkap: ''
  });
  if (!pribadi && ['wakasek', 'kepsek'].includes(s.role)) { kerangka('<div class="kosong">Peran ini melihat rekap asesmen melalui dasbor; hasil per siswa bersifat rahasia.</div>'); return; }
  if (S.mode === 'staf') { muatStaf(); return; }
  muatSaya();
}

/* ══════════ Kerangka ══════════ */
function judul() {
  if (S.layar === 'isi') return S.isian?.meta.nama || 'Isi Asesmen';
  if (S.layar === 'detail') return 'Hasil Asesmen';
  if (S.mode === 'isi') return 'Asesmen Saya';
  if (S.mode === 'potensi') return X.APP.sesi.jalur === 'ortu' ? 'Potensi Anak' : 'Potensi Saya';
  return ['koordinator', 'guru_bk'].includes(X.APP.sesi.role) ? 'Asesmen & Token' : 'Profil Asesmen';
}
function kerangka(isi) {
  const { ik } = X;
  X.$('#app').innerHTML = `<main class="halaman"><header class="appbar"><button class="tombol-kaca" id="aKembali" aria-label="Kembali">${ik('kiriP')}</button><h1>${X.esc(judul())}</h1><span class="ruang"></span></header><div class="isi-halaman">${isi}</div></main>`;
  X.$('#aKembali').addEventListener('click', () => {
    if (S.layar === 'isi' && S.isian && Object.keys(S.isian.jawaban).length && !confirm('Jawaban belum dikirim. Keluar dari asesmen?')) return;
    if (S.layar !== 'daftar') { S.layar = 'daftar'; S.isian = null; S.detail = null; gambar(); return; }
    X.kembali();
  });
}
function gambar() {
  let isi;
  if (S.layar === 'token') isi = isiToken();
  else if (S.layar === 'isi') isi = isiFormulir();
  else if (S.layar === 'detail') isi = S.detail ? kartuHasil(S.detail, true) : '<div class="kosong">Memuat…</div>';
  else if (S.mode === 'staf') isi = isiStaf();
  else isi = isiSaya();
  kerangka(isi); pasang();
}

/* ══════════ Tampilan skor & narasi ══════════ */
function batangSkor(h) {
  const { esc } = X; const skor = h.skor || {};
  if (h.tipe === 'dikotomi') {
    return `<div class="tipe-kode">${esc(h.dominan.join(''))}</div>` + Object.entries(skor).map(([pasang, p]) => {
      const [a, b] = Object.keys(p.kutub); const tot = (p.kutub[a] + p.kutub[b]) || 1;
      return `<div class="dikotomi"><b class="${p.menang === a ? 'menang' : ''}">${a} ${p.kutub[a]}</b><span class="rel"><i style="width:${(p.kutub[a] / tot) * 100}%"></i></span><b class="${p.menang === b ? 'menang' : ''}">${p.kutub[b]} ${b}</b></div>`;
    }).join('');
  }
  const daftar = Object.entries(skor);
  const nilai = ([, v]) => (v.persen !== undefined ? v.persen : (v.rataRata / 4) * 100);
  const maks = Math.max(...daftar.map(nilai), 1);
  return daftar.sort((a, b) => nilai(b) - nilai(a)).map(([dim, v], i) => `
    <div class="batang-skor ${h.dominan.includes(dim) ? 'dominan' : ''}">
      <span>${esc(dim)}</span><span class="rel"><i style="width:${(nilai([dim, v]) / (h.arah === 'masalah' ? 100 : maks)) * 100}%;background:${PALET[i % PALET.length]}"></i></span>
      <b>${v.persen !== undefined ? `${v.persen}%` : `${String(v.rataRata).replace('.', ',')}${v.pita ? ' · ' + esc(v.pita) : ''}`}</b>
    </div>`).join('');
}

function narasi(h) {
  const { esc } = X; const f = LABEL_FIELD[h.instrumen];
  if (!h.deskripsi?.length || !f) return '';
  return h.deskripsi.map((d) => `<div class="narasi-potensi"><h4>Tentang ${esc(d.kunci)}</h4>${f.filter(([k]) => d[k]).map(([k, l]) => `<div class="blok-teks"><span>${esc(l)}</span><p>${esc(d[k])}</p></div>`).join('')}</div>`).join('');
}

function kartuHasil(h, lengkap) {
  const { esc, ik } = X;
  return `<section class="kartu-kontrol kartu-hasil" style="--warna:${WARNA[h.instrumen] || '#1668C2'}">
    <div class="kepala-hasil"><span class="ik-hasil">${ik('spark')}</span><span class="tx"><b>${esc(h.nama_instrumen)}</b><small>${h.nama_siswa ? esc(h.nama_siswa) + ' · ' + esc(h.nama_kelas) + ' · ' : ''}diisi ${tglPendek(h.tanggal_isi)}</small></span></div>
    ${batangSkor(h)}
    <p class="interpretasi">${esc(h.interpretasi || '')}</p>
    ${h.rekomendasi ? `<p class="ket-kartu">${esc(h.rekomendasi)}</p>` : ''}
    ${lengkap || h.deskripsi?.length ? narasi(h) : ''}
    ${lengkap && h.bisa_hapus ? '<button class="tombol-kedua bahaya" id="aHapusHasil">Hapus hasil (izinkan isi ulang)</button>' : ''}
  </section>`;
}

/* ══════════ Siswa & orang tua ══════════ */
async function muatSaya() {
  gambar();
  try { S.saya = await X.panggil('/api/asesmen-saya'); } catch (e) { galat(e); S.saya = { instrumen: [] }; }
  gambar();
}

function isiSaya() {
  const { esc, ik } = X; const d = S.saya;
  if (!d) return '<div class="kosong">Memuat…</div>';
  if (S.mode === 'isi') {
    return `<p class="ket-kartu" style="margin:0 4px">Tahun ajaran ${esc(d.tahun_ajaran)} semester ${esc(d.semester)}. Minta token 5 karakter ke Guru BK untuk mulai mengisi.</p>
    <ul class="daftar-kasus">${d.instrumen.map((m) => `<li><div class="kartu-kasus baris-instrumen" style="--warna:${WARNA[m.kode]}">
      <span class="kepala-kasus"><b><i class="titik-jenis" style="background:${WARNA[m.kode]}"></i>${esc(m.nama)}</b>${m.sudah_semester_ini ? '<span class="lencana-st" style="background:#E6F5EC;color:#145F35">Sudah diisi</span>' : ''}</span>
      <span class="sub">${esc(m.desc)} · ${m.jumlah_butir} butir</span>
      <span class="kaki">${m.sudah_semester_ini ? `<button class="tombol-teks" data-lihat="${esc(m.hasil.hasil_id)}">Lihat hasil ${ik('kananP')}</button>` : `<button class="tombol-utama kecil" data-isi="${esc(m.kode)}">${ik('kunci')}Isi dengan token</button>`}</span>
    </div></li>`).join('')}</ul>`;
  }
  const ada = d.instrumen.filter((m) => m.hasil);
  return ada.length ? `<p class="ket-kartu" style="margin:0 4px">Gambaran potensi berdasarkan asesmen terakhir. Bicarakan dengan Guru BK untuk memahaminya lebih dalam.</p>${ada.map((m) => kartuHasil(m.hasil, true)).join('')}`
    : '<div class="kosong">Belum ada hasil asesmen. Hasil akan tampil setelah asesmen diisi.</div>';
}

function isiToken() {
  const { ik, esc } = X;
  return `<section class="kartu-kontrol form-tumpuk">
    <h3 class="judul-kartu">${ik('kunci')}${esc(S.isian.meta.nama)}</h3>
    <p class="ket-kartu">Masukkan token akses 5 karakter dari Guru BK.</p>
    <input id="aToken" class="input-token" maxlength="5" autocomplete="off" autocapitalize="characters" placeholder="X7K2M">
    <button class="tombol-utama" id="aCekToken" ${S.sibuk ? 'disabled' : ''}>${S.sibuk ? 'Memeriksa…' : 'Mulai mengisi'}</button>
  </section>`;
}

function isiFormulir() {
  const { esc } = X; const f = S.isian; const meta = f.meta; const bank = S.opsi.bankSoal[meta.kode];
  let butir;
  if (meta.tipe === 'pilihan_ganda' || meta.tipe === 'dikotomi') {
    butir = bank.pertanyaan.map((p, i) => `<li class="soal" id="s-${p.id}"><p><b>${i + 1}.</b> ${esc(p.teks)}</p>
      <div class="opsi-soal">${p.opsi.map((o) => `<button type="button" data-jawab="${p.id}" data-nilai="${o.huruf}" aria-pressed="${f.jawaban[p.id] === o.huruf}"><b>${o.huruf}</b>${esc(o.teks)}</button>`).join('')}</div></li>`);
  } else if (meta.tipe === 'checklist') {
    butir = Object.values(bank).flat().map((s, i) => `<li class="soal centang-soal"><label><input type="checkbox" data-centang="${s.id}" ${f.jawaban[s.id] ? 'checked' : ''}><span><b>${i + 1}.</b> ${esc(s.teks)}</span></label></li>`);
  } else {
    butir = Object.values(bank).flat().map((s, i) => `<li class="soal" id="s-${s.id}"><p><b>${i + 1}.</b> ${esc(s.teks)}</p>
      <div class="opsi-soal likert">${S.opsi.skalaLikert.map((l) => `<button type="button" data-jawab="${s.id}" data-nilai="${l.nilai}" aria-pressed="${f.jawaban[s.id] === String(l.nilai)}"><b>${l.nilai}</b>${esc(l.label)}</button>`).join('')}</div></li>`);
  }
  const total = meta.tipe === 'checklist' ? null : butir.length;
  const terjawab = Object.keys(f.jawaban).length;
  return `<p class="ket-kartu" style="margin:0 4px">${meta.tipe === 'checklist' ? (meta.arah === 'masalah' ? 'Centang pernyataan yang sesuai dengan keadaanmu saat ini.' : 'Centang pernyataan yang menggambarkan dirimu.') : 'Pilih satu jawaban yang paling menggambarkan dirimu. Tidak ada jawaban benar atau salah.'}</p>
  <ol class="daftar-soal">${butir.join('')}</ol>
  <div class="bilah-simpan"><span>${total ? `${terjawab} dari ${total} terjawab` : `${Object.values(f.jawaban).filter(Boolean).length} dicentang`}</span>
    <button class="tombol-utama" id="aKirim" ${S.sibuk || (total && terjawab < total) ? 'disabled' : ''}>${S.sibuk ? 'Mengirim…' : 'Kirim jawaban'}</button></div>`;
}

/* ══════════ Staf ══════════ */
async function muatStaf() {
  gambar();
  try {
    if (!S.kelas) S.kelas = (await X.panggil('/api/kasus-opsi')).kelas;
    if (!S.opsi) S.opsi = await X.panggil('/api/asesmen-opsi');
    if (S.tab === 'hasil') S.daftar = await X.panggil(`/api/asesmen-daftar?${new URLSearchParams(S.f)}`);
    if (S.tab === 'token') S.token = (await X.panggil('/api/token-daftar')).token;
    if (S.tab === 'lengkap' && (S.kelasLengkap || S.kelas[0])) {
      S.kelasLengkap ||= S.kelas[0].kelas_id;
      S.lengkap = await X.panggil(`/api/asesmen-kelengkapan?kelas_id=${encodeURIComponent(S.kelasLengkap)}`);
    }
  } catch (e) { galat(e); }
  gambar();
}

function isiStaf() {
  const { esc, ik } = X; const bk = ['koordinator', 'guru_bk'].includes(X.APP.sesi.role); const wali = X.APP.sesi.role === 'wali_kelas';
  const tabs = [['hasil', 'Hasil'], ...(bk ? [['token', 'Token']] : []), ...(bk || wali ? [['lengkap', 'Kelengkapan']] : [])];
  const tab = tabs.length > 1 ? `<div class="tab-dua tab-${tabs.length}">${tabs.map(([id, l]) => `<button aria-selected="${S.tab === id}" data-tab="${id}">${l}</button>`).join('')}</div>` : '';
  if (!S.opsi) return tab + '<div class="kosong">Memuat…</div>';
  if (S.tab === 'token') {
    const t = S.token;
    return `${tab}<section class="kartu-kontrol form-tumpuk"><h3 class="judul-kartu">${ik('kunci')}Buat token baru</h3>
      <label class="pilih">Instrumen<select id="tkInstrumen">${S.opsi.instrumen.map((m) => `<option value="${m.kode}">${esc(m.nama)}</option>`).join('')}</select></label>
      <div class="pilih">Untuk kelas (centang satu atau lebih; satu kode dipakai bersama)
        <div class="kisi-kelas">${S.kelas.map((k) => `<label><input type="checkbox" data-tkkelas="${esc(k.kelas_id)}">${esc(k.nama_kelas)}</label>`).join('')}</div></div>
      <label class="pilih">Berlaku sampai (opsional)<input type="date" id="tkBerlaku" min="${hariIni()}"></label>
      <button class="tombol-utama" id="tkBuat">${ik('kunci')}Buat token</button></section>
      ${!t ? '<div class="kosong">Memuat token…</div>' : !t.length ? '<div class="kosong">Belum ada token.</div>' : `<ul class="daftar-kasus">${t.map((x) => `<li class="kartu-kasus statis">
        <span class="kepala-kasus"><b class="kode-token">${esc(x.kode_token)}</b><span class="lencana-st kat">${esc(x.nama_instrumen)}</span></span>
        <span class="sub">${x.jumlah_siswa} siswa · dipakai ${x.dipakai} kali${x.berlaku_sampai ? ` · berlaku s.d. ${tglPendek(x.berlaku_sampai)}` : ''}${x.kedaluwarsa ? ' · <b style="color:#B4282D">kedaluwarsa</b>' : ''}</span>
        <span class="kaki">${tglPendek(String(x.created_at).slice(0, 10))}${x.pembuat ? ' · ' + esc(x.pembuat) : ''}<button class="tombol-teks bahaya" data-hapus-token="${esc(x.token_id)}">Hapus</button></span>
      </li>`).join('')}</ul>`}`;
  }
  if (S.tab === 'lengkap') {
    const l = S.lengkap;
    return `${tab}<section class="kartu-kontrol"><label class="pilih">Kelas<select id="lkKelas">${S.kelas.map((k) => `<option value="${esc(k.kelas_id)}" ${k.kelas_id === S.kelasLengkap ? 'selected' : ''}>${esc(k.nama_kelas)}</option>`).join('')}</select></label></section>
      ${!l ? '<div class="kosong">Memuat…</div>' : `<div class="info-kecil">${l.instrumen.map((m) => `${esc(m.kode)}: ${l.siswa.filter((s) => s.isi[m.kode]).length}/${l.siswa.length}`).join(' · ')}</div>
      <div class="bungkus-tabel"><table class="tabel-rekap"><thead><tr><th class="kiri">Siswa</th>${l.instrumen.map((m) => `<th title="${esc(m.nama)}" style="color:${WARNA[m.kode]}">${m.kode.slice(2)}</th>`).join('')}</tr></thead>
      <tbody>${l.siswa.map((s) => `<tr><td class="kiri"><b>${esc(s.nama)}</b></td>${l.instrumen.map((m) => `<td>${s.isi[m.kode] ? '<span class="ceklis">✓</span>' : '<span class="kosong-sel">–</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
      <p class="ket-kartu" style="margin:0 4px">${l.instrumen.map((m) => `${m.kode.slice(2)} = ${esc(m.nama)}`).join(', ')}. Semester berjalan.</p>`}`;
  }
  const d = S.daftar;
  return `${tab}<section class="kartu-kontrol">
    <div class="baris-kontrol">
      <label class="pilih">Instrumen<select id="fInstrumen"><option value="">Semua instrumen</option>${S.opsi.instrumen.map((m) => `<option value="${m.kode}" ${S.f.instrumen === m.kode ? 'selected' : ''}>${esc(m.nama)}</option>`).join('')}</select></label>
      ${S.kelas.length > 1 ? `<label class="pilih">Kelas<select id="fKelas"><option value="">Semua kelas</option>${S.kelas.map((k) => `<option value="${esc(k.kelas_id)}" ${S.f.kelas_id === k.kelas_id ? 'selected' : ''}>${esc(k.nama_kelas)}</option>`).join('')}</select></label>` : ''}
    </div>
    <div class="cari-siswa">${ik('cari')}<input id="fCari" placeholder="Cari nama siswa" value="${esc(S.f.cari)}"></div>
  </section>
  ${!d ? '<div class="kosong">Memuat…</div>' : !d.hasil.length ? '<div class="kosong">Belum ada hasil asesmen pada filter ini.</div>' : `<div class="info-kecil">${d.hasil.length} hasil</div>
  <ul class="daftar-kasus">${d.hasil.slice(0, 300).map((h) => `<li><button class="kartu-kasus" data-lihat="${esc(h.hasil_id)}">
    <span class="kepala-kasus"><b>${esc(h.nama_siswa)}</b><span class="lencana-st" style="background:${WARNA[h.instrumen]}22;color:${WARNA[h.instrumen]}">${esc(h.nama_instrumen)}</span></span>
    <span class="sub">${esc(h.interpretasi || '')}</span><span class="kaki">${esc(h.nama_kelas)} · ${tglPendek(h.tanggal_isi)} · ${esc(h.tahun_ajaran)} ${esc(h.semester)}</span>
  </button></li>`).join('')}</ul>${d.hasil.length > 300 ? '<p class="ket-kartu">Menampilkan 300 hasil terbaru. Gunakan filter untuk mempersempit.</p>' : ''}`}`;
}

/* ══════════ Peristiwa ══════════ */
async function lihat(id) {
  S.layar = 'detail'; S.detail = null; gambar();
  try { S.detail = await X.panggil(`/api/asesmen-detail?id=${encodeURIComponent(id)}`); } catch (e) { galat(e); S.layar = 'daftar'; }
  gambar(); window.scrollTo(0, 0);
}
let tunda;
function pasang() {
  const $ = X.$; const on = (sel, ev, fn) => $(sel)?.addEventListener(ev, fn);
  document.querySelectorAll('[data-lihat]').forEach((b) => b.addEventListener('click', () => lihat(b.dataset.lihat)));
  document.querySelectorAll('[data-isi]').forEach((b) => b.addEventListener('click', async () => {
    if (!S.opsi) { try { S.opsi = await X.panggil('/api/asesmen-opsi'); } catch (e) { return galat(e); } }
    S.isian = { meta: S.opsi.instrumen.find((m) => m.kode === b.dataset.isi), jawaban: {}, kode: '' };
    S.layar = 'token'; gambar(); $('#aToken')?.focus();
  }));
  on('#aToken', 'input', (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });
  on('#aCekToken', 'click', async () => {
    const kode = $('#aToken').value.trim();
    if (kode.length !== 5) return X.toast('Token terdiri dari 5 karakter.');
    S.sibuk = true; gambar();
    try { await X.panggil('/api/asesmen-token-cek', { kode, instrumen: S.isian.meta.kode }); S.isian.kode = kode; S.layar = 'isi'; }
    catch (e) { galat(e); }
    S.sibuk = false; gambar(); window.scrollTo(0, 0);
    if (S.layar === 'token') $('#aToken').value = kode;
  });
  document.querySelectorAll('[data-jawab]').forEach((b) => b.addEventListener('click', () => {
    S.isian.jawaban[b.dataset.jawab] = b.dataset.nilai;
    const y = window.scrollY; gambar(); window.scrollTo(0, y);
  }));
  document.querySelectorAll('[data-centang]').forEach((c) => c.addEventListener('change', () => {
    S.isian.jawaban[c.dataset.centang] = c.checked;
    const el = document.querySelector('.bilah-simpan span'); if (el) el.textContent = `${Object.values(S.isian.jawaban).filter(Boolean).length} dicentang`;
  }));
  on('#aKirim', 'click', async () => {
    if (!confirm('Kirim jawaban sekarang? Jawaban tidak bisa diubah setelah dikirim.')) return;
    S.sibuk = true; gambar();
    try {
      const r = await X.panggil('/api/asesmen-kirim', { kode: S.isian.kode, instrumen: S.isian.meta.kode, jawaban: S.isian.jawaban });
      X.toast(r.pesan); S.sibuk = false; S.isian = null; S.detail = r.hasil; S.layar = 'detail';
      S.saya = await X.panggil('/api/asesmen-saya').catch(() => S.saya); gambar(); window.scrollTo(0, 0);
    } catch (e) { S.sibuk = false; gambar(); galat(e); }
  });
  on('#aHapusHasil', 'click', async () => {
    if (!confirm('Hapus hasil ini? Siswa dapat mengisi ulang dengan token.')) return;
    try { const r = await X.panggil('/api/asesmen-hapus', { id: S.detail.hasil_id }); X.toast(r.pesan); S.layar = 'daftar'; muatStaf(); } catch (e) { galat(e); }
  });
  // staf
  document.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { S.tab = b.dataset.tab; muatStaf(); }));
  on('#fInstrumen', 'change', (e) => { S.f.instrumen = e.target.value; muatStaf(); });
  on('#fKelas', 'change', (e) => { S.f.kelas_id = e.target.value; muatStaf(); });
  on('#fCari', 'input', (e) => { clearTimeout(tunda); tunda = setTimeout(() => { S.f.cari = e.target.value; muatStaf().then(() => { const i = $('#fCari'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }); }, 400); });
  on('#lkKelas', 'change', (e) => { S.kelasLengkap = e.target.value; muatStaf(); });
  on('#tkBuat', 'click', async () => {
    const kelas_ids = [...document.querySelectorAll('[data-tkkelas]:checked')].map((c) => c.dataset.tkkelas);
    if (!kelas_ids.length) return X.toast('Pilih minimal satu kelas.');
    try {
      const r = await X.panggil('/api/token-buat', { instrumen: $('#tkInstrumen').value, target: 'kelas', kelas_ids, berlaku_sampai: $('#tkBerlaku').value });
      alert(`${r.pesan}\n\nBagikan kode ${r.kode_token} kepada siswa. Setiap siswa hanya bisa mengisi satu kali per semester.`);
      muatStaf();
    } catch (e) { galat(e); }
  });
  document.querySelectorAll('[data-hapus-token]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm('Hapus token ini? Siswa tidak bisa lagi memakainya.')) return;
    try { const r = await X.panggil('/api/token-hapus', { id: b.dataset.hapusToken }); X.toast(r.pesan); muatStaf(); } catch (e) { galat(e); }
  }));
}
