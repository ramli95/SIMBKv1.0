/* Modul Presensi HISAT — absensi harian, absensi per sesi mapel, rekap kelas (cetak F4), rekap pribadi. */
import { cetakDokumen, kopSurat, tandaTangan, tglCetak, esc as escC } from './cetak.js';

const STATUS = [
  { s: 'Hadir', h: 'H', bg: '#1B7F45', fg: '#FFFFFF' },
  { s: 'Izin', h: 'I', bg: '#E8A317', fg: '#2E2000' },
  { s: 'Sakit', h: 'S', bg: '#1F68C9', fg: '#FFFFFF' },
  { s: 'Alpa', h: 'A', bg: '#D93036', fg: '#FFFFFF' },
  { s: 'Terlambat', h: 'T', bg: '#7E4FDB', fg: '#FFFFFF' }
];
const WARNA = Object.fromEntries(STATUS.map((x) => [x.s, x]));
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const HARI = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const TAB = {
  saya: { label: 'Rekap saya', judul: 'Presensi Saya' },
  harian: { label: 'Harian', judul: 'Absensi Harian' },
  sesi: { label: 'Per sesi', judul: 'Absensi per Sesi' },
  rekap: { label: 'Rekap & cetak', judul: 'Rekap Presensi' }
};
const DARI_MENU = { 'Absensi per Sesi': 'sesi', 'Absensi Harian': 'harian', 'Absensi Kelas': 'harian', 'Rekap Presensi': 'rekap', 'Cetak Rekap': 'rekap' };

let X; // konteks dari app.js: { APP, panggil, ik, esc, toast, $, kembali, menu }
const S = {};

const tglPanjang = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d)));
};
const tglPendek = (iso) => { const [y, m, d] = String(iso || '').split('-'); return d ? `${d}/${m}/${y}` : ''; };
const persen = (p) => (p === null || p === undefined ? '–' : String(p).replace('.', ',') + '%');
const hariIniLokal = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Makassar' }).format(new Date());

function tabTersedia(s) {
  const r = s.role;
  if (s.jalur === 'siswa' || s.jalur === 'ortu') {
    const pengurus = (s.roles || []).some((x) => x === 'ketua_kelas' || x === 'wakil_ketua_kelas');
    return pengurus ? ['saya', 'harian', 'sesi'] : ['saya'];
  }
  const t = [];
  if (['koordinator', 'guru_bk', 'wali_kelas', 'wakasek', 'kepsek'].includes(r)) t.push('harian');
  if (['koordinator', 'guru_bk', 'guru_mapel'].includes(r)) t.push('sesi');
  if (['koordinator', 'guru_bk', 'wali_kelas', 'guru_mapel', 'wakasek', 'kepsek'].includes(r)) t.push('rekap');
  return t;
}

export async function buka(konteks) {
  X = konteks;
  const s = X.APP.sesi;
  // Mulai bersih setiap kali dibuka: modul tetap di memori walau pengguna berganti akun/peran.
  for (const k of Object.keys(S)) delete S[k];
  Object.assign(S, {
    tabs: tabTersedia(s), tab: '', sibuk: false,
    // harian & sesi (daftar siswa)
    kelas: [], kelasId: '', tanggal: '', hariIni: '', data: null, ubah: {}, manual: false,
    // sesi
    jadwal: null, sesiAktif: null, luarJadwal: false,
    // rekap kelas
    opsi: null, f: { kelas_id: '', tipe: 'harian', mapel: '', dari: '', sampai: '' }, hasil: null,
    // rekap pribadi
    bulan: hariIniLokal().slice(0, 7), rekap: null
  });
  const awal = DARI_MENU[X.menu];
  S.tab = S.tabs.includes(awal) ? awal : S.tabs[0] || '';
  gambar();
  muatTab();
}

function muatTab() {
  if (S.tab === 'saya' && !S.rekap) muatRekapSaya();
  if (S.tab === 'harian' && !S.kelas.length) muatKelas();
  if (S.tab === 'sesi' && !S.jadwal) muatJadwal();
  if (S.tab === 'rekap' && !S.opsi) muatOpsiRekap();
}

/* ══════════ Kerangka halaman ══════════ */
function judul() {
  if (S.tab === 'saya') return X.APP.sesi.jalur === 'ortu' ? 'Presensi Anak' : 'Presensi Saya';
  return TAB[S.tab]?.judul || 'Presensi';
}

function gambar() {
  const { ik } = X;
  X.$('#app').innerHTML = `
  <main class="halaman">
    <header class="appbar">
      <button class="tombol-kaca" id="pKembali" aria-label="Kembali ke beranda">${ik('kiriP')}</button>
      <h1>${judul()}</h1>
      <span class="ruang"></span>
    </header>
    <div class="isi-halaman">
      ${S.tabs.length > 1 ? `<div class="tab-dua tab-${S.tabs.length}" role="tablist">
        ${S.tabs.map((t) => `<button role="tab" aria-selected="${S.tab === t}" data-tab="${t}">${TAB[t].label}</button>`).join('')}
      </div>` : ''}
      <div id="pIsi">${isiTab()}</div>
    </div>
  </main>`;
  X.$('#pKembali').addEventListener('click', () => { if (konfirmasiBuang()) X.kembali(); });
  document.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.tab === S.tab || !konfirmasiBuang()) return;
    S.tab = b.dataset.tab; S.data = null; S.ubah = {}; S.manual = false; S.sesiAktif = null;
    if (S.tab === 'harian') S.kelas = [];
    if (S.tab === 'sesi') S.jadwal = null;
    gambar(); muatTab();
  }));
  pasang();
}

function isiTab() {
  if (!S.tab) return `<div class="kosong">Peran ${X.esc(X.APP.sesi.peran?.nama || '')} belum memiliki menu presensi di versi ini.</div>`;
  if (S.tab === 'saya') return isiRekapSaya();
  if (S.tab === 'harian') return isiHarian();
  if (S.tab === 'sesi') return isiSesi();
  return isiRekapKelas();
}
function gambarIsi() { const el = X.$('#pIsi'); if (el) { el.innerHTML = isiTab(); pasang(); } }
const galat = (e) => { if (e.message !== 'SESI_HABIS') X.toast(e.message); };

/* ══════════ Daftar siswa HISAT (dipakai harian & per sesi) ══════════ */
const statusKini = (x) => S.ubah[x.siswa_id]?.status ?? x.status;
const ketKini = (x) => S.ubah[x.siswa_id]?.keterangan ?? x.keterangan;

function hitung() {
  const n = Object.fromEntries(STATUS.map((x) => [x.s, 0])); let isi = 0;
  (S.data?.siswa || []).forEach((x) => { const st = statusKini(x); if (n[st] !== undefined) { n[st]++; isi++; } });
  return { n, isi, p: isi ? Math.round(((n.Hadir + n.Terlambat) / isi) * 1000) / 10 : null };
}

function ringkas() {
  const h = hitung();
  return `<div class="ringkas-hisat">
    ${STATUS.map((x) => `<div><span class="bulat-s" style="background:${x.bg};color:${x.fg}">${x.h}</span><b>${h.n[x.s]}</b><small>${x.s}</small></div>`).join('')}
    <div class="akum"><b>${persen(h.p)}</b><small>Presensi (H+T)</small></div>
  </div>`;
}

function siapkanData(d) {
  S.data = d; S.ubah = {}; S.manual = false;
  // Belum pernah diisi: semua dianggap Hadir dulu, pengisi tinggal mengubah yang tidak hadir.
  if (!d.sudah_diisi && d.boleh_isi) d.siswa.forEach((x) => { S.ubah[x.siswa_id] = { status: 'Hadir', keterangan: '' }; });
}

function daftarSiswa(labelSimpan) {
  const { esc } = X; const d = S.data;
  if (!d) return '<div class="kosong">Memuat daftar siswa…</div>';
  if (!d.siswa.length) return '<div class="kosong">Belum ada siswa aktif di kelas ini.</div>';
  const nUbah = Object.keys(S.ubah).length;
  return `
  ${d.boleh_isi ? `<div class="info-kecil">${d.sudah_diisi ? 'Sudah pernah diisi. Perubahan akan memperbarui data.' : 'Belum diisi. Semua siswa ditandai Hadir — ubah yang tidak hadir, lalu simpan.'}
    <button class="tombol-teks" id="pSemuaHadir">Tandai semua Hadir</button></div>` : '<div class="info-kecil">Anda hanya dapat melihat absensi ini.</div>'}
  <ol class="daftar-siswa">
    ${d.siswa.map((x, i) => { const st = statusKini(x); return `
    <li class="baris-siswa">
      <div class="identitas"><span class="no">${i + 1}</span><span class="tx"><b>${esc(x.nama)}</b><small>NISN ${esc(x.nisn || '-')} · ${esc(x.jk || '-')}</small></span></div>
      <div class="hisat" role="radiogroup" aria-label="Status ${esc(x.nama)}">
        ${STATUS.map((s) => `<button role="radio" aria-checked="${st === s.s}" aria-label="${s.s}" title="${s.s}" data-siswa="${esc(x.siswa_id)}" data-status="${s.s}" ${d.boleh_isi ? '' : 'disabled'}
          style="${st === s.s ? `background:${s.bg};color:${s.fg};border-color:${s.bg}` : ''}">${s.h}</button>`).join('')}
      </div>
      ${st && st !== 'Hadir' ? `<input class="ket-input" data-ket="${esc(x.siswa_id)}" placeholder="Keterangan ${st.toLowerCase()} (opsional)" value="${esc(ketKini(x))}" maxlength="300" ${d.boleh_isi ? '' : 'disabled'}>` : ''}
    </li>`; }).join('')}
  </ol>
  ${d.boleh_isi ? `<div class="bilah-simpan">
    <span>${!d.sudah_diisi ? `${d.siswa.length} siswa siap disimpan` : nUbah ? `${nUbah} perubahan belum disimpan` : 'Semua tersimpan'}</span>
    <button class="tombol-utama" id="pSimpan" ${nUbah && !S.sibuk ? '' : 'disabled'}>${S.sibuk ? 'Menyimpan…' : labelSimpan}</button>
  </div>` : ''}`;
}

/** Buang catatan perubahan yang ternyata sama dengan data tersimpan. */
function rapikanUbah(x) {
  const u = S.ubah[x.siswa_id];
  if (S.data.sudah_diisi && u && u.status === x.status && (u.keterangan || '') === (x.keterangan || '')) delete S.ubah[x.siswa_id];
}
function konfirmasiBuang() {
  return !S.manual || !Object.keys(S.ubah).length || confirm('Perubahan absensi belum disimpan. Buang perubahan?');
}
const daftarKirim = () => S.data.siswa.map((x) => ({ siswa_id: x.siswa_id, status: statusKini(x), keterangan: ketKini(x) || '' })).filter((x) => x.status);

/* ══════════ Absensi harian ══════════ */
async function muatKelas() {
  try {
    const r = await X.panggil('/api/presensi-kelas');
    S.kelas = r.kelas; S.tanggal = S.tanggal || r.hari_ini; S.hariIni = r.hari_ini;
    S.kelasId = S.kelasId || (r.kelas.find((k) => k.boleh_isi) || r.kelas[0] || {}).kelas_id || '';
    if (S.kelasId) await muatHarian(); else gambarIsi();
  } catch (e) { galat(e); gambarIsi(); }
}

async function muatHarian() {
  S.data = null; S.ubah = {}; S.manual = false; gambarIsi();
  try { siapkanData(await X.panggil(`/api/presensi-harian?kelas_id=${encodeURIComponent(S.kelasId)}&tanggal=${S.tanggal}`)); } catch (e) { galat(e); }
  gambarIsi();
}

function isiHarian() {
  const { esc, ik } = X;
  if (!S.kelas.length && !S.data) {
    return S.tanggal ? `<div class="kosong">Peran ${esc(X.APP.sesi.peran?.nama)} belum memiliki kelas untuk absensi harian.</div>` : '<div class="kosong">Memuat daftar kelas…</div>';
  }
  return `
  <section class="kartu-kontrol">
    <div class="baris-kontrol">
      <label class="pilih">Kelas
        <select id="pKelas">${S.kelas.map((k) => `<option value="${esc(k.kelas_id)}" ${k.kelas_id === S.kelasId ? 'selected' : ''}>${esc(k.nama_kelas)}</option>`).join('')}</select>
      </label>
      <label class="pilih">Tanggal
        <input type="date" id="pTanggal" value="${S.tanggal}" max="${S.hariIni}">
      </label>
    </div>
    <div class="tgl-panjang">${ik('kal')}${S.tanggal ? tglPanjang(S.tanggal) : ''}</div>
    ${ringkas()}
  </section>
  ${daftarSiswa('Simpan absensi')}`;
}

async function simpanHarian() {
  if (S.sibuk) return;
  S.sibuk = true; gambarIsi();
  try {
    const r = await X.panggil('/api/presensi-simpan-harian', { kelas_id: S.kelasId, tanggal: S.tanggal, daftar: daftarKirim() });
    X.toast(`${r.pesan} Presensi ${persen(r.rekap.persen)}.`);
    S.sibuk = false; await muatHarian();
  } catch (e) { S.sibuk = false; gambarIsi(); galat(e); }
}

/* ══════════ Absensi per sesi mapel ══════════ */
async function muatJadwal() {
  S.jadwal = null; gambarIsi();
  try {
    const q = new URLSearchParams({ tanggal: S.tanggal || '', kelas_id: S.kelasId || '' });
    S.jadwal = await X.panggil(`/api/presensi-sesi-jadwal?${q}`);
    S.tanggal = S.jadwal.tanggal; S.hariIni = S.jadwal.hari_ini; S.kelasId = S.jadwal.kelas_id;
  } catch (e) { galat(e); S.jadwal = { gagal: true }; }
  gambarIsi();
}

async function bukaSesi(x) {
  S.sesiAktif = x; S.data = null; S.ubah = {}; S.manual = false; gambarIsi();
  try {
    const q = new URLSearchParams({ kelas_id: x.kelas_id, mapel: x.mapel, jam_ke: x.jam_ke, tanggal: S.tanggal });
    siapkanData(await X.panggil(`/api/presensi-sesi?${q}`));
  } catch (e) { galat(e); S.sesiAktif = null; }
  gambarIsi();
  window.scrollTo(0, 0);
}

function isiSesi() {
  const { esc, ik } = X; const j = S.jadwal;
  if (!j) return '<div class="kosong">Memuat jadwal…</div>';
  if (j.gagal) return '<div class="kosong">Jadwal tidak dapat dimuat.</div>';

  if (S.sesiAktif) {
    const a = S.sesiAktif;
    return `
    <section class="kartu-kontrol kartu-sesi-aktif">
      <div class="kepala-sesi">
        <span class="jam-sesi"><small>Jam ke</small><b>${esc(a.jam_ke)}</b></span>
        <span class="tx"><b>${esc(a.mapel)}</b><small>${esc(a.nama_kelas || S.data?.kelas?.nama_kelas || '')}${S.data?.guru ? ' · ' + esc(S.data.guru) : ''}</small></span>
        <button class="tombol-teks" id="pGantiSesi">Ganti sesi</button>
      </div>
      <div class="tgl-panjang">${ik('kal')}${tglPanjang(S.tanggal)}</div>
      ${ringkas()}
    </section>
    ${daftarSiswa('Simpan absensi sesi')}`;
  }

  const guruMapel = X.APP.sesi.role === 'guru_mapel';
  return `
  <section class="kartu-kontrol">
    <div class="baris-kontrol">
      ${j.kelas.length > 1 ? `<label class="pilih">Kelas
        <select id="sKelas">${j.kelas.map((k) => `<option value="${esc(k.kelas_id)}" ${k.kelas_id === j.kelas_id ? 'selected' : ''}>${esc(k.nama_kelas)}</option>`).join('')}</select>
      </label>` : ''}
      <label class="pilih">Tanggal
        <input type="date" id="sTanggal" value="${S.tanggal}" max="${S.hariIni}">
      </label>
    </div>
    <div class="tgl-panjang">${ik('kal')}${tglPanjang(S.tanggal)}</div>
  </section>
  <h2 class="judul-bagian">${guruMapel ? 'Jadwal mengajar' : 'Jadwal kelas'} hari ${esc(j.hari)}</h2>
  ${j.sesi.length ? `<ul class="daftar-sesi">
    ${j.sesi.map((x, i) => `
    <li><button class="kartu-sesi" data-sesi="${i}">
      <span class="jam-sesi"><small>Jam ke</small><b>${esc(x.jam_ke)}</b></span>
      <span class="tx"><b>${esc(x.mapel)}</b><small>${esc(x.nama_kelas)}${x.guru && !guruMapel ? ' · ' + esc(x.guru) : ''}</small></span>
      <span class="lencana-sesi ${x.terisi ? 'sudah' : ''}">${x.terisi ? 'Sudah diisi' : 'Belum diisi'}</span>
    </button></li>`).join('')}
  </ul>` : `<div class="kosong">Tidak ada jadwal ${guruMapel ? 'mengajar Anda' : 'mapel kelas ini'} pada hari ${esc(j.hari)}.${j.pilihan.length ? ' Gunakan pengisian di luar jadwal bila ada kelas pengganti.' : ''}</div>`}
  ${j.pilihan.length ? `
  <section class="kartu-kontrol">
    <button class="tombol-teks lipat" id="sLuar" aria-expanded="${S.luarJadwal}">${ik(S.luarJadwal ? 'bawahP' : 'kananP')}Isi di luar jadwal (kelas pengganti, jam tambahan)</button>
    ${S.luarJadwal ? `
    <div class="baris-kontrol">
      <label class="pilih">Kelas & mapel
        <select id="sPilihan">${j.pilihan.map((p, i) => `<option value="${i}">${esc(p.nama_kelas)} — ${esc(p.mapel)}</option>`).join('')}</select>
      </label>
      <label class="pilih">Jam ke
        <input id="sJam" inputmode="numeric" placeholder="mis. 3 atau 1-3" maxlength="5">
      </label>
    </div>
    <button class="tombol-utama" id="sBukaLuar">Buka absensi</button>` : ''}
  </section>` : ''}`;
}

async function simpanSesi() {
  if (S.sibuk) return;
  const a = S.sesiAktif;
  S.sibuk = true; gambarIsi();
  try {
    const r = await X.panggil('/api/presensi-simpan-sesi', { kelas_id: a.kelas_id, mapel: a.mapel, jam_ke: a.jam_ke, tanggal: S.tanggal, daftar: daftarKirim() });
    X.toast(`${r.pesan} Presensi ${persen(r.rekap.persen)}.`);
    S.sibuk = false; S.jadwal = null;
    const kembaliKe = S.sesiAktif; await muatJadwal(); await bukaSesi(kembaliKe);
  } catch (e) { S.sibuk = false; gambarIsi(); galat(e); }
}

/* ══════════ Rekap kelas & cetak F4 ══════════ */
async function muatOpsiRekap() {
  try {
    S.opsi = await X.panggil('/api/presensi-rekap-opsi');
    // Aturan #8: rentang bawaan 1 bulan terakhir sampai hari ini.
    S.f.dari = S.opsi.dari; S.f.sampai = S.opsi.hari_ini;
    if (S.opsi.kelas.length === 1) pilihKelasRekap(S.opsi.kelas[0].kelas_id);
  } catch (e) { galat(e); S.opsi = { kelas: [], gagal: true }; }
  gambarIsi();
  if (S.f.kelas_id) muatRekapKelas();
}

function pilihKelasRekap(id) {
  const k = S.opsi.kelas.find((x) => x.kelas_id === id);
  S.f.kelas_id = id; S.hasil = null;
  if (!k) return;
  if (!k.harian) S.f.tipe = 'per_sesi';
  if (!k.mapel.includes(S.f.mapel)) S.f.mapel = (!k.harian && k.mapel.length) ? k.mapel[0] : '';
}

const filterLengkap = () => S.f.kelas_id && S.f.dari && S.f.sampai && (S.f.tipe === 'harian' || S.f.mapel || X.APP.sesi.role !== 'guru_mapel');

async function muatRekapKelas() {
  if (!filterLengkap()) { S.hasil = null; gambarIsi(); return; }
  if (S.f.dari > S.f.sampai) { X.toast('Tanggal awal tidak boleh setelah tanggal akhir.'); return; }
  S.hasil = 'muat'; gambarIsi();
  try { S.hasil = await X.panggil(`/api/presensi-rekap?${new URLSearchParams(S.f)}`); } catch (e) { galat(e); S.hasil = null; }
  gambarIsi();
}

function isiRekapKelas() {
  const { esc, ik } = X; const o = S.opsi;
  if (!o) return '<div class="kosong">Memuat pilihan kelas…</div>';
  if (!o.kelas.length) return `<div class="kosong">${o.gagal ? 'Pilihan kelas tidak dapat dimuat.' : 'Belum ada kelas dalam cakupan peran Anda.'}</div>`;
  const k = o.kelas.find((x) => x.kelas_id === S.f.kelas_id);
  const h = S.hasil && S.hasil !== 'muat' ? S.hasil : null;
  return `
  <section class="kartu-kontrol">
    <div class="baris-kontrol">
      <label class="pilih">Kelas
        <select id="rKelas"><option value="">Pilih kelas</option>${o.kelas.map((x) => `<option value="${esc(x.kelas_id)}" ${x.kelas_id === S.f.kelas_id ? 'selected' : ''}>${esc(x.nama_kelas)}</option>`).join('')}</select>
      </label>
      <label class="pilih">Jenis absensi
        <select id="rTipe" ${k && !k.harian ? 'disabled' : ''}>
          ${!k || k.harian ? `<option value="harian" ${S.f.tipe === 'harian' ? 'selected' : ''}>Harian (wali kelas)</option>` : ''}
          <option value="per_sesi" ${S.f.tipe === 'per_sesi' ? 'selected' : ''}>Per sesi mapel</option>
        </select>
      </label>
    </div>
    ${S.f.tipe === 'per_sesi' ? `<label class="pilih">Mata pelajaran
      <select id="rMapel">
        ${!k || k.harian ? `<option value="" ${!S.f.mapel ? 'selected' : ''}>Semua mata pelajaran</option>` : ''}
        ${(k?.mapel || []).map((m) => `<option ${m === S.f.mapel ? 'selected' : ''}>${esc(m)}</option>`).join('')}
      </select></label>` : ''}
    <div class="baris-kontrol">
      <label class="pilih">Dari tanggal<input type="date" id="rDari" value="${S.f.dari}" max="${o.hari_ini}"></label>
      <label class="pilih">Sampai tanggal<input type="date" id="rSampai" value="${S.f.sampai}" max="${o.hari_ini}"></label>
    </div>
    <button class="tombol-utama" id="rCetak">${ik('print')}Cetak rekap (F4)</button>
  </section>
  ${!S.f.kelas_id ? '<div class="kosong">Pilih kelas untuk menampilkan rekap.</div>'
    : S.hasil === 'muat' ? '<div class="kosong">Menghitung rekap…</div>'
    : h ? tabelRekapLayar(h) : ''}`;
}

function tabelRekapLayar(h) {
  const { esc } = X;
  const t = h.total.jumlah;
  return `
  <section class="kartu-kontrol">
    <div class="tx-siswa"><b>${esc(h.kelas.nama_kelas)}${h.mapel ? ' · ' + esc(h.mapel) : h.tipe === 'per_sesi' ? ' · Semua mapel' : ''}</b>
      <small>${tglPendek(h.dari)} s.d. ${tglPendek(h.sampai)} · ${h.pertemuan} ${h.tipe === 'harian' ? 'hari tercatat' : 'sesi tercatat'}</small></div>
    <div class="ringkas-hisat">
      ${STATUS.map((x) => `<div><span class="bulat-s" style="background:${x.bg};color:${x.fg}">${x.h}</span><b>${t[x.s]}</b><small>${x.s}</small></div>`).join('')}
      <div class="akum"><b>${persen(h.total.persen)}</b><small>Presensi kelas</small></div>
    </div>
  </section>
  ${h.siswa.length ? `<div class="bungkus-tabel"><table class="tabel-rekap">
    <thead><tr><th>No</th><th class="kiri">Nama siswa</th><th>JK</th>${STATUS.map((x) => `<th title="${x.s}" style="color:${x.bg}">${x.h}</th>`).join('')}<th>Presensi</th></tr></thead>
    <tbody>${h.siswa.map((s, i) => `<tr>
      <td>${i + 1}</td><td class="kiri"><b>${esc(s.nama)}</b><small>${esc(s.nisn || '-')}</small></td><td>${esc(s.jk || '-')}</td>
      ${STATUS.map((x) => `<td>${s.jumlah[x.s] || ''}</td>`).join('')}
      <td class="${s.persen !== null && s.persen < 75 ? 'rendah' : ''}"><b>${persen(s.persen)}</b></td>
    </tr>`).join('')}</tbody>
  </table></div>
  <p class="ket-kartu" style="margin:0 4px">Presensi = (Hadir + Terlambat) ÷ jumlah catatan × 100%. Merah: di bawah 75%.</p>` : '<div class="kosong">Belum ada siswa aktif di kelas ini.</div>'}`;
}

function dokumenRekap(h) {
  const e = escC;
  const judulDok = h.tipe === 'harian' ? 'Rekapitulasi Presensi Harian Siswa' : 'Rekapitulasi Presensi Siswa per Sesi Mata Pelajaran';
  const t = h.total.jumlah;
  return `
  ${kopSurat(h.kop)}
  <div class="ck-judul">${judulDok}</div>
  <div class="ck-subjudul">Tahun Ajaran ${e(h.tahun_ajaran)} · Semester ${e(h.semester)}</div>
  <table class="ck-info">
    <tr><td>Kelas</td><td>:</td><td>${e(h.kelas.nama_kelas)}</td></tr>
    <tr><td>Wali Kelas</td><td>:</td><td>${e(h.kelas.wali_kelas || '-')}</td></tr>
    ${h.tipe === 'per_sesi' ? `<tr><td>Mata Pelajaran</td><td>:</td><td>${e(h.mapel || 'Semua mata pelajaran')}</td></tr>` : ''}
    <tr><td>Periode</td><td>:</td><td>${tglCetak(h.dari)} s.d. ${tglCetak(h.sampai)}</td></tr>
    <tr><td>${h.tipe === 'harian' ? 'Jumlah hari tercatat' : 'Jumlah sesi tercatat'}</td><td>:</td><td>${h.pertemuan}</td></tr>
  </table>
  <table class="ck-tabel">
    <colgroup><col style="width:5%"><col style="width:13%"><col><col style="width:5%"><col style="width:7.5%"><col style="width:7.5%"><col style="width:7.5%"><col style="width:7.5%"><col style="width:9.5%"><col style="width:10%"></colgroup>
    <thead><tr><th>No</th><th>NISN</th><th>Nama Siswa</th><th>JK</th><th>Hadir</th><th>Izin</th><th>Sakit</th><th>Alpa</th><th>Terlambat</th><th>Presensi (%)</th></tr></thead>
    <tbody>
      ${h.siswa.map((s, i) => `<tr><td class="t">${i + 1}</td><td class="t">${e(s.nisn || '-')}</td><td>${e(s.nama)}</td><td class="t">${e(s.jk || '-')}</td>
        ${STATUS.map((x) => `<td class="t">${s.jumlah[x.s]}</td>`).join('')}<td class="t">${persen(s.persen)}</td></tr>`).join('')}
      <tr class="jumlah"><td colspan="4" class="t">Jumlah</td>${STATUS.map((x) => `<td class="t">${t[x.s]}</td>`).join('')}<td class="t">${persen(h.total.persen)}</td></tr>
    </tbody>
  </table>
  <div class="ck-catatan">Keterangan: JK = jenis kelamin (L = laki-laki, P = perempuan). Presensi = (Hadir + Terlambat) ÷ jumlah catatan × 100%.</div>
  ${tandaTangan(h.ttd)}`;
}

async function cetakRekap() {
  // Aturan #18: peringatan bila filter belum lengkap.
  if (!S.f.kelas_id) return X.toast('Pilih kelas terlebih dahulu sebelum mencetak.');
  if (S.f.tipe === 'per_sesi' && !S.f.mapel && X.APP.sesi.role === 'guru_mapel') return X.toast('Pilih mata pelajaran terlebih dahulu.');
  if (!S.f.dari || !S.f.sampai) return X.toast('Pilih rentang tanggal terlebih dahulu.');
  if (!S.hasil || S.hasil === 'muat') await muatRekapKelas();
  const h = S.hasil;
  if (!h || h === 'muat') return;
  if (!h.siswa.length) return X.toast('Tidak ada data siswa untuk dicetak.');
  const nama = `Rekap Presensi ${h.kelas.nama_kelas}${h.mapel ? ' ' + h.mapel : ''} ${tglPendek(h.dari)}-${tglPendek(h.sampai)}`.replace(/\//g, '.');
  await cetakDokumen(dokumenRekap(h), nama);
}

/* ══════════ Rekap pribadi (kalender) ══════════ */
async function muatRekapSaya() {
  S.rekap = null; gambarIsi();
  try { S.rekap = await X.panggil(`/api/presensi-rekap-saya?bulan=${S.bulan}`); } catch (e) { galat(e); }
  gambarIsi();
}

function isiRekapSaya() {
  const { esc, ik } = X;
  const r = S.rekap;
  const [y, m] = S.bulan.split('-').map(Number);
  const jumlahHari = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const awal = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; // Senin = 0
  const hariIni = hariIniLokal();
  const sel = [];
  for (let i = 0; i < awal; i++) sel.push('<span></span>');
  for (let d = 1; d <= jumlahHari; d++) {
    const iso = `${S.bulan}-${String(d).padStart(2, '0')}`;
    const c = r?.hari?.[iso]; const w = c ? WARNA[c.status] : null;
    const akhirPekan = ((awal + d - 1) % 7) >= 5;
    sel.push(`<span class="hari ${akhirPekan ? 'libur' : ''} ${iso === hariIni ? 'kini' : ''}" ${c ? `title="${esc(c.status)}${c.keterangan ? ' — ' + esc(c.keterangan) : ''}" style="background:${w.bg};color:${w.fg}"` : ''}>${d}</span>`);
  }
  return `
  ${r ? `<section class="kartu-kontrol"><div class="tx-siswa"><b>${esc(r.nama || '')}</b><small>Kelas ${esc(r.nama_kelas || '-')}</small></div></section>` : ''}
  <section class="kalender">
    <div class="kepala-kal">
      <button class="tombol-bulat" id="pBlnKiri" aria-label="Bulan sebelumnya">${ik('kiriP')}</button>
      <h2>${BULAN[m - 1]} ${y}</h2>
      <button class="tombol-bulat" id="pBlnKanan" aria-label="Bulan berikutnya" ${S.bulan >= hariIni.slice(0, 7) ? 'disabled' : ''}>${ik('kananP')}</button>
    </div>
    <div class="grid-kal">${HARI.map((h) => `<b>${h}</b>`).join('')}${sel.join('')}</div>
    <div class="legenda">${STATUS.map((x) => `<span><i style="background:${x.bg}"></i>${x.s}</span>`).join('')}</div>
  </section>
  <section class="kalender">
    <h2 style="margin:0;font-size:15px;font-weight:800">Rekap ${BULAN[m - 1]} ${y}</h2>
    ${!r ? '<div class="kosong">Memuat…</div>' : `
    <div class="ubin-rekap">${STATUS.map((x) => `<div><span class="bulat-s" style="background:${x.bg};color:${x.fg}">${x.h}</span><small>${x.s}</small><b>${r.rekap.jumlah[x.s]}</b><small>hari</small></div>`).join('')}</div>
    <div class="akumulasi">
      <div><b>${persen(r.rekap.persen)}</b><span><strong>Akumulasi presensi</strong><small>(Hadir + Terlambat) ${r.rekap.jumlah.Hadir + r.rekap.jumlah.Terlambat} dari ${r.rekap.total} hari tercatat</small></span></div>
      <div class="batang"><i style="width:${r.rekap.persen || 0}%"></i></div>
    </div>`}
  </section>`;
}

function geserBulan(b, n) {
  const [y, m] = b.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}

/* ══════════ Peristiwa ══════════ */
function pasang() {
  const $ = X.$;
  const on = (sel, ev, fn) => $(sel)?.addEventListener(ev, fn);

  // Daftar siswa (harian & sesi)
  document.querySelectorAll('[data-status]').forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.siswa; const x = S.data.siswa.find((s) => s.siswa_id === id);
    S.ubah[id] = { status: b.dataset.status, keterangan: b.dataset.status === 'Hadir' ? '' : ketKini(x) };
    S.manual = true; rapikanUbah(x); gambarIsi();
  }));
  document.querySelectorAll('[data-ket]').forEach((inp) => inp.addEventListener('change', () => {
    const id = inp.dataset.ket; const x = S.data.siswa.find((s) => s.siswa_id === id);
    S.ubah[id] = { status: statusKini(x), keterangan: inp.value.trim() };
    S.manual = true; rapikanUbah(x); gambarIsi();
  }));
  on('#pSemuaHadir', 'click', () => {
    S.data.siswa.forEach((x) => { S.ubah[x.siswa_id] = { status: 'Hadir', keterangan: '' }; rapikanUbah(x); });
    S.manual = true; gambarIsi();
  });
  on('#pSimpan', 'click', () => (S.tab === 'sesi' ? simpanSesi() : simpanHarian()));

  // Harian
  on('#pKelas', 'change', (e) => { if (konfirmasiBuang()) { S.kelasId = e.target.value; muatHarian(); } else e.target.value = S.kelasId; });
  on('#pTanggal', 'change', (e) => {
    const v = e.target.value;
    if (!v || v > S.hariIni) { e.target.value = S.tanggal; return X.toast('Tanggal tidak boleh melewati hari ini.'); }
    if (konfirmasiBuang()) { S.tanggal = v; muatHarian(); } else e.target.value = S.tanggal;
  });

  // Per sesi
  on('#sKelas', 'change', (e) => { S.kelasId = e.target.value; muatJadwal(); });
  on('#sTanggal', 'change', (e) => {
    const v = e.target.value;
    if (!v || v > S.hariIni) { e.target.value = S.tanggal; return X.toast('Tanggal tidak boleh melewati hari ini.'); }
    S.tanggal = v; muatJadwal();
  });
  document.querySelectorAll('[data-sesi]').forEach((b) => b.addEventListener('click', () => bukaSesi(S.jadwal.sesi[Number(b.dataset.sesi)])));
  on('#sLuar', 'click', () => { S.luarJadwal = !S.luarJadwal; gambarIsi(); });
  on('#sBukaLuar', 'click', () => {
    const p = S.jadwal.pilihan[Number($('#sPilihan').value)];
    const jam = $('#sJam').value.trim().replace(/\s/g, '');
    if (!/^\d{1,2}(-\d{1,2})?$/.test(jam)) return X.toast('Isi jam ke dengan angka, misalnya 3 atau 1-3.');
    bukaSesi({ ...p, jam_ke: jam });
  });
  on('#pGantiSesi', 'click', () => { if (konfirmasiBuang()) { S.sesiAktif = null; S.data = null; S.ubah = {}; S.manual = false; muatJadwal(); } });

  // Rekap kelas
  on('#rKelas', 'change', (e) => { pilihKelasRekap(e.target.value); muatRekapKelas(); });
  on('#rTipe', 'change', (e) => { S.f.tipe = e.target.value; if (S.f.tipe === 'harian') S.f.mapel = ''; muatRekapKelas(); });
  on('#rMapel', 'change', (e) => { S.f.mapel = e.target.value; muatRekapKelas(); });
  on('#rDari', 'change', (e) => { S.f.dari = e.target.value; muatRekapKelas(); });
  on('#rSampai', 'change', (e) => { S.f.sampai = e.target.value; muatRekapKelas(); });
  on('#rCetak', 'click', cetakRekap);

  // Rekap pribadi
  on('#pBlnKiri', 'click', () => { S.bulan = geserBulan(S.bulan, -1); muatRekapSaya(); });
  on('#pBlnKanan', 'click', () => { S.bulan = geserBulan(S.bulan, 1); muatRekapSaya(); });
}
