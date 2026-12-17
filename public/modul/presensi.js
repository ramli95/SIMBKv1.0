/* Modul Presensi HISAT — absensi harian kelas & rekap pribadi siswa/orang tua. */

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

let X; // konteks dari app.js: { APP, panggil, ik, esc, toast, $, kembali }
const S = { tab: '', kelas: [], kelasId: '', tanggal: '', data: null, ubah: {}, bulan: '', rekap: null, sibuk: false };

const tglPanjang = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d)));
};
const persen = (p) => (p === null || p === undefined ? '–' : String(p).replace('.', ',') + '%');

export async function buka(konteks) {
  X = konteks;
  const s = X.APP.sesi;
  const pribadi = s.jalur === 'siswa' || s.jalur === 'ortu';
  const pengurus = (s.roles || []).some((r) => r === 'ketua_kelas' || r === 'wakil_ketua_kelas');
  S.tab = pribadi ? 'rekap' : 'kelas';
  S.punyaTabKelas = !pribadi || pengurus;
  S.punyaTabRekap = pribadi;
  // Mulai bersih setiap kali dibuka: modul ini tetap ada di memori walau pengguna berganti akun/peran.
  Object.assign(S, { kelas: [], kelasId: '', tanggal: '', hariIni: '', data: null, ubah: {}, manual: false, rekap: null, sibuk: false });
  S.bulan = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Makassar', year: 'numeric', month: '2-digit' }).format(new Date()).slice(0, 7);
  gambar();
  if (S.tab === 'rekap') muatRekap(); else muatKelas();
}

/* ══════════ Kerangka halaman ══════════ */
function gambar() {
  const { ik, esc } = X;
  const tabs = S.punyaTabKelas && S.punyaTabRekap;
  X.$('#app').innerHTML = `
  <main class="halaman">
    <header class="appbar">
      <button class="tombol-kaca" id="pKembali" aria-label="Kembali ke beranda">${ik('kiriP')}</button>
      <h1>${S.tab === 'rekap' ? 'Presensi Saya' : 'Absensi Harian'}</h1>
      <span class="ruang"></span>
    </header>
    <div class="isi-halaman">
      ${tabs ? `<div class="tab-dua" role="tablist">
        <button role="tab" aria-selected="${S.tab === 'rekap'}" data-tab="rekap">Rekap saya</button>
        <button role="tab" aria-selected="${S.tab === 'kelas'}" data-tab="kelas">Absensi kelas</button>
      </div>` : ''}
      <div id="pIsi">${S.tab === 'rekap' ? isiRekap() : isiKelas()}</div>
    </div>
  </main>`;
  X.$('#pKembali').addEventListener('click', () => {
    if (S.manual && Object.keys(S.ubah).length && !confirm('Perubahan absensi belum disimpan. Tetap keluar?')) return;
    X.kembali();
  });
  document.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => {
    S.tab = b.dataset.tab; gambar();
    if (S.tab === 'rekap' && !S.rekap) muatRekap();
    if (S.tab === 'kelas' && !S.kelas.length) muatKelas();
  }));
  pasang();
}

function gambarIsi() { const el = X.$('#pIsi'); if (el) { el.innerHTML = S.tab === 'rekap' ? isiRekap() : isiKelas(); pasang(); } }

/* ══════════ Absensi harian kelas ══════════ */
async function muatKelas() {
  try {
    const r = await X.panggil('/api/presensi-kelas');
    S.kelas = r.kelas; S.tanggal = S.tanggal || r.hari_ini; S.hariIni = r.hari_ini;
    S.kelasId = S.kelasId || (r.kelas.find((k) => k.boleh_isi) || r.kelas[0] || {}).kelas_id || '';
    if (S.kelasId) await muatHarian(); else gambarIsi();
  } catch (e) { if (e.message !== 'SESI_HABIS') { X.toast(e.message); gambarIsi(); } }
}

async function muatHarian() {
  S.data = null; S.ubah = {}; S.manual = false; gambarIsi();
  try {
    S.data = await X.panggil(`/api/presensi-harian?kelas_id=${encodeURIComponent(S.kelasId)}&tanggal=${S.tanggal}`);
    // Belum pernah diisi: semua dianggap Hadir dulu, guru tinggal mengubah yang tidak hadir.
    if (!S.data.sudah_diisi && S.data.boleh_isi) S.data.siswa.forEach((x) => { S.ubah[x.siswa_id] = { status: 'Hadir', keterangan: '' }; });
  } catch (e) { if (e.message !== 'SESI_HABIS') X.toast(e.message); }
  gambarIsi();
}

const statusKini = (x) => S.ubah[x.siswa_id]?.status ?? x.status;
const ketKini = (x) => S.ubah[x.siswa_id]?.keterangan ?? x.keterangan;

function hitung() {
  const n = Object.fromEntries(STATUS.map((x) => [x.s, 0])); let isi = 0;
  (S.data?.siswa || []).forEach((x) => { const st = statusKini(x); if (n[st] !== undefined) { n[st]++; isi++; } });
  return { n, isi, p: isi ? Math.round(((n.Hadir + n.Terlambat) / isi) * 1000) / 10 : null };
}

function isiKelas() {
  const { esc, ik } = X;
  if (!S.kelas.length && !S.data) {
    return S.tanggal ? `<div class="kosong">Peran ${esc(X.APP.sesi.peran?.nama)} belum memiliki kelas untuk absensi harian.${X.APP.sesi.role === 'guru_mapel' ? ' Absensi per sesi mapel menyusul di pembaruan berikutnya.' : ''}</div>`
      : '<div class="kosong">Memuat daftar kelas…</div>';
  }
  const d = S.data; const h = hitung();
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
    <div class="ringkas-hisat">
      ${STATUS.map((x) => `<div><span class="bulat-s" style="background:${x.bg};color:${x.fg}">${x.h}</span><b>${h.n[x.s]}</b><small>${x.s}</small></div>`).join('')}
      <div class="akum"><b>${persen(h.p)}</b><small>Presensi (H+T)</small></div>
    </div>
  </section>
  ${!d ? '<div class="kosong">Memuat daftar siswa…</div>' : `
  ${d.boleh_isi ? `<div class="info-kecil">${d.sudah_diisi ? 'Absensi tanggal ini sudah pernah diisi. Perubahan akan memperbarui data.' : 'Belum diisi. Semua siswa ditandai Hadir — ubah siswa yang tidak hadir, lalu simpan.'}
    <button class="tombol-teks" id="pSemuaHadir">Tandai semua Hadir</button></div>` : '<div class="info-kecil">Anda hanya dapat melihat absensi kelas ini.</div>'}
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
    <span>${!d.sudah_diisi ? `${d.siswa.length} siswa siap disimpan` : Object.keys(S.ubah).length ? `${Object.keys(S.ubah).length} perubahan belum disimpan` : 'Semua tersimpan'}</span>
    <button class="tombol-utama" id="pSimpan" ${Object.keys(S.ubah).length && !S.sibuk ? '' : 'disabled'}>${S.sibuk ? 'Menyimpan…' : 'Simpan absensi'}</button>
  </div>` : ''}`}`;
}

/* ══════════ Rekap pribadi (kalender) ══════════ */
async function muatRekap() {
  S.rekap = null; gambarIsi();
  try { S.rekap = await X.panggil(`/api/presensi-rekap-saya?bulan=${S.bulan}`); } catch (e) { if (e.message !== 'SESI_HABIS') X.toast(e.message); }
  gambarIsi();
}

function isiRekap() {
  const { esc, ik } = X;
  const r = S.rekap;
  const [y, m] = S.bulan.split('-').map(Number);
  const jumlahHari = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const awal = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; // Senin = 0
  const hariIni = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Makassar' }).format(new Date());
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

/* ══════════ Peristiwa ══════════ */
function pasang() {
  const $ = X.$;
  $('#pKelas')?.addEventListener('change', (e) => { if (konfirmasiBuang()) { S.kelasId = e.target.value; muatHarian(); } else e.target.value = S.kelasId; });
  $('#pTanggal')?.addEventListener('change', (e) => {
    const v = e.target.value;
    if (!v || v > S.hariIni) { e.target.value = S.tanggal; return X.toast('Tanggal tidak boleh melewati hari ini.'); }
    if (konfirmasiBuang()) { S.tanggal = v; muatHarian(); } else e.target.value = S.tanggal;
  });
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
  $('#pSemuaHadir')?.addEventListener('click', () => {
    S.data.siswa.forEach((x) => { S.ubah[x.siswa_id] = { status: 'Hadir', keterangan: '' }; rapikanUbah(x); });
    S.manual = true; gambarIsi();
  });
  $('#pSimpan')?.addEventListener('click', simpan);
  $('#pBlnKiri')?.addEventListener('click', () => { S.bulan = geserBulan(S.bulan, -1); muatRekap(); });
  $('#pBlnKanan')?.addEventListener('click', () => { S.bulan = geserBulan(S.bulan, 1); muatRekap(); });
}

/** Buang catatan perubahan yang ternyata sama dengan data tersimpan. */
function rapikanUbah(x) {
  const u = S.ubah[x.siswa_id];
  if (S.data.sudah_diisi && u && u.status === x.status && (u.keterangan || '') === (x.keterangan || '')) delete S.ubah[x.siswa_id];
}

function konfirmasiBuang() {
  return !S.manual || !Object.keys(S.ubah).length || confirm('Perubahan absensi belum disimpan. Buang perubahan?');
}

function geserBulan(b, n) {
  const [y, m] = b.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

async function simpan() {
  if (S.sibuk) return;
  const daftar = S.data.siswa.map((x) => ({ siswa_id: x.siswa_id, status: statusKini(x), keterangan: ketKini(x) || '' })).filter((x) => x.status);
  S.sibuk = true; gambarIsi();
  try {
    const r = await X.panggil('/api/presensi-simpan-harian', { kelas_id: S.kelasId, tanggal: S.tanggal, daftar });
    X.toast(`${r.pesan} Presensi ${persen(r.rekap.persen)}.`);
    S.sibuk = false;
    await muatHarian();
  } catch (e) {
    S.sibuk = false; gambarIsi();
    if (e.message !== 'SESI_HABIS') X.toast(e.message);
  }
}
