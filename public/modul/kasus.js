/* Modul Kasus — Lapor Kejadian, Laporan Masuk, Kartu Masalah + Kartu Konseling, Catatan Masalah, Rekap Kasus. */

const DARI_MENU = {
  'Lapor Kejadian': 'lapor', 'Lapor kejadian': 'lapor', 'Laporan Kejadian': 'lapor',
  'Laporan Masuk': 'masuk', 'Kartu Masalah': 'kartu', 'Catatan Masalah': 'catatan', 'Catatan Siswa': 'catatan', 'Rekap Kasus': 'rekap'
};
const JUDUL = { lapor: 'Lapor Kejadian', masuk: 'Laporan Masuk', kartu: 'Kartu Masalah', catatan: 'Catatan Siswa', rekap: 'Rekap Kasus' };
const WARNA_STATUS = {
  baru: ['#FDECEC', '#9B1C22'], diproses: ['#FFF4DB', '#7A5200'], selesai: ['#E6F5EC', '#145F35'],
  terbuka: ['#FDECEC', '#9B1C22'], ditangani: ['#FFF4DB', '#7A5200']
};
const WARNA_TINGKAT = { Ringan: '#1B7F45', Sedang: '#C98A00', Berat: '#C0262D' };
const LABEL_VIS = { hanya_bk: 'Hanya BK', info: 'Info penanganan', terbuka: 'Terbuka' };
const KET_VIS = {
  hanya_bk: 'Hanya Koordinator dan Guru BK pembina yang dapat melihat.',
  info: 'Wali kelas/guru dalam cakupan boleh membaca, tidak bisa mengubah.',
  terbuka: 'Seperti info, dan mereka dapat menambah catatan siswa terkait.'
};
const BK = ['koordinator', 'guru_bk'];
const PENCATAT = ['koordinator', 'guru_bk', 'wali_kelas', 'guru_mapel', 'guru_wali'];

let X;
const S = {};

const tglPendek = (iso) => { const [y, m, d] = String(iso || '').split('-'); return d ? `${d}/${m}/${y}` : '–'; };
const sekarang = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Makassar', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
const hariIni = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Makassar' }).format(new Date());
function sebulanLalu() {
  const [y, m, d] = hariIni().split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 2, 1));
  t.setUTCDate(Math.min(d, new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate()));
  return t.toISOString().slice(0, 10);
}
const galat = (e) => { if (e.message !== 'SESI_HABIS') X.toast(e.message); };
const lencana = (status) => { const w = WARNA_STATUS[status] || ['#EEF1F6', '#3B4A63']; return `<span class="lencana-st" style="background:${w[0]};color:${w[1]}">${X.esc(status || '-')}</span>`; };

function bagianTersedia(s) {
  if (s.jalur === 'siswa') return ['lapor'];
  if (s.jalur === 'ortu') return [];
  const r = s.role, b = [];
  if (PENCATAT.includes(r)) b.push('lapor');
  if (BK.includes(r)) b.push('masuk');
  if (['koordinator', 'guru_bk', 'wali_kelas', 'guru_mapel', 'guru_wali'].includes(r)) b.push('kartu');
  if (PENCATAT.includes(r)) b.push('catatan');
  if (['koordinator', 'wakasek', 'kepsek'].includes(r)) b.push('rekap');
  return b;
}

export async function buka(konteks) {
  X = konteks;
  for (const k of Object.keys(S)) delete S[k];
  const s = X.APP.sesi;
  const tersedia = bagianTersedia(s);
  let bagian = DARI_MENU[X.menu] || 'lapor';
  if (bagian === 'catatan' && ['wakasek', 'kepsek'].includes(s.role)) bagian = 'rekap';
  Object.assign(S, {
    bagian: tersedia.includes(bagian) ? bagian : tersedia[0] || '', layar: 'daftar', sibuk: false, opsi: null,
    tabLapor: 'buat', form: {}, pilihSiswa: [], hasilCari: [], cari: '',
    f: { status: '', kelas_id: '', kategori: '', dari: sebulanLalu(), sampai: hariIni(), cari: '' },
    daftar: null, detail: null, buatKonseling: false, editKartu: false
  });
  if (!S.bagian) { gambarKerangka(`<div class="kosong">Fitur kasus tidak tersedia untuk peran ${X.esc(s.peran?.nama || '')}.</div>`); return; }
  if (S.bagian === 'masuk') S.f.status = 'baru';
  if (S.bagian === 'kartu') S.f.status = 'aktif';
  resetForm();
  gambar();
  try { S.opsi = await X.panggil('/api/kasus-opsi'); } catch (e) { galat(e); }
  if (S.bagian === 'lapor') gambar(); else muatDaftar();
}

function resetForm() {
  const b = S.bagian;
  S.pilihSiswa = []; S.hasilCari = []; S.cari = '';
  if (b === 'lapor') S.form = { judul: '', uraian: '', lokasi: '', tanggal_kejadian: hariIni(), waktu_kejadian: sekarang(), anonim: false };
  if (b === 'catatan') S.form = { tanggal: hariIni(), kategori: 'Masalah Ringan', narasi: '', tindakan: '', visibilitas: 'hanya_bk' };
  if (b === 'kartu') S.form = { tanggal_dibuka: hariIni(), kategori_masalah: 'Pribadi', bidang: 'Pribadi', tingkat: 'Ringan', visibilitas: 'hanya_bk', judul: '', uraian_masalah: '', tindakan: '' };
}

/* ══════════ Kerangka ══════════ */
function gambarKerangka(isi, judul = JUDUL[S.bagian] || 'Kasus') {
  const { ik } = X;
  X.$('#app').innerHTML = `
  <main class="halaman">
    <header class="appbar">
      <button class="tombol-kaca" id="kKembali" aria-label="Kembali">${ik('kiriP')}</button>
      <h1>${X.esc(judul)}</h1><span class="ruang"></span>
    </header>
    <div class="isi-halaman" id="kIsi">${isi}</div>
  </main>`;
  X.$('#kKembali').addEventListener('click', () => {
    if (S.layar !== 'daftar') { S.layar = 'daftar'; S.detail = null; gambar(); if (S.bagian !== 'lapor' || S.tabLapor === 'saya') muatDaftar(); return; }
    X.kembali();
  });
}

function gambar() {
  if (!S.bagian) return;
  let isi;
  if (S.layar === 'detail') isi = S.bagian === 'kartu' ? isiDetailKartu() : isiDetailKejadian();
  else if (S.layar === 'buat') isi = S.bagian === 'kartu' ? isiFormKartu() : isiFormCatatan();
  else if (S.bagian === 'lapor') isi = isiLapor();
  else if (S.bagian === 'rekap') isi = isiRekap();
  else isi = isiDaftar();
  const judul = S.layar === 'detail' ? (S.bagian === 'kartu' ? 'Detail Kartu Masalah' : 'Detail Laporan')
    : S.layar === 'buat' ? (S.bagian === 'kartu' ? 'Buka Kartu Masalah' : 'Tulis Catatan Siswa') : undefined;
  gambarKerangka(isi, judul);
  pasang();
}

/* ══════════ Pemilih siswa (pencarian) ══════════ */
function pemilihSiswa(banyak, untuk) {
  const { esc, ik } = X;
  return `
  <div class="pilih">Siswa ${banyak ? 'terlapor' : ''}
    ${S.pilihSiswa.length ? `<div class="cip-siswa">${S.pilihSiswa.map((s) => `<span>${esc(s.nama)}<small>${esc(s.nama_kelas)}</small><button data-lepas="${esc(s.siswa_id)}" aria-label="Hapus ${esc(s.nama)}">×</button></span>`).join('')}</div>` : ''}
    ${banyak || !S.pilihSiswa.length ? `<div class="cari-siswa">${ik('cari')}<input id="kCariSiswa" data-untuk="${untuk}" placeholder="Ketik nama atau NISN siswa (min. 2 huruf)" value="${esc(S.cari)}" autocomplete="off"></div>
    ${S.hasilCari.length ? `<ul class="hasil-cari">${S.hasilCari.map((s) => `<li><button data-pilih="${esc(s.siswa_id)}"><b>${esc(s.nama)}</b><small>${esc(s.nama_kelas)}${s.nisn ? ' · ' + esc(s.nisn) : ''}</small></button></li>`).join('')}</ul>` : ''}` : ''}
  </div>`;
}
let tundaCari;
function pasangCari() {
  const inp = X.$('#kCariSiswa');
  if (!inp) return;
  inp.addEventListener('input', () => {
    S.cari = inp.value; clearTimeout(tundaCari);
    if (S.cari.trim().length < 2) { S.hasilCari = []; gambarUlangPemilih(); return; }
    tundaCari = setTimeout(async () => {
      try {
        const r = await X.panggil(`/api/kasus-siswa?${new URLSearchParams({ q: S.cari.trim(), untuk: inp.dataset.untuk })}`);
        const sudah = new Set(S.pilihSiswa.map((s) => s.siswa_id));
        S.hasilCari = r.siswa.filter((s) => !sudah.has(s.siswa_id));
        if (!S.hasilCari.length) X.toast('Siswa tidak ditemukan dalam cakupan Anda.');
      } catch (e) { galat(e); }
      gambarUlangPemilih();
    }, 300);
  });
}
function gambarUlangPemilih() {
  simpanIsianForm(); gambar();
  const inp = X.$('#kCariSiswa');
  if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
}
function simpanIsianForm() {
  document.querySelectorAll('[data-isian]').forEach((el) => { S.form[el.dataset.isian] = el.type === 'checkbox' ? el.checked : el.value; });
}

/* ══════════ Lapor Kejadian ══════════ */
function isiLapor() {
  const { esc, ik } = X;
  const siswa = X.APP.sesi.jalur === 'siswa';
  const f = S.form;
  return `
  <div class="tab-dua" role="tablist">
    <button role="tab" aria-selected="${S.tabLapor === 'buat'}" data-tablapor="buat">Buat laporan</button>
    <button role="tab" aria-selected="${S.tabLapor === 'saya'}" data-tablapor="saya">Laporan saya</button>
  </div>
  ${S.tabLapor === 'saya' ? daftarKejadian() : `
  <section class="kartu-kontrol form-tumpuk">
    <p class="ket-kartu">${siswa ? 'Laporan dikirim ke Guru BK pembina kelas siswa terlapor. Centang "kirim tanpa nama" bila tidak ingin identitasmu diketahui.' : 'Laporan diteruskan ke Guru BK pembina kelas siswa terlapor untuk ditindaklanjuti.'}</p>
    <label class="pilih">Judul laporan<input data-isian="judul" maxlength="150" placeholder="mis. Perkelahian di kantin" value="${esc(f.judul)}"></label>
    ${pemilihSiswa(true, 'lapor')}
    <div class="baris-kontrol">
      <label class="pilih">Tanggal kejadian<input type="date" data-isian="tanggal_kejadian" value="${esc(f.tanggal_kejadian)}" max="${hariIni()}"></label>
      <label class="pilih">Jam<input type="time" data-isian="waktu_kejadian" value="${esc(f.waktu_kejadian)}"></label>
    </div>
    <label class="pilih">Lokasi<input data-isian="lokasi" maxlength="150" placeholder="mis. Kantin, Kelas VIII-2" value="${esc(f.lokasi)}"></label>
    <label class="pilih">Uraian kejadian<textarea data-isian="uraian" rows="5" maxlength="4000" placeholder="Ceritakan apa yang terjadi, siapa yang terlibat, dan apa yang sudah dilakukan.">${esc(f.uraian)}</textarea></label>
    ${siswa ? `<label class="centang"><input type="checkbox" data-isian="anonim" ${f.anonim ? 'checked' : ''}> Kirim tanpa nama (anonim)</label>` : ''}
    <button class="tombol-utama" id="kKirimLapor" ${S.sibuk ? 'disabled' : ''}>${ik('flag')}${S.sibuk ? 'Mengirim…' : 'Kirim laporan'}</button>
  </section>`}`;
}

async function kirimLapor() {
  simpanIsianForm();
  const f = S.form;
  if (!f.judul.trim()) return X.toast('Judul laporan wajib diisi.');
  if (!S.pilihSiswa.length) return X.toast('Pilih minimal satu siswa terlapor.');
  if (!f.uraian.trim()) return X.toast('Uraian kejadian wajib diisi.');
  S.sibuk = true; gambar();
  try {
    const r = await X.panggil('/api/kejadian-buat', { ...f, siswa_ids: S.pilihSiswa.map((s) => s.siswa_id) });
    X.toast(r.pesan); resetForm(); S.tabLapor = 'saya'; S.sibuk = false; gambar(); muatDaftar();
  } catch (e) { S.sibuk = false; gambar(); galat(e); }
}

/* ══════════ Daftar (masuk / kartu / catatan / laporan saya) ══════════ */
async function muatDaftar() {
  S.daftar = null; gambar();
  const f = S.f;
  try {
    if (S.bagian === 'lapor') S.daftar = (await X.panggil('/api/kejadian-daftar')).laporan;
    else if (S.bagian === 'masuk') S.daftar = (await X.panggil(`/api/kejadian-daftar?${new URLSearchParams({ mode: 'masuk', status: f.status, kelas_id: f.kelas_id, dari: f.dari, sampai: f.sampai, cari: f.cari })}`)).laporan;
    else if (S.bagian === 'kartu') S.daftar = (await X.panggil(`/api/kartu-daftar?${new URLSearchParams({ status: f.status, kelas_id: f.kelas_id, kategori: f.kategori, dari: f.status === 'aktif' ? '' : f.dari, sampai: f.status === 'aktif' ? '' : f.sampai, cari: f.cari })}`)).kartu;
    else if (S.bagian === 'catatan') S.daftar = (await X.panggil(`/api/catatan-daftar?${new URLSearchParams({ kelas_id: f.kelas_id, kategori: f.kategori, dari: f.dari, sampai: f.sampai, cari: f.cari })}`)).catatan;
    else if (S.bagian === 'rekap') S.daftar = await X.panggil(`/api/kartu-rekap?${new URLSearchParams({ dari: f.dari, sampai: f.sampai })}`);
  } catch (e) { galat(e); S.daftar = []; }
  gambar();
}

function kartuFilter() {
  const { esc } = X; const o = S.opsi || {}; const f = S.f; const b = S.bagian;
  const status = b === 'masuk' ? [['', 'Semua status'], ['baru', 'Baru'], ['diproses', 'Diproses'], ['selesai', 'Selesai']]
    : b === 'kartu' ? [['aktif', 'Belum selesai'], ['', 'Semua status'], ['terbuka', 'Terbuka'], ['ditangani', 'Ditangani'], ['selesai', 'Selesai']] : null;
  const kategori = b === 'kartu' ? o.kategori : b === 'catatan' ? o.kategoriCatatan : null;
  const tanpaTanggal = b === 'kartu' && f.status === 'aktif';
  return `
  <section class="kartu-kontrol">
    <div class="baris-kontrol">
      ${status ? `<label class="pilih">Status<select id="fStatus">${status.map(([v, l]) => `<option value="${v}" ${f.status === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>` : ''}
      ${kategori ? `<label class="pilih">Kategori<select id="fKategori"><option value="">Semua kategori</option>${kategori.map((k) => `<option ${f.kategori === k ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select></label>` : ''}
      ${(o.kelas || []).length > 1 ? `<label class="pilih">Kelas<select id="fKelas"><option value="">Semua kelas</option>${o.kelas.map((k) => `<option value="${esc(k.kelas_id)}" ${f.kelas_id === k.kelas_id ? 'selected' : ''}>${esc(k.nama_kelas)}</option>`).join('')}</select></label>` : ''}
    </div>
    ${tanpaTanggal ? '' : `<div class="baris-kontrol">
      <label class="pilih">Dari tanggal<input type="date" id="fDari" value="${f.dari}" max="${hariIni()}"></label>
      <label class="pilih">Sampai tanggal<input type="date" id="fSampai" value="${f.sampai}" max="${hariIni()}"></label>
    </div>`}
    ${b === 'rekap' ? '' : `<div class="cari-siswa">${X.ik('cari')}<input id="fCari" placeholder="Cari nama siswa atau judul" value="${esc(f.cari)}"></div>`}
  </section>`;
}

function daftarKejadian() {
  const { esc } = X; const d = S.daftar;
  if (!d) return '<div class="kosong">Memuat laporan…</div>';
  if (!d.length) return `<div class="kosong">${S.bagian === 'masuk' ? 'Tidak ada laporan pada filter ini.' : 'Belum ada laporan yang Anda kirim.'}</div>`;
  return `<ul class="daftar-kasus">${d.map((k) => `
    <li><button class="kartu-kasus" data-kejadian="${esc(k.kejadian_id)}">
      <span class="kepala-kasus"><b>${esc(k.judul)}</b>${lencana(k.status)}</span>
      <span class="sub">${esc(k.nama_siswa.join(', '))}${k.nama_kelas ? ' · ' + esc(k.nama_kelas) : ''}</span>
      <span class="kaki">${tglPendek(k.tanggal_lapor)} · ${S.bagian === 'masuk' ? 'Pelapor: ' + esc(k.nama_pelapor) : esc(k.mode_label)}${k.kartu_masalah_id ? ' · ' + esc(k.kartu_masalah_id) : ''}</span>
    </button></li>`).join('')}</ul>`;
}

function isiDaftar() {
  const { esc, ik } = X; const d = S.daftar; const b = S.bagian;
  let isi;
  if (b === 'masuk') isi = daftarKejadian();
  else if (!d) isi = '<div class="kosong">Memuat…</div>';
  else if (!d.length) isi = `<div class="kosong">${b === 'kartu' ? 'Tidak ada kartu masalah pada filter ini.' : 'Belum ada catatan pada filter ini.'}</div>`;
  else if (b === 'kartu') {
    isi = `<ul class="daftar-kasus">${d.map((k) => `
    <li><button class="kartu-kasus" data-kartu="${esc(k.kartu_id)}">
      <span class="kepala-kasus"><b>${esc(k.judul)}</b>${lencana(k.status)}</span>
      <span class="sub">${esc(k.nama_siswa)} · ${esc(k.nama_kelas)}</span>
      <span class="kaki"><i class="titik" style="background:${WARNA_TINGKAT[k.tingkat] || '#888'}"></i>${esc(k.tingkat)} · ${esc(k.kategori_masalah)} · ${tglPendek(k.tanggal_dibuka)} · ${esc(LABEL_VIS[k.visibilitas] || k.visibilitas)}</span>
    </button></li>`).join('')}</ul>`;
  } else {
    isi = `<ul class="daftar-kasus">${d.map((c) => `
    <li class="kartu-kasus statis">
      <span class="kepala-kasus"><b>${esc(c.nama_siswa)}</b><span class="lencana-st kat">${esc(c.kategori)}</span></span>
      <span class="sub">${esc(c.nama_kelas)} · ${tglPendek(c.tanggal)} · oleh ${esc(c.nama_pencatat)}</span>
      <p class="narasi">${esc(c.narasi)}</p>
      ${c.tindakan ? `<p class="narasi tindakan"><b>Tindakan:</b> ${esc(c.tindakan)}</p>` : ''}
      <span class="kaki">${esc(LABEL_VIS[c.visibilitas] || c.visibilitas)}${c.bisa_hapus ? `<button class="tombol-teks bahaya" data-hapus-catatan="${esc(c.catatan_id)}">Hapus</button>` : ''}</span>
    </li>`).join('')}</ul>`;
  }
  const tombolBaru = b === 'kartu' && BK.includes(X.APP.sesi.role) ? `<button class="tombol-utama" id="kBaru">${ik('folder')}Buka kartu masalah baru</button>`
    : b === 'catatan' ? `<button class="tombol-utama" id="kBaru">${ik('note')}Tulis catatan siswa</button>` : '';
  return `${tombolBaru}${kartuFilter()}${d ? `<div class="info-kecil">${d.length} ${b === 'kartu' ? 'kartu' : b === 'catatan' ? 'catatan' : 'laporan'}</div>` : ''}${isi}`;
}

/* ══════════ Detail laporan + tindak lanjut ══════════ */
async function bukaKejadian(id) {
  S.layar = 'detail'; S.detail = null; gambar();
  try { S.detail = await X.panggil(`/api/kejadian-detail?id=${encodeURIComponent(id)}`); } catch (e) { galat(e); S.layar = 'daftar'; }
  gambar(); window.scrollTo(0, 0);
}

function baris(label, nilai) { return nilai ? `<div class="baris-data"><span>${label}</span><b>${X.esc(nilai)}</b></div>` : ''; }

function isiDetailKejadian() {
  const { esc, ik } = X; const k = S.detail;
  if (!k) return '<div class="kosong">Memuat laporan…</div>';
  return `
  <section class="kartu-kontrol">
    <div class="kepala-kasus"><h2 class="judul-detail">${esc(k.judul)}</h2>${lencana(k.status)}</div>
    ${baris('Siswa terlapor', k.siswa_terlapor.map((s) => `${s.nama}${s.nama_kelas ? ' (' + s.nama_kelas + ')' : ''}`).join(', '))}
    ${baris('Pelapor', k.nama_pelapor)}
    ${baris('Jenis', k.mode_label)}
    ${baris('Tanggal lapor', tglPendek(k.tanggal_lapor))}
    ${baris('Waktu kejadian', [k.tanggal_kejadian && tglPendek(k.tanggal_kejadian), k.waktu_kejadian].filter(Boolean).join(' ') || '')}
    ${baris('Lokasi', k.lokasi)}
    <div class="blok-teks"><span>Uraian</span><p>${esc(k.uraian)}</p></div>
  </section>
  ${k.status !== 'baru' ? `<section class="kartu-kontrol">
    <h3 class="judul-kartu">${ik('ok')}Tindak lanjut</h3>
    ${baris('Ditangani oleh', k.nama_penanganan)}${baris('Tanggal', tglPendek(k.tanggal_tindak_lanjut))}${baris('Kartu masalah', k.kartu_masalah_id)}
    ${k.catatan_bk ? `<div class="blok-teks"><span>Catatan BK</span><p>${esc(k.catatan_bk)}</p></div>` : ''}
    ${k.kartu_masalah_id && BK.includes(X.APP.sesi.role) ? `<button class="tombol-teks" data-kartu="${esc(k.kartu_masalah_id)}" data-pindah="kartu">Buka kartu masalah ${ik('kananP')}</button>` : ''}
  </section>` : ''}
  ${k.bisa_tindak ? `<section class="kartu-kontrol form-tumpuk">
    <h3 class="judul-kartu">${ik('setuju')}Tindak lanjuti laporan</h3>
    <label class="pilih">Catatan Guru BK<textarea id="kCatatanBk" rows="3" maxlength="4000" placeholder="mis. Sudah dipanggil dan didamaikan."></textarea></label>
    <div class="baris-kontrol">
      <button class="tombol-kedua" id="kTutup" ${S.sibuk ? 'disabled' : ''}>Selesai langsung</button>
      <button class="tombol-utama" id="kEskalasi" ${S.sibuk ? 'disabled' : ''}>Buka kartu masalah</button>
    </div>
    <p class="ket-kartu">"Selesai langsung" menutup laporan tanpa kartu. "Buka kartu masalah" membuat kartu untuk siswa terlapor pertama.</p>
  </section>` : ''}`;
}

async function tindak(aksi) {
  const catatan = X.$('#kCatatanBk')?.value || '';
  if (aksi === 'selesai_langsung' && !confirm('Tutup laporan ini tanpa membuka kartu masalah?')) return;
  S.sibuk = true; gambar(); if (X.$('#kCatatanBk')) X.$('#kCatatanBk').value = catatan;
  try {
    const r = await X.panggil('/api/kejadian-tindak', { id: S.detail.kejadian_id, aksi, catatan });
    X.toast(r.pesan); S.sibuk = false;
    if (r.kartu_id) { S.bagian = 'kartu'; S.f.status = 'aktif'; resetForm(); await bukaKartu(r.kartu_id); S.editKartu = true; gambar(); return; }
    await bukaKejadian(S.detail.kejadian_id);
  } catch (e) { S.sibuk = false; gambar(); galat(e); }
}

/* ══════════ Kartu Masalah ══════════ */
async function bukaKartu(id) {
  S.layar = 'detail'; S.detail = null; S.buatKonseling = false; S.editKartu = false; gambar();
  try { S.detail = await X.panggil(`/api/kartu-detail?id=${encodeURIComponent(id)}`); } catch (e) { galat(e); S.layar = 'daftar'; }
  gambar(); window.scrollTo(0, 0);
}

const opsiSelect = (daftar, nilai, label = (x) => x) => (daftar || []).map((x) => `<option value="${X.esc(x)}" ${x === nilai ? 'selected' : ''}>${X.esc(label(x))}</option>`).join('');

function isiFormKartu() {
  const { esc, ik } = X; const o = S.opsi || {}; const f = S.form;
  return `
  <section class="kartu-kontrol form-tumpuk">
    ${pemilihSiswa(false, 'kartu')}
    <label class="pilih">Judul kasus<input data-isian="judul" maxlength="150" value="${esc(f.judul)}"></label>
    <div class="baris-kontrol">
      <label class="pilih">Kategori<select data-isian="kategori_masalah">${opsiSelect(o.kategori, f.kategori_masalah)}</select></label>
      <label class="pilih">Bidang layanan<select data-isian="bidang">${opsiSelect(o.bidang, f.bidang)}</select></label>
    </div>
    <div class="baris-kontrol">
      <label class="pilih">Tingkat<select data-isian="tingkat">${opsiSelect(o.tingkat, f.tingkat)}</select></label>
      <label class="pilih">Tanggal dibuka<input type="date" data-isian="tanggal_dibuka" value="${esc(f.tanggal_dibuka)}" max="${hariIni()}"></label>
    </div>
    <label class="pilih">Visibilitas<select data-isian="visibilitas">${opsiSelect(o.visibilitas, f.visibilitas, (v) => LABEL_VIS[v])}</select></label>
    <p class="ket-kartu">${esc(KET_VIS[f.visibilitas] || '')}</p>
    <label class="pilih">Uraian masalah<textarea data-isian="uraian_masalah" rows="5" maxlength="4000">${esc(f.uraian_masalah)}</textarea></label>
    <label class="pilih">Rencana tindakan (opsional)<textarea data-isian="tindakan" rows="3" maxlength="4000">${esc(f.tindakan)}</textarea></label>
    <button class="tombol-utama" id="kSimpanKartu" ${S.sibuk ? 'disabled' : ''}>${ik('folder')}${S.sibuk ? 'Menyimpan…' : 'Buka kartu masalah'}</button>
  </section>`;
}

function isiDetailKartu() {
  const { esc, ik } = X; const k = S.detail; const o = S.opsi || {};
  if (!k) return '<div class="kosong">Memuat kartu masalah…</div>';
  const edit = S.editKartu && k.bisa_ubah;
  return `
  <section class="kartu-kontrol">
    <div class="kepala-kasus"><h2 class="judul-detail">${esc(k.judul)}</h2>${lencana(k.status)}</div>
    ${baris('Siswa', `${k.nama_siswa} · ${k.nama_kelas}`)}${baris('NISN / JK', `${k.nisn || '-'} / ${k.jk || '-'}`)}
    ${baris('Kategori', `${k.kategori_masalah} · bidang ${k.bidang}`)}${baris('Tingkat', k.tingkat)}
    ${baris('Visibilitas', LABEL_VIS[k.visibilitas])}${baris('Dibuka', `${tglPendek(k.tanggal_dibuka)} oleh ${k.nama_guru}`)}
    ${baris('Selesai', k.tanggal_selesai ? tglPendek(k.tanggal_selesai) : '')}${baris('Pihak terlibat', k.pihak_terlibat_nama.join(', '))}
    ${baris('Asal laporan', k.kejadian_id)}
    <div class="blok-teks"><span>Uraian masalah</span><p>${esc(k.uraian_masalah)}</p></div>
    ${k.tindakan ? `<div class="blok-teks"><span>Tindakan</span><p>${esc(k.tindakan)}</p></div>` : ''}
    ${k.hasil ? `<div class="blok-teks"><span>Hasil</span><p>${esc(k.hasil)}</p></div>` : ''}
    ${k.bisa_ubah && !edit ? `<button class="tombol-kedua" id="kEditKartu">${ik('note')}Perbarui kartu</button>` : ''}
  </section>
  ${edit ? `<section class="kartu-kontrol form-tumpuk" id="formEditKartu">
    <h3 class="judul-kartu">${ik('note')}Perbarui kartu masalah</h3>
    <label class="pilih">Judul<input data-ubah="judul" maxlength="150" value="${esc(k.judul)}"></label>
    <div class="baris-kontrol">
      <label class="pilih">Status<select data-ubah="status">${opsiSelect(o.statusKasus, k.status)}</select></label>
      <label class="pilih">Tingkat<select data-ubah="tingkat">${opsiSelect(o.tingkat, k.tingkat)}</select></label>
    </div>
    <div class="baris-kontrol">
      <label class="pilih">Kategori<select data-ubah="kategori_masalah">${opsiSelect(o.kategori, k.kategori_masalah)}</select></label>
      <label class="pilih">Bidang<select data-ubah="bidang">${opsiSelect(o.bidang, k.bidang)}</select></label>
    </div>
    <label class="pilih">Visibilitas<select data-ubah="visibilitas">${opsiSelect(o.visibilitas, k.visibilitas, (v) => LABEL_VIS[v])}</select></label>
    <label class="pilih">Uraian masalah<textarea data-ubah="uraian_masalah" rows="4">${esc(k.uraian_masalah)}</textarea></label>
    <label class="pilih">Tindakan<textarea data-ubah="tindakan" rows="3">${esc(k.tindakan || '')}</textarea></label>
    <label class="pilih">Hasil<textarea data-ubah="hasil" rows="3">${esc(k.hasil || '')}</textarea></label>
    <div class="baris-kontrol"><button class="tombol-kedua" id="kBatalEdit">Batal</button><button class="tombol-utama" id="kSimpanEdit" ${S.sibuk ? 'disabled' : ''}>${S.sibuk ? 'Menyimpan…' : 'Simpan'}</button></div>
  </section>` : ''}
  <section class="kartu-kontrol">
    <h3 class="judul-kartu">${ik('chat')}Kartu konseling (${k.riwayat_konseling.length} sesi)</h3>
    ${k.riwayat_konseling.length ? `<ol class="riwayat-sesi">${k.riwayat_konseling.map((c) => `
      <li><b>Sesi ${esc(c.sesi_ke)} · ${tglPendek(c.tanggal)}${c.waktu_mulai ? ` · ${esc(c.waktu_mulai)}${c.waktu_selesai ? '–' + esc(c.waktu_selesai) : ''}` : ''}</b>
        <small>${[c.jenis, c.pendekatan, c.nama_guru].filter(Boolean).map(esc).join(' · ')}</small>
        <p><b>Masalah:</b> ${esc(c.masalah)}</p><p><b>Proses:</b> ${esc(c.proses)}</p>
        ${c.hasil ? `<p><b>Hasil:</b> ${esc(c.hasil)}</p>` : ''}${c.rencana_tindak_lanjut ? `<p><b>Tindak lanjut:</b> ${esc(c.rencana_tindak_lanjut)}${c.tanggal_sesi_berikut ? ` (sesi berikut ${tglPendek(c.tanggal_sesi_berikut)})` : ''}</p>` : ''}
      </li>`).join('')}</ol>` : '<p class="ket-kartu">Belum ada sesi konseling.</p>'}
    ${k.bisa_ubah && k.status !== 'selesai' ? (S.buatKonseling ? `
    <div class="form-tumpuk" id="formKonseling">
      <div class="baris-kontrol">
        <label class="pilih">Tanggal<input type="date" data-ksl="tanggal" value="${hariIni()}" max="${hariIni()}"></label>
        <label class="pilih">Jenis<select data-ksl="jenis"><option>Konseling individual</option><option>Konseling kelompok</option><option>Konsultasi</option><option>Kunjungan rumah</option><option>Konferensi kasus</option></select></label>
      </div>
      <div class="baris-kontrol">
        <label class="pilih">Mulai<input type="time" data-ksl="waktu_mulai" value="${sekarang()}"></label>
        <label class="pilih">Selesai<input type="time" data-ksl="waktu_selesai"></label>
      </div>
      <label class="pilih">Pendekatan/teknik<input data-ksl="pendekatan" maxlength="120" placeholder="mis. Konseling realita"></label>
      <label class="pilih">Masalah yang dibahas<textarea data-ksl="masalah" rows="3"></textarea></label>
      <label class="pilih">Proses konseling<textarea data-ksl="proses" rows="3"></textarea></label>
      <label class="pilih">Hasil<textarea data-ksl="hasil" rows="2"></textarea></label>
      <label class="pilih">Rencana tindak lanjut<textarea data-ksl="rencana_tindak_lanjut" rows="2"></textarea></label>
      <label class="pilih">Tanggal sesi berikut (opsional)<input type="date" data-ksl="tanggal_sesi_berikut"></label>
      <div class="baris-kontrol"><button class="tombol-kedua" id="kBatalKsl">Batal</button><button class="tombol-utama" id="kSimpanKsl" ${S.sibuk ? 'disabled' : ''}>${S.sibuk ? 'Menyimpan…' : 'Simpan sesi'}</button></div>
    </div>` : `<button class="tombol-utama" id="kTambahKsl">${ik('chat')}Catat sesi konseling</button>`) : ''}
  </section>`;
}

async function simpanKartuBaru() {
  simpanIsianForm();
  const f = S.form;
  if (!S.pilihSiswa.length) return X.toast('Pilih siswa terlebih dahulu.');
  if (!f.judul.trim() || !f.uraian_masalah.trim()) return X.toast('Judul dan uraian masalah wajib diisi.');
  S.sibuk = true; gambar();
  try {
    const r = await X.panggil('/api/kartu-buat', { ...f, siswa_id: S.pilihSiswa[0].siswa_id });
    X.toast(r.pesan); S.sibuk = false; resetForm(); await bukaKartu(r.kartu_id);
  } catch (e) { S.sibuk = false; gambar(); galat(e); }
}

async function simpanEditKartu() {
  const data = { id: S.detail.kartu_id };
  document.querySelectorAll('[data-ubah]').forEach((el) => { data[el.dataset.ubah] = el.value; });
  if (data.status === 'selesai' && S.detail.status !== 'selesai' && !confirm('Tandai kartu masalah ini selesai?')) return;
  S.sibuk = true;
  try { const r = await X.panggil('/api/kartu-ubah', data); X.toast(r.pesan); S.sibuk = false; await bukaKartu(S.detail.kartu_id); }
  catch (e) { S.sibuk = false; galat(e); }
}

async function simpanKonseling() {
  const data = { kartu_id: S.detail.kartu_id };
  document.querySelectorAll('[data-ksl]').forEach((el) => { data[el.dataset.ksl] = el.value; });
  if (!data.masalah.trim() || !data.proses.trim()) return X.toast('Masalah yang dibahas dan proses konseling wajib diisi.');
  S.sibuk = true;
  try { const r = await X.panggil('/api/konseling-buat', data); X.toast(r.pesan); S.sibuk = false; await bukaKartu(S.detail.kartu_id); }
  catch (e) { S.sibuk = false; galat(e); }
}

/* ══════════ Catatan siswa ══════════ */
function isiFormCatatan() {
  const { esc, ik } = X; const o = S.opsi || {}; const f = S.form;
  const bk = BK.includes(X.APP.sesi.role);
  return `
  <section class="kartu-kontrol form-tumpuk">
    <p class="ket-kartu">Catatan bersifat naratif — tanpa poin atau skor pelanggaran.${bk ? '' : ' Catatan Anda hanya dapat dibaca Guru BK dan Koordinator BK.'}</p>
    ${pemilihSiswa(false, 'catatan')}
    <div class="baris-kontrol">
      <label class="pilih">Kategori<select data-isian="kategori">${opsiSelect(o.kategoriCatatan, f.kategori)}</select></label>
      <label class="pilih">Tanggal<input type="date" data-isian="tanggal" value="${esc(f.tanggal)}" max="${hariIni()}"></label>
    </div>
    <label class="pilih">Uraian<textarea data-isian="narasi" rows="5" maxlength="4000">${esc(f.narasi)}</textarea></label>
    <label class="pilih">Tindakan yang sudah dilakukan (opsional)<textarea data-isian="tindakan" rows="3" maxlength="4000">${esc(f.tindakan)}</textarea></label>
    ${bk ? `<label class="pilih">Visibilitas<select data-isian="visibilitas">${opsiSelect(o.visibilitas, f.visibilitas, (v) => LABEL_VIS[v])}</select></label>` : ''}
    <button class="tombol-utama" id="kSimpanCatatan" ${S.sibuk ? 'disabled' : ''}>${ik('note')}${S.sibuk ? 'Menyimpan…' : 'Simpan catatan'}</button>
  </section>`;
}

async function simpanCatatan() {
  simpanIsianForm();
  if (!S.pilihSiswa.length) return X.toast('Pilih siswa terlebih dahulu.');
  if (!S.form.narasi.trim()) return X.toast('Uraian catatan wajib diisi.');
  S.sibuk = true; gambar();
  try {
    const r = await X.panggil('/api/catatan-buat', { ...S.form, siswa_id: S.pilihSiswa[0].siswa_id });
    X.toast(r.pesan); S.sibuk = false; resetForm(); S.layar = 'daftar'; muatDaftar();
  } catch (e) { S.sibuk = false; gambar(); galat(e); }
}

/* ══════════ Rekap (angka saja) ══════════ */
function isiRekap() {
  const { esc } = X; const r = S.daftar;
  const batang = (obj, warna) => {
    const isi = Object.entries(obj || {}).sort((a, b) => b[1] - a[1]);
    const maks = Math.max(1, ...isi.map((x) => x[1]));
    return isi.length ? isi.map(([k, v]) => `<div class="batang-rekap"><span>${esc(k)}</span><i style="width:${(v / maks) * 100}%;background:${warna(k)}"></i><b>${v}</b></div>`).join('') : '<p class="ket-kartu">Belum ada data.</p>';
  };
  return `${kartuFilter()}
  ${!r ? '<div class="kosong">Memuat rekap…</div>' : `
  <div class="kisi-angka">
    <div style="background:#1A5FA3"><small>Kartu masalah</small><b>${r.total}</b></div>
    <div style="background:#C0262D"><small>Belum selesai</small><b>${r.terbuka}</b></div>
    <div style="background:#1B7F45"><small>Selesai</small><b>${r.selesai}</b></div>
    <div style="background:#C2410C"><small>Laporan kejadian</small><b>${r.kejadian.total}</b></div>
  </div>
  <section class="kartu-kontrol"><h3 class="judul-kartu">Per kategori</h3>${batang(r.per_kategori, () => '#1A5FA3')}</section>
  <section class="kartu-kontrol"><h3 class="judul-kartu">Per tingkat</h3>${batang(r.per_tingkat, (k) => WARNA_TINGKAT[k] || '#888')}</section>
  <p class="ket-kartu" style="margin:0 4px">Rekap hanya berisi jumlah. Uraian kasus bersifat rahasia (kode etik konseling).</p>`}`;
}

/* ══════════ Peristiwa ══════════ */
function pasang() {
  const $ = X.$;
  const on = (sel, ev, fn) => $(sel)?.addEventListener(ev, fn);
  pasangCari();
  document.querySelectorAll('[data-pilih]').forEach((b) => b.addEventListener('click', () => {
    const s = S.hasilCari.find((x) => x.siswa_id === b.dataset.pilih);
    simpanIsianForm();
    if (s) S.pilihSiswa.push(s);
    S.hasilCari = []; S.cari = ''; gambar();
  }));
  document.querySelectorAll('[data-lepas]').forEach((b) => b.addEventListener('click', () => {
    simpanIsianForm(); S.pilihSiswa = S.pilihSiswa.filter((s) => s.siswa_id !== b.dataset.lepas); gambar();
  }));
  document.querySelectorAll('[data-isian="visibilitas"]').forEach((el) => el.addEventListener('change', () => { simpanIsianForm(); gambar(); }));
  document.querySelectorAll('[data-tablapor]').forEach((b) => b.addEventListener('click', () => {
    simpanIsianForm(); S.tabLapor = b.dataset.tablapor; gambar(); if (S.tabLapor === 'saya') muatDaftar();
  }));
  on('#kKirimLapor', 'click', kirimLapor);
  document.querySelectorAll('[data-kejadian]').forEach((b) => b.addEventListener('click', () => bukaKejadian(b.dataset.kejadian)));
  document.querySelectorAll('[data-kartu]').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.pindah) { S.bagian = 'kartu'; S.f.status = 'aktif'; }
    bukaKartu(b.dataset.kartu);
  }));
  on('#kTutup', 'click', () => tindak('selesai_langsung'));
  on('#kEskalasi', 'click', () => tindak('eskalasi'));
  on('#kBaru', 'click', () => { resetForm(); S.layar = 'buat'; gambar(); window.scrollTo(0, 0); });
  on('#kSimpanKartu', 'click', simpanKartuBaru);
  on('#kSimpanCatatan', 'click', simpanCatatan);
  on('#kEditKartu', 'click', () => { S.editKartu = true; gambar(); X.$('#formEditKartu')?.scrollIntoView({ behavior: 'smooth' }); });
  on('#kBatalEdit', 'click', () => { S.editKartu = false; gambar(); });
  on('#kSimpanEdit', 'click', simpanEditKartu);
  on('#kTambahKsl', 'click', () => { S.buatKonseling = true; gambar(); X.$('#formKonseling')?.scrollIntoView({ behavior: 'smooth' }); });
  on('#kBatalKsl', 'click', () => { S.buatKonseling = false; gambar(); });
  on('#kSimpanKsl', 'click', simpanKonseling);
  document.querySelectorAll('[data-hapus-catatan]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm('Hapus catatan ini?')) return;
    try { const r = await X.panggil('/api/catatan-hapus', { id: b.dataset.hapusCatatan }); X.toast(r.pesan); muatDaftar(); } catch (e) { galat(e); }
  }));
  // Filter
  const ubahF = (k, v) => { S.f[k] = v; muatDaftar(); };
  on('#fStatus', 'change', (e) => ubahF('status', e.target.value));
  on('#fKategori', 'change', (e) => ubahF('kategori', e.target.value));
  on('#fKelas', 'change', (e) => ubahF('kelas_id', e.target.value));
  on('#fDari', 'change', (e) => ubahF('dari', e.target.value));
  on('#fSampai', 'change', (e) => ubahF('sampai', e.target.value));
  let tunda;
  on('#fCari', 'input', (e) => { clearTimeout(tunda); tunda = setTimeout(() => { S.f.cari = e.target.value; muatDaftar(); setTimeout(() => { const i = X.$('#fCari'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 0); }, 400); });
}
