/* Modul Layanan BK — Jurnal Harian (Lampiran 33), RPL, Laporan Pelaksanaan Layanan; cetak F4. */
import { cetakDokumen, kopSurat, tandaTangan, tglCetak, tabelLabel, esc as escC } from './cetak.js';

const DARI_MENU = { 'Jurnal Harian': 'jurnal', 'RPL': 'rpl', 'Laporan Layanan': 'laporan' };
const JUDUL = { jurnal: 'Jurnal Harian', rpl: 'RPL', laporan: 'Laporan Layanan' };
const PALET = ['#5B4BD6', '#0C8794', '#C0561D', '#5C951F', '#A33A5B', '#1668C2', '#B45309', '#0E7A62', '#7C3AED', '#C0392B'];
const warnaJenis = (t) => { let h = 0; for (const c of String(t || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0; return PALET[h % PALET.length]; };

let X;
const S = {};

const hariIni = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Makassar' }).format(new Date());
const sekarang = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Makassar', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
function sebulanLalu() {
  const [y, m, d] = hariIni().split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 2, 1));
  t.setUTCDate(Math.min(d, new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate()));
  return t.toISOString().slice(0, 10);
}
const tglPendek = (iso) => { const [y, m, d] = String(iso || '').split('-'); return d ? `${d}/${m}/${y}` : '–'; };
const galat = (e) => { if (e.message !== 'SESI_HABIS') X.toast(e.message); };
const koor = () => X.APP.sesi.role === 'koordinator';

export async function buka(konteks) {
  X = konteks;
  for (const k of Object.keys(S)) delete S[k];
  Object.assign(S, {
    bagian: DARI_MENU[X.menu] || 'jurnal', layar: 'daftar', opsi: null, daftar: null, detail: null, form: null, sibuk: false,
    f: { dari: sebulanLalu(), sampai: hariIni(), jenis: '', user_id: '', status: '', kelas_id: '' },
    sasaran: { tipe: 'siswa', pilih: [], hasil: [], cari: '' }, rplPilihan: []
  });
  if (!['koordinator', 'guru_bk'].includes(X.APP.sesi.role)) {
    gambarKerangka('<div class="kosong">Layanan BK diisi oleh Guru BK dan Koordinator BK. Gunakan Alih peran bila Anda memiliki peran tersebut.</div>');
    return;
  }
  gambar();
  try { S.opsi = await X.panggil('/api/layanan-opsi'); } catch (e) { galat(e); }
  muatDaftar();
}

/* ══════════ Kerangka ══════════ */
function gambarKerangka(isi, judul = JUDUL[S.bagian]) {
  const { ik } = X;
  X.$('#app').innerHTML = `
  <main class="halaman">
    <header class="appbar">
      <button class="tombol-kaca" id="lKembali" aria-label="Kembali">${ik('kiriP')}</button>
      <h1>${X.esc(judul)}</h1><span class="ruang"></span>
    </header>
    <div class="isi-halaman">${isi}</div>
  </main>`;
  X.$('#lKembali').addEventListener('click', () => {
    if (S.layar === 'form' && S.detail) { S.layar = 'detail'; gambar(); return; }
    if (S.layar !== 'daftar') { S.layar = 'daftar'; S.detail = null; muatDaftar(); return; }
    X.kembali();
  });
}

function gambar() {
  const n = { jurnal: 'jurnal', rpl: 'RPL', laporan: 'laporan' }[S.bagian];
  let isi, judul;
  if (S.layar === 'form') { isi = S.bagian === 'jurnal' ? formJurnal() : S.bagian === 'rpl' ? formRpl() : formLaporan(); judul = (S.form?.id ? 'Ubah ' : 'Catat ') + n; }
  else if (S.layar === 'detail') { isi = isiDetail(); judul = `Detail ${n}`; }
  else isi = isiDaftar();
  gambarKerangka(isi, judul);
  pasang();
}

/* ══════════ Daftar ══════════ */
async function muatDaftar() {
  S.daftar = null; gambar();
  const f = S.f; const q = (o) => new URLSearchParams(o);
  try {
    if (S.bagian === 'jurnal') S.daftar = (await X.panggil(`/api/jurnal-daftar?${q({ dari: f.dari, sampai: f.sampai, jenis: f.jenis, user_id: f.user_id })}`)).jurnal;
    if (S.bagian === 'rpl') S.daftar = (await X.panggil(`/api/rpl-daftar?${q({ dari: f.dari, sampai: f.sampai, jenis: f.jenis, user_id: f.user_id, status: f.status })}`)).rpl;
    if (S.bagian === 'laporan') S.daftar = (await X.panggil(`/api/laporan-layanan-daftar?${q({ dari: f.dari, sampai: f.sampai, jenis: f.jenis, user_id: f.user_id, kelas_id: f.kelas_id })}`)).laporan;
  } catch (e) { galat(e); S.daftar = []; }
  gambar();
}

function kartuFilter() {
  const { esc, ik } = X; const o = S.opsi || {}; const f = S.f;
  return `
  <section class="kartu-kontrol">
    <div class="baris-kontrol">
      <label class="pilih">Dari tanggal<input type="date" id="fDari" value="${f.dari}"></label>
      <label class="pilih">Sampai tanggal<input type="date" id="fSampai" value="${f.sampai}"></label>
    </div>
    <div class="baris-kontrol">
      <label class="pilih">Jenis layanan<select id="fJenis"><option value="">Semua jenis</option>${(o.jenis || []).map((j) => `<option ${f.jenis === j ? 'selected' : ''}>${esc(j)}</option>`).join('')}</select></label>
      ${koor() ? `<label class="pilih">Guru BK<select id="fGuru"><option value="">Semua Guru BK</option>${(o.guru || []).map((g) => `<option value="${esc(g.user_id)}" ${f.user_id === g.user_id ? 'selected' : ''}>${esc(g.nama)}</option>`).join('')}</select></label>`
        : S.bagian === 'rpl' ? `<label class="pilih">Status<select id="fStatus"><option value="">Semua</option><option value="draft" ${f.status === 'draft' ? 'selected' : ''}>Draf</option><option value="final" ${f.status === 'final' ? 'selected' : ''}>Final</option></select></label>` : ''}
    </div>
    ${S.bagian === 'jurnal' ? `<button class="tombol-kedua" id="lCetakRekap">${ik('print')}Cetak rekap jurnal (F4)</button>` : ''}
  </section>`;
}

function isiDaftar() {
  const { esc, ik } = X; const d = S.daftar; const b = S.bagian;
  const tombol = `<button class="tombol-utama" id="lBaru">${ik(b === 'jurnal' ? 'book' : b === 'rpl' ? 'clip' : 'file')}${b === 'jurnal' ? 'Catat kegiatan' : b === 'rpl' ? 'Buat RPL' : 'Buat laporan layanan'}</button>`;
  let isi;
  if (!d) isi = '<div class="kosong">Memuat…</div>';
  else if (!d.length) isi = `<div class="kosong">Belum ada ${b === 'rpl' ? 'RPL' : b} pada rentang ini.</div>`;
  else isi = `<ul class="daftar-kasus">${d.map((x) => {
    const id = x.jurnal_id || x.rpl_id || x.laporan_id;
    const tgl = x.tanggal || x.tanggal_rencana || x.tanggal_pelaksanaan;
    const judul = b === 'jurnal' ? x.jenis_layanan : x.topik;
    const sub = b === 'jurnal' ? `${x.sasaran || '-'}${x.topik ? ' · ' + x.topik : ''}` : `${x.jenis_layanan} · ${x.bidang_layanan}${x.nama_kelas || x.sasaran_kelas ? ' · ' + (x.nama_kelas || x.sasaran_kelas) : ''}`;
    const kanan = b === 'rpl' ? `<span class="lencana-st" style="background:${x.status === 'final' ? '#E6F5EC' : '#EEF1F6'};color:${x.status === 'final' ? '#145F35' : '#3B4A63'}">${x.status === 'final' ? 'Final' : 'Draf'}</span>` : `<span class="lencana-st kat">${esc(x.bidang_layanan)}</span>`;
    return `<li><button class="kartu-kasus" data-buka="${esc(id)}">
      <span class="kepala-kasus"><b><i class="titik-jenis" style="background:${warnaJenis(x.jenis_layanan)}"></i>${esc(judul)}</b>${kanan}</span>
      <span class="sub">${esc(sub)}</span>
      <span class="kaki">${tglPendek(tgl)}${x.waktu_mulai ? ' · ' + esc(x.waktu_mulai) + (x.waktu_selesai ? '–' + esc(x.waktu_selesai) : '') : ''}${b === 'rpl' ? ' · ' + esc(x.kode_rpl) : ''}${koor() && x.nama_guru ? ' · ' + esc(x.nama_guru) : ''}</span>
    </button></li>`;
  }).join('')}</ul>`;
  return `${tombol}${kartuFilter()}${d ? `<div class="info-kecil">${d.length} ${b === 'rpl' ? 'RPL' : b === 'jurnal' ? 'kegiatan' : 'laporan'}</div>` : ''}${isi}`;
}

/* ══════════ Detail ══════════ */
async function bukaDetail(id) {
  S.layar = 'detail'; S.detail = null; gambar();
  const jalur = { jurnal: 'jurnal-detail', rpl: 'rpl-detail', laporan: 'laporan-layanan-detail' }[S.bagian];
  try { S.detail = await X.panggil(`/api/${jalur}?id=${encodeURIComponent(id)}`); } catch (e) { galat(e); S.layar = 'daftar'; }
  gambar(); window.scrollTo(0, 0);
}
const baris = (l, v) => (v ? `<div class="baris-data"><span>${l}</span><b>${X.esc(v)}</b></div>` : '');
const blok = (l, v) => (v ? `<div class="blok-teks"><span>${l}</span><p>${X.esc(v)}</p></div>` : '');

function isiDetail() {
  const { esc, ik } = X; const d = S.detail; const b = S.bagian;
  if (!d) return '<div class="kosong">Memuat…</div>';
  let isi;
  if (b === 'jurnal') {
    isi = `<div class="kepala-kasus"><h2 class="judul-detail">${esc(d.jenis_layanan)}</h2><span class="lencana-st kat">${esc(d.bidang_layanan)}</span></div>
      ${baris('Tanggal', `${tglPendek(d.tanggal)}${d.waktu_mulai ? ' · ' + d.waktu_mulai + (d.waktu_selesai ? '–' + d.waktu_selesai : '') : ''}`)}
      ${baris('Sasaran', d.sasaran)}${baris('Kelas terkait', d.nama_kelas)}${baris('Topik', d.topik)}${koor() ? baris('Guru BK', d.nama_guru) : ''}
      ${blok('Uraian kegiatan', d.uraian_kegiatan)}${blok('Hasil dicapai', d.hasil_dicapai)}${blok('Hambatan', d.hambatan)}${blok('Tindak lanjut', d.tindak_lanjut)}`;
  } else if (b === 'rpl') {
    isi = `<div class="kepala-kasus"><h2 class="judul-detail">${esc(d.topik)}</h2><span class="lencana-st" style="background:${d.status === 'final' ? '#E6F5EC' : '#EEF1F6'};color:${d.status === 'final' ? '#145F35' : '#3B4A63'}">${d.status === 'final' ? 'Final' : 'Draf'}</span></div>
      ${baris('Kode RPL', d.kode_rpl)}${baris('Jenis layanan', d.jenis_layanan)}${baris('Komponen', d.komponen_layanan)}${baris('Bidang', d.bidang_layanan)}
      ${baris('Sasaran', d.sasaran_kelas)}${baris('Tanggal rencana', tglPendek(d.tanggal_rencana))}${baris('Alokasi waktu', d.alokasi_waktu)}
      ${baris('Metode', d.metode)}${baris('Media', d.media)}${baris('Tahun ajaran', [d.tahun_ajaran, d.semester].filter(Boolean).join(' · '))}${koor() ? baris('Guru BK', d.nama_guru) : ''}
      ${blok('Tujuan umum', d.tujuan_umum)}${blok('Tujuan khusus', d.tujuan_khusus)}${blok('Materi', d.materi)}${blok('Langkah kegiatan', d.langkah_kegiatan)}
      ${blok('Evaluasi proses', d.evaluasi_proses)}${blok('Evaluasi hasil', d.evaluasi_hasil)}${blok('Sumber', d.sumber)}`;
  } else {
    isi = `<div class="kepala-kasus"><h2 class="judul-detail">${esc(d.topik)}</h2><span class="lencana-st kat">${esc(d.bidang_layanan)}</span></div>
      ${baris('Jenis layanan', d.jenis_layanan)}${baris('Tanggal pelaksanaan', tglPendek(d.tanggal_pelaksanaan))}${baris('Kelas', d.nama_kelas)}
      ${baris('Jumlah peserta', d.jumlah_peserta)}${baris('Rujukan RPL', d.kode_rpl ? `${d.kode_rpl} — ${d.topik_rpl}` : 'Tanpa RPL')}${koor() ? baris('Guru BK', d.nama_guru) : ''}
      ${blok('Deskripsi kegiatan', d.deskripsi_kegiatan)}${blok('Hasil', d.hasil)}${blok('Evaluasi proses', d.evaluasi_proses)}${blok('Evaluasi hasil', d.evaluasi_hasil)}${blok('Tindak lanjut', d.tindak_lanjut)}`;
  }
  return `<section class="kartu-kontrol">${isi}</section>
  <section class="kartu-kontrol aksi-akun">
    ${b !== 'jurnal' ? `<button class="tombol-utama" id="lCetak">${ik('print')}Cetak (F4)</button>` : ''}
    ${b === 'rpl' ? `<button class="tombol-kedua" id="lFinal">${ik('ok')}${d.status === 'final' ? 'Kembalikan ke draf' : 'Finalisasi RPL'}</button>` : ''}
    <button class="tombol-kedua" id="lUbah">${ik('note')}Ubah</button>
    <button class="tombol-kedua bahaya" id="lHapus">Hapus</button>
  </section>`;
}

/* ══════════ Form ══════════ */
const opsiSel = (daftar, nilai) => (daftar || []).map((x) => `<option ${x === nilai ? 'selected' : ''}>${X.esc(x)}</option>`).join('');
function pilihGuru(nilai) {
  if (!koor()) return '';
  return `<label class="pilih atas-nama">Dicatat atas nama<select data-f="user_id">${(S.opsi?.guru || []).map((g) => `<option value="${X.esc(g.user_id)}" ${g.user_id === nilai ? 'selected' : ''}>${X.esc(g.nama)}</option>`).join('')}</select></label>`;
}
const isian = (nama, label, nilai, attr = '') => `<label class="pilih">${label}<input data-f="${nama}" value="${X.esc(nilai || '')}" ${attr}></label>`;
const area = (nama, label, nilai, baris = 3) => `<label class="pilih">${label}<textarea data-f="${nama}" rows="${baris}">${X.esc(nilai || '')}</textarea></label>`;

function bukaForm(d) {
  const me = X.APP.sesi;
  const b = S.bagian;
  if (b === 'jurnal') {
    S.form = d ? { ...d, id: d.jurnal_id } : { tanggal: hariIni(), waktu_mulai: sekarang(), waktu_selesai: '', jenis_layanan: 'Konseling Individual', bidang_layanan: 'Pribadi', kelas_id: '', topik: '', uraian_kegiatan: '', hasil_dicapai: '', hambatan: '', tindak_lanjut: '' };
    S.sasaran = {
      tipe: d?.sasaran_tipe === 'kelas' ? 'kelas' : 'siswa', hasil: [], cari: '',
      pilih: (d?.sasaran_pilihan || []).map((x) => ({ id: x.id, nama: x.nama, ket: x.nama_kelas || '' }))
    };
  } else if (b === 'rpl') {
    S.form = d ? { ...d, id: d.rpl_id } : { kode_rpl: '', tanggal_rencana: hariIni(), jenis_layanan: 'Layanan Klasikal', bidang_layanan: 'Pribadi', komponen_layanan: 'Layanan Dasar' };
  } else {
    S.form = d ? { ...d, id: d.laporan_id } : { tanggal_pelaksanaan: hariIni(), jenis_layanan: 'Layanan Klasikal', bidang_layanan: 'Pribadi', rpl_id: '', kelas_id: '' };
    muatRplPilihan(S.form.user_id || me.user_id);
  }
  S.form.user_id = S.form.user_id || me.user_id;
  S.layar = 'form'; gambar(); window.scrollTo(0, 0);
}

function pemilihSasaran() {
  const { esc, ik } = X; const s = S.sasaran; const o = S.opsi || {};
  const kelasTampil = (o.kelas || []).filter((k) => !s.cari || k.nama_kelas.toLowerCase().includes(s.cari.toLowerCase()))
    .sort((a, b) => Number(b.binaan) - Number(a.binaan));
  return `
  <div class="pilih">Sasaran layanan
    <div class="tab-dua kecil"><button type="button" aria-selected="${s.tipe === 'siswa'}" data-tipe="siswa">Siswa</button><button type="button" aria-selected="${s.tipe === 'kelas'}" data-tipe="kelas">Kelas</button></div>
    ${s.pilih.length ? `<div class="cip-siswa">${s.pilih.map((x) => `<span>${esc(x.nama)}${x.ket ? `<small>${esc(x.ket)}</small>` : ''}<button type="button" data-lepas="${esc(x.id)}" aria-label="Hapus ${esc(x.nama)}">×</button></span>`).join('')}</div>` : (S.form.id && S.form.sasaran && !S.form.sasaran_ids ? `<p class="ket-kartu">Sasaran lama: ${esc(S.form.sasaran)} — biarkan kosong untuk mempertahankan.</p>` : '')}
    <div class="cari-siswa">${ik('cari')}<input id="lCariSasaran" placeholder="${s.tipe === 'siswa' ? 'Ketik nama atau NISN siswa (min. 2 huruf)' : 'Saring nama kelas'}" value="${esc(s.cari)}" autocomplete="off"></div>
    ${s.tipe === 'siswa' ? (s.hasil.length ? `<ul class="hasil-cari">${s.hasil.map((x) => `<li><button type="button" data-pilih="${esc(x.siswa_id)}"><b>${esc(x.nama)}</b><small>${esc(x.nama_kelas)}${x.nisn ? ' · ' + esc(x.nisn) : ''}</small></button></li>`).join('')}</ul>` : '')
      : `<div class="kisi-kelas">${kelasTampil.map((k) => `<label class="${k.binaan ? 'binaan' : ''}"><input type="checkbox" data-kelas="${esc(k.kelas_id)}" ${s.pilih.some((x) => x.id === k.kelas_id) ? 'checked' : ''}>${esc(k.nama_kelas)}</label>`).join('')}</div>
        <div class="info-kecil"><span>${s.pilih.length} kelas dipilih</span><button type="button" class="tombol-teks" id="lSemuaKelas">Pilih semua yang tampil</button></div>`}
  </div>`;
}

function formJurnal() {
  const { ik } = X; const f = S.form; const o = S.opsi || {};
  return `<section class="kartu-kontrol form-tumpuk">
    <p class="ket-kartu">Format mengikuti Lampiran 33 POP BK 2016.</p>
    ${pilihGuru(f.user_id)}
    <div class="baris-kontrol">
      <label class="pilih">Tanggal<input type="date" data-f="tanggal" value="${f.tanggal}" max="${hariIni()}"></label>
      <label class="pilih">Kelas terkait (opsional)<select data-f="kelas_id"><option value="">—</option>${(o.kelas || []).map((k) => `<option value="${X.esc(k.kelas_id)}" ${k.kelas_id === f.kelas_id ? 'selected' : ''}>${X.esc(k.nama_kelas)}</option>`).join('')}</select></label>
    </div>
    <div class="baris-kontrol">
      <label class="pilih">Jam mulai<input type="time" data-f="waktu_mulai" value="${f.waktu_mulai || ''}"></label>
      <label class="pilih">Jam selesai<input type="time" data-f="waktu_selesai" value="${f.waktu_selesai || ''}"></label>
    </div>
    <div class="baris-kontrol">
      <label class="pilih">Jenis layanan<select data-f="jenis_layanan">${opsiSel(o.jenis, f.jenis_layanan)}</select></label>
      <label class="pilih">Bidang layanan<select data-f="bidang_layanan">${opsiSel(o.bidang, f.bidang_layanan)}</select></label>
    </div>
    ${pemilihSasaran()}
    ${isian('topik', 'Topik (opsional)', f.topik, 'list="dlTopik" maxlength="300"')}
    <datalist id="dlTopik">${(o.topik || []).map((t) => `<option value="${X.esc(t.judul)}">`).join('')}</datalist>
    ${area('uraian_kegiatan', 'Uraian kegiatan', f.uraian_kegiatan, 4)}${area('hasil_dicapai', 'Hasil dicapai', f.hasil_dicapai)}
    ${area('hambatan', 'Hambatan (opsional)', f.hambatan, 2)}${area('tindak_lanjut', 'Tindak lanjut (opsional)', f.tindak_lanjut, 2)}
    <button class="tombol-utama" id="lSimpan" ${S.sibuk ? 'disabled' : ''}>${ik('ok')}${S.sibuk ? 'Menyimpan…' : 'Simpan jurnal'}</button>
  </section>`;
}

function formRpl() {
  const { ik } = X; const f = S.form; const o = S.opsi || {};
  return `<section class="kartu-kontrol form-tumpuk">
    ${pilihGuru(f.user_id)}
    <div class="baris-kontrol">${isian('kode_rpl', 'Kode RPL (opsional)', f.kode_rpl, 'maxlength="60" placeholder="otomatis bila kosong"')}
      <label class="pilih">Tanggal rencana<input type="date" data-f="tanggal_rencana" value="${f.tanggal_rencana || ''}"></label></div>
    <div class="baris-kontrol">
      <label class="pilih">Jenis layanan<select data-f="jenis_layanan">${opsiSel(o.jenis, f.jenis_layanan)}</select></label>
      <label class="pilih">Komponen<select data-f="komponen_layanan">${opsiSel(o.komponen, f.komponen_layanan)}</select></label>
    </div>
    <div class="baris-kontrol">
      <label class="pilih">Bidang<select data-f="bidang_layanan">${opsiSel(o.bidang, f.bidang_layanan)}</select></label>
      ${isian('sasaran_kelas', 'Sasaran / kelas', f.sasaran_kelas, 'maxlength="200" placeholder="mis. VIII-2"')}
    </div>
    ${isian('topik', 'Topik / materi', f.topik, 'list="dlTopik" maxlength="300"')}
    <datalist id="dlTopik">${(o.topik || []).map((t) => `<option value="${X.esc(t.judul)}">`).join('')}</datalist>
    <div class="baris-kontrol">${isian('metode', 'Metode', f.metode, 'list="dlMetode"')}${isian('media', 'Media', f.media, 'list="dlMedia"')}</div>
    <datalist id="dlMetode">${(o.metode || []).map((m) => `<option value="${X.esc(m)}">`).join('')}</datalist>
    <datalist id="dlMedia">${(o.media || []).map((m) => `<option value="${X.esc(m)}">`).join('')}</datalist>
    <div class="baris-kontrol">${isian('alokasi_waktu', 'Alokasi waktu', f.alokasi_waktu, 'placeholder="mis. 1 × 40 menit"')}${isian('sumber', 'Sumber', f.sumber)}</div>
    ${area('tujuan_umum', 'Tujuan umum', f.tujuan_umum)}${area('tujuan_khusus', 'Tujuan khusus', f.tujuan_khusus)}
    ${area('materi', 'Materi', f.materi)}${area('langkah_kegiatan', 'Langkah kegiatan', f.langkah_kegiatan, 5)}
    ${area('evaluasi_proses', 'Evaluasi proses', f.evaluasi_proses, 2)}${area('evaluasi_hasil', 'Evaluasi hasil', f.evaluasi_hasil, 2)}
    <button class="tombol-utama" id="lSimpan" ${S.sibuk ? 'disabled' : ''}>${ik('ok')}${S.sibuk ? 'Menyimpan…' : 'Simpan RPL'}</button>
  </section>`;
}

async function muatRplPilihan(uid) {
  try { S.rplPilihan = (await X.panggil(`/api/rpl-pilihan?user_id=${encodeURIComponent(uid || '')}`)).rpl; if (S.layar === 'form') { simpanIsian(); gambar(); } } catch (e) { galat(e); }
}

function formLaporan() {
  const { esc, ik } = X; const f = S.form; const o = S.opsi || {};
  return `<section class="kartu-kontrol form-tumpuk">
    ${pilihGuru(f.user_id)}
    <label class="pilih">Rujukan RPL<select data-f="rpl_id" id="lRpl"><option value="">Tanpa RPL (layanan insidental)</option>${S.rplPilihan.map((r) => `<option value="${esc(r.rpl_id)}" ${r.rpl_id === f.rpl_id ? 'selected' : ''}>${esc(r.kode_rpl)} — ${esc(r.topik)}</option>`).join('')}</select></label>
    <div class="baris-kontrol">
      <label class="pilih">Tanggal pelaksanaan<input type="date" data-f="tanggal_pelaksanaan" value="${f.tanggal_pelaksanaan || ''}" max="${hariIni()}"></label>
      <label class="pilih">Kelas<select data-f="kelas_id"><option value="">—</option>${(o.kelas || []).map((k) => `<option value="${esc(k.kelas_id)}" ${k.kelas_id === f.kelas_id ? 'selected' : ''}>${esc(k.nama_kelas)}</option>`).join('')}</select></label>
    </div>
    <div class="baris-kontrol">
      <label class="pilih">Jenis layanan<select data-f="jenis_layanan">${opsiSel(o.jenis, f.jenis_layanan)}</select></label>
      <label class="pilih">Bidang<select data-f="bidang_layanan">${opsiSel(o.bidang, f.bidang_layanan)}</select></label>
    </div>
    <div class="baris-kontrol">${isian('topik', 'Topik', f.topik, 'list="dlTopik" maxlength="300"')}${isian('jumlah_peserta', 'Jumlah peserta', f.jumlah_peserta, 'inputmode="numeric" maxlength="6"')}</div>
    <datalist id="dlTopik">${(o.topik || []).map((t) => `<option value="${esc(t.judul)}">`).join('')}</datalist>
    ${area('deskripsi_kegiatan', 'Deskripsi kegiatan', f.deskripsi_kegiatan, 4)}${area('hasil', 'Hasil', f.hasil)}
    ${area('evaluasi_proses', 'Evaluasi proses', f.evaluasi_proses, 2)}${area('evaluasi_hasil', 'Evaluasi hasil', f.evaluasi_hasil, 2)}${area('tindak_lanjut', 'Tindak lanjut', f.tindak_lanjut, 2)}
    <button class="tombol-utama" id="lSimpan" ${S.sibuk ? 'disabled' : ''}>${ik('ok')}${S.sibuk ? 'Menyimpan…' : 'Simpan laporan'}</button>
  </section>`;
}

function simpanIsian() {
  document.querySelectorAll('[data-f]').forEach((el) => { S.form[el.dataset.f] = el.value; });
}

async function simpan() {
  simpanIsian();
  const f = S.form; const b = S.bagian;
  let jalur, data;
  if (b === 'jurnal') {
    if (!f.uraian_kegiatan.trim()) return X.toast('Uraian kegiatan wajib diisi.');
    if (!S.sasaran.pilih.length && !(f.id && f.sasaran && !f.sasaran_ids)) return X.toast('Pilih sasaran layanan (siswa atau kelas).');
    jalur = '/api/jurnal-simpan';
    data = { ...f, jurnal_id: f.id || '', sasaran_tipe: S.sasaran.tipe, sasaran_ids: S.sasaran.pilih.map((x) => x.id) };
  } else if (b === 'rpl') {
    if (!String(f.topik || '').trim() || !String(f.tujuan_umum || '').trim()) return X.toast('Topik dan tujuan umum wajib diisi.');
    jalur = '/api/rpl-simpan'; data = { ...f, rpl_id: f.id || '' };
  } else {
    if (!String(f.topik || '').trim() || !String(f.deskripsi_kegiatan || '').trim()) return X.toast('Topik dan deskripsi kegiatan wajib diisi.');
    jalur = '/api/laporan-layanan-simpan'; data = { ...f, laporan_id: f.id || '' };
  }
  for (const k of ['sasaran_pilihan', 'kop', 'ttd', 'nama_guru', 'nama_kelas', 'bisa_ubah']) delete data[k];
  S.sibuk = true; gambar();
  try {
    const r = await X.panggil(jalur, data);
    X.toast(r.pesan); S.sibuk = false;
    await bukaDetail(r.jurnal_id || r.rpl_id || r.laporan_id);
  } catch (e) { S.sibuk = false; gambar(); galat(e); }
}

async function hapusIni() {
  const d = S.detail; const b = S.bagian;
  if (!confirm(`Hapus ${b === 'rpl' ? 'RPL' : b} ini? Tindakan ini tidak bisa dibatalkan.`)) return;
  const jalur = { jurnal: 'jurnal-hapus', rpl: 'rpl-hapus', laporan: 'laporan-layanan-hapus' }[b];
  try {
    const r = await X.panggil(`/api/${jalur}`, { id: d.jurnal_id || d.rpl_id || d.laporan_id });
    X.toast(r.pesan); S.layar = 'daftar'; S.detail = null; muatDaftar();
  } catch (e) { galat(e); }
}

/* ══════════ Cetak ══════════ */
async function cetakRekapJurnal() {
  const f = S.f;
  if (koor() && !f.user_id) return X.toast('Pilih Guru BK pada filter terlebih dahulu.');
  if (!f.dari || !f.sampai) return X.toast('Pilih rentang tanggal terlebih dahulu.');
  try {
    const r = await X.panggil(`/api/jurnal-cetak?${new URLSearchParams({ dari: f.dari, sampai: f.sampai, user_id: f.user_id })}`);
    const e = escC;
    const html = `${kopSurat(r.kop)}
      <div class="ck-judul">Jurnal Harian Bimbingan dan Konseling</div>
      <div class="ck-subjudul">Periode ${tglCetak(r.dari)} s.d. ${tglCetak(r.sampai)}</div>
      <table class="ck-info"><tr><td>Nama Guru BK</td><td>:</td><td>${e(r.guru.nama)}</td></tr><tr><td>NIP</td><td>:</td><td>${e(r.guru.nip || '-')}</td></tr>
        <tr><td>Tahun Ajaran</td><td>:</td><td>${e(r.tahun_ajaran)} · Semester ${e(r.semester)}</td></tr></table>
      <table class="ck-tabel">
        <colgroup><col style="width:4%"><col style="width:10%"><col style="width:14%"><col style="width:16%"><col style="width:30%"><col style="width:26%"></colgroup>
        <thead><tr><th>No</th><th>Tanggal</th><th>Jenis Layanan</th><th>Sasaran</th><th>Uraian Kegiatan</th><th>Hasil Dicapai</th></tr></thead>
        <tbody>${r.jurnal.map((j, i) => `<tr><td class="t atas">${i + 1}</td><td class="t atas">${tglPendek(j.tanggal)}${j.waktu_mulai ? `<br>${e(j.waktu_mulai)}${j.waktu_selesai ? '–' + e(j.waktu_selesai) : ''}` : ''}</td>
          <td class="atas">${e(j.jenis_layanan)}<br>(${e(j.bidang_layanan)})</td><td class="atas">${e(j.sasaran || '-')}</td>
          <td class="atas">${j.topik ? `<b>${e(j.topik)}</b><br>` : ''}${e(j.uraian_kegiatan || '-')}</td><td class="atas">${e(j.hasil_dicapai || '-')}</td></tr>`).join('')}</tbody>
      </table>
      <div class="ck-catatan">Mengacu Lampiran 33 POP BK 2016. Jumlah kegiatan: ${r.jurnal.length}.</div>
      ${tandaTangan(r.ttd)}`;
    await cetakDokumen(html, `Jurnal Harian BK ${r.guru.nama} ${tglPendek(r.dari)}-${tglPendek(r.sampai)}`.replace(/\//g, '.'), { lanskap: true });
  } catch (e) { galat(e); }
}

async function cetakItem() {
  const d = S.detail; const b = S.bagian;
  const html = b === 'rpl' ? `${kopSurat(d.kop)}
    <div class="ck-judul">Rencana Pelaksanaan Layanan (RPL)</div>
    <div class="ck-subjudul">${escC(d.jenis_layanan)} · Tahun Ajaran ${escC(d.tahun_ajaran)} Semester ${escC(d.semester)}</div>
    ${tabelLabel([['Kode RPL', d.kode_rpl], ['Komponen layanan', d.komponen_layanan], ['Bidang layanan', d.bidang_layanan], ['Topik / materi', d.topik],
      ['Sasaran', d.sasaran_kelas], ['Tanggal rencana', tglCetak(d.tanggal_rencana)], ['Alokasi waktu', d.alokasi_waktu], ['Metode', d.metode], ['Media', d.media],
      ['Tujuan umum', d.tujuan_umum], ['Tujuan khusus', d.tujuan_khusus], ['Materi', d.materi], ['Langkah kegiatan', d.langkah_kegiatan],
      ['Evaluasi proses', d.evaluasi_proses], ['Evaluasi hasil', d.evaluasi_hasil], ['Sumber', d.sumber]])}
    ${tandaTangan(d.ttd)}` : `${kopSurat(d.kop)}
    <div class="ck-judul">Laporan Pelaksanaan Layanan</div>
    <div class="ck-subjudul">${escC(d.jenis_layanan)} · Bidang ${escC(d.bidang_layanan)}</div>
    ${tabelLabel([['Topik', d.topik], ['Tanggal pelaksanaan', tglCetak(d.tanggal_pelaksanaan)], ['Kelas', d.nama_kelas], ['Jumlah peserta', d.jumlah_peserta],
      ['Rujukan RPL', d.kode_rpl ? `${d.kode_rpl} — ${d.topik_rpl}` : 'Tanpa RPL'], ['Deskripsi kegiatan', d.deskripsi_kegiatan], ['Hasil', d.hasil],
      ['Evaluasi proses', d.evaluasi_proses], ['Evaluasi hasil', d.evaluasi_hasil], ['Tindak lanjut', d.tindak_lanjut]])}
    ${tandaTangan(d.ttd)}`;
  await cetakDokumen(html, `${b === 'rpl' ? 'RPL ' + d.kode_rpl : 'Laporan Layanan ' + tglPendek(d.tanggal_pelaksanaan)} ${d.topik}`.replace(/[/\\:*?"<>|]/g, '.').slice(0, 120));
}

/* ══════════ Peristiwa ══════════ */
let tunda;
function pasang() {
  const $ = X.$;
  const on = (sel, ev, fn) => $(sel)?.addEventListener(ev, fn);
  const ubahF = (k, v) => { S.f[k] = v; muatDaftar(); };
  on('#fDari', 'change', (e) => ubahF('dari', e.target.value));
  on('#fSampai', 'change', (e) => ubahF('sampai', e.target.value));
  on('#fJenis', 'change', (e) => ubahF('jenis', e.target.value));
  on('#fGuru', 'change', (e) => ubahF('user_id', e.target.value));
  on('#fStatus', 'change', (e) => ubahF('status', e.target.value));
  on('#lCetakRekap', 'click', cetakRekapJurnal);
  on('#lBaru', 'click', () => bukaForm(null));
  document.querySelectorAll('[data-buka]').forEach((b) => b.addEventListener('click', () => bukaDetail(b.dataset.buka)));
  on('#lUbah', 'click', () => bukaForm(S.detail));
  on('#lHapus', 'click', hapusIni);
  on('#lCetak', 'click', cetakItem);
  on('#lFinal', 'click', async () => {
    try { const r = await X.panggil('/api/rpl-final', { id: S.detail.rpl_id, final: S.detail.status !== 'final' }); X.toast(r.pesan); bukaDetail(S.detail.rpl_id); } catch (e) { galat(e); }
  });
  on('#lSimpan', 'click', simpan);
  document.querySelector('[data-f="user_id"]')?.addEventListener('change', (e) => { if (S.bagian === 'laporan') { simpanIsian(); S.form.rpl_id = ''; muatRplPilihan(e.target.value); } });
  on('#lRpl', 'change', (e) => {
    const r = S.rplPilihan.find((x) => x.rpl_id === e.target.value);
    simpanIsian();
    if (r) Object.assign(S.form, { jenis_layanan: r.jenis_layanan, bidang_layanan: r.bidang_layanan, topik: S.form.topik || r.topik });
    gambar();
  });
  // Pemilih sasaran jurnal
  document.querySelectorAll('[data-tipe]').forEach((b) => b.addEventListener('click', () => {
    if (S.sasaran.tipe === b.dataset.tipe) return;
    simpanIsian(); Object.assign(S.sasaran, { tipe: b.dataset.tipe, pilih: [], hasil: [], cari: '' }); gambar();
  }));
  document.querySelectorAll('[data-lepas]').forEach((b) => b.addEventListener('click', () => { simpanIsian(); S.sasaran.pilih = S.sasaran.pilih.filter((x) => x.id !== b.dataset.lepas); gambar(); }));
  document.querySelectorAll('[data-pilih]').forEach((b) => b.addEventListener('click', () => {
    const x = S.sasaran.hasil.find((s) => s.siswa_id === b.dataset.pilih);
    simpanIsian(); if (x) S.sasaran.pilih.push({ id: x.siswa_id, nama: x.nama, ket: x.nama_kelas });
    S.sasaran.hasil = []; S.sasaran.cari = ''; gambar(); fokusCari();
  }));
  document.querySelectorAll('[data-kelas]').forEach((c) => c.addEventListener('change', () => {
    const k = (S.opsi?.kelas || []).find((x) => x.kelas_id === c.dataset.kelas);
    simpanIsian();
    if (c.checked && k) S.sasaran.pilih.push({ id: k.kelas_id, nama: k.nama_kelas }); else S.sasaran.pilih = S.sasaran.pilih.filter((x) => x.id !== c.dataset.kelas);
    gambar();
  }));
  on('#lSemuaKelas', 'click', () => {
    simpanIsian();
    const q = S.sasaran.cari.toLowerCase();
    (S.opsi?.kelas || []).filter((k) => !q || k.nama_kelas.toLowerCase().includes(q)).forEach((k) => { if (!S.sasaran.pilih.some((x) => x.id === k.kelas_id)) S.sasaran.pilih.push({ id: k.kelas_id, nama: k.nama_kelas }); });
    gambar();
  });
  on('#lCariSasaran', 'input', (e) => {
    S.sasaran.cari = e.target.value; clearTimeout(tunda);
    if (S.sasaran.tipe === 'kelas') { tunda = setTimeout(() => { simpanIsian(); gambar(); fokusCari(); }, 200); return; }
    if (S.sasaran.cari.trim().length < 2) return;
    tunda = setTimeout(async () => {
      try {
        const r = await X.panggil(`/api/kasus-siswa?${new URLSearchParams({ q: S.sasaran.cari.trim(), untuk: 'catatan' })}`);
        S.sasaran.hasil = r.siswa.filter((x) => !S.sasaran.pilih.some((p) => p.id === x.siswa_id));
        if (!S.sasaran.hasil.length) X.toast('Siswa tidak ditemukan dalam cakupan Anda.');
      } catch (err) { galat(err); }
      simpanIsian(); gambar(); fokusCari();
    }, 300);
  });
}
function fokusCari() { const i = X.$('#lCariSasaran'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }
