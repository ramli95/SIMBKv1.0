/* Modul Data — Data Siswa (biodata lengkap, mutasi, pengurus), Rombel & Penugasan, Pengguna, Pengaturan Sekolah. */

const DARI_MENU = {
  'Data Siswa': 'siswa', 'Siswa Binaan': 'siswa', 'Siswa Kelas': 'siswa', 'Kelompok Binaan': 'siswa', 'Kelas Diampu': 'siswa', 'Pengurus Kelas': 'siswa',
  'Rombel & Penugasan': 'kelas', 'Pengguna': 'pengguna', 'Pengaturan Sekolah': 'pengaturan'
};
const JUDUL = { siswa: 'Data Siswa', kelas: 'Rombel & Penugasan', pengguna: 'Pengguna', pengaturan: 'Pengaturan Sekolah' };
const WARNA_TINGKAT = { VII: '#1668C2', VIII: '#0C8794', IX: '#C0561D' };
const LABEL_STATUS = { aktif: 'Aktif', mutasi_keluar: 'Mutasi keluar', lulus: 'Lulus', nonaktif: 'Nonaktif', menunggu: 'Menunggu persetujuan' };

let X;
const S = {};
const hariIni = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Makassar' }).format(new Date());
const tglPendek = (iso) => { const [y, m, d] = String(iso || '').split('-'); return d ? `${d}/${m}/${y}` : ''; };
const galat = (e) => { if (e.message !== 'SESI_HABIS') X.toast(e.message); };
const tingkatDari = (nama) => (String(nama).match(/^(IX|VIII|VII)/) || [])[1] || '';

export async function buka(konteks) {
  X = konteks;
  for (const k of Object.keys(S)) delete S[k];
  Object.assign(S, {
    bagian: DARI_MENU[X.menu] || 'siswa', layar: 'daftar', daftar: null, detail: null, form: null, sibuk: false,
    f: { kelas_id: '', status: 'aktif', cari: '' }, tabKelas: 'rombel', kelas: null, guru: null, penugasan: null, grup: null, pengaturan: null,
    cariAnggota: '', hasilAnggota: []
  });
  const koor = X.APP.sesi.role === 'koordinator';
  if (['kelas', 'pengguna', 'pengaturan'].includes(S.bagian) && !koor) {
    gambarKerangka('<div class="kosong">Menu ini khusus Koordinator BK. Gunakan Alih peran bila Anda memiliki peran tersebut.</div>'); return;
  }
  muat();
}

function muat() {
  if (S.bagian === 'siswa') return muatSiswa();
  if (S.bagian === 'kelas') return muatKelas();
  if (S.bagian === 'pengguna') return muatPengguna();
  return muatPengaturan();
}

/* ══════════ Kerangka ══════════ */
function gambarKerangka(isi, judul = JUDUL[S.bagian]) {
  const { ik } = X;
  X.$('#app').innerHTML = `
  <main class="halaman">
    <header class="appbar"><button class="tombol-kaca" id="dKembali" aria-label="Kembali">${ik('kiriP')}</button><h1>${X.esc(judul)}</h1><span class="ruang"></span></header>
    <div class="isi-halaman">${isi}</div>
  </main>`;
  X.$('#dKembali').addEventListener('click', () => {
    if (S.layar === 'form' && S.detail) { S.layar = 'detail'; gambar(); return; }
    if (S.layar !== 'daftar') { S.layar = 'daftar'; S.detail = null; S.form = null; gambar(); return; }
    X.kembali();
  });
}
function gambar() {
  let isi, judul;
  if (S.bagian === 'siswa') {
    if (S.layar === 'detail') { isi = isiDetailSiswa(); judul = 'Biodata Siswa'; }
    else if (S.layar === 'form') { isi = formSiswa(); judul = S.form.siswa_id ? 'Ubah Data Siswa' : 'Tambah Siswa'; }
    else if (S.layar === 'mutasi') { isi = formMutasi(); judul = 'Mutasi Keluar'; }
    else isi = isiDaftarSiswa();
  } else if (S.bagian === 'kelas') {
    if (S.layar === 'form') { isi = S.tabKelas === 'rombel' ? formKelas() : S.tabKelas === 'penugasan' ? formPenugasan() : formGrup(); judul = { rombel: 'Data Kelas', penugasan: 'Penugasan Mengajar', grup: 'Kelompok Guru Wali' }[S.tabKelas]; }
    else isi = isiKelas();
  } else if (S.bagian === 'pengguna') {
    if (S.layar === 'form') { isi = formPengguna(); judul = S.form.user_id ? 'Ubah Akun' : 'Akun Baru'; }
    else isi = isiPengguna();
  } else isi = isiPengaturan();
  gambarKerangka(isi, judul);
  pasang();
}
const baris = (l, v) => (v ? `<div class="baris-data"><span>${l}</span><b>${X.esc(v)}</b></div>` : '');
const isian = (nama, label, nilai, attr = '') => `<label class="pilih">${label}<input data-f="${nama}" value="${X.esc(nilai ?? '')}" ${attr}></label>`;
const pilihan = (nama, label, daftar, nilai) => `<label class="pilih">${label}<select data-f="${nama}">${daftar.map(([v, l]) => `<option value="${X.esc(v)}" ${String(v) === String(nilai ?? '') ? 'selected' : ''}>${X.esc(l)}</option>`).join('')}</select></label>`;
function simpanIsian() { document.querySelectorAll('[data-f]').forEach((el) => { S.form[el.dataset.f] = el.type === 'checkbox' ? el.checked : el.value; }); }

/* ══════════ Data siswa ══════════ */
async function muatSiswa() {
  S.daftar = null; gambar();
  try {
    const r = await X.panggil(`/api/siswa-daftar?${new URLSearchParams({ status: S.f.status, kelas_id: S.f.kelas_id, cari: S.f.cari })}`);
    S.daftar = r.siswa; S.bisaUbah = r.bisa_ubah; S.bisaMutasi = r.bisa_mutasi;
    if (!S.kelasFilter || !S.f.kelas_id) S.kelasFilter = [...new Map(r.siswa.map((s) => [s.kelas_id, s.nama_kelas])).entries()].sort((a, b) => String(a[1]).localeCompare(String(b[1]), 'id', { numeric: true }));
  } catch (e) { galat(e); S.daftar = []; }
  gambar();
}

function isiDaftarSiswa() {
  const { esc, ik } = X; const d = S.daftar; const f = S.f;
  const bk = ['koordinator', 'guru_bk'].includes(X.APP.sesi.role);
  const kelompok = {};
  (d || []).forEach((s) => { (kelompok[s.nama_kelas || '–'] ||= []).push(s); });
  return `
  ${S.bisaUbah ? `<button class="tombol-utama" id="dTambahSiswa">${ik('userAdd')}Tambah siswa / mutasi masuk</button>` : ''}
  <section class="kartu-kontrol">
    <div class="baris-kontrol">
      ${(S.kelasFilter || []).length > 1 ? `<label class="pilih">Kelas<select id="fKelas"><option value="">Semua kelas</option>${S.kelasFilter.map(([id, n]) => `<option value="${esc(id)}" ${f.kelas_id === id ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>` : ''}
      ${bk ? `<label class="pilih">Status<select id="fStatus">${['aktif', 'mutasi_keluar', 'lulus', 'semua'].map((s) => `<option value="${s}" ${f.status === s ? 'selected' : ''}>${s === 'semua' ? 'Semua status' : LABEL_STATUS[s]}</option>`).join('')}</select></label>` : ''}
    </div>
    <div class="cari-siswa">${ik('cari')}<input id="fCari" placeholder="Cari nama atau NISN" value="${esc(f.cari)}"></div>
  </section>
  ${!d ? '<div class="kosong">Memuat data siswa…</div>' : !d.length ? '<div class="kosong">Tidak ada siswa pada filter ini.</div>' : `
  <div class="info-kecil">${d.length} siswa · L ${d.filter((s) => s.jk === 'L').length} · P ${d.filter((s) => s.jk === 'P').length}</div>
  ${Object.entries(kelompok).map(([kelas, isi]) => `
    <h2 class="judul-bagian"><i class="titik-jenis" style="background:${WARNA_TINGKAT[tingkatDari(kelas)] || '#888'}"></i>${esc(kelas)} <small>(${isi.length})</small></h2>
    <ul class="daftar-siswa-data">${isi.map((s) => `
      <li><button data-siswa="${esc(s.siswa_id)}">
        <span class="av-siswa ${s.jk === 'L' ? 'l' : 'p'}">${esc(String(s.nama).trim().charAt(0))}</span>
        <span class="tx"><b>${esc(s.nama)}</b><small>NISN ${esc(s.nisn || '-')} · ${esc(s.jk || '-')}${s.status !== 'aktif' ? ' · ' + esc(LABEL_STATUS[s.status] || s.status) : ''}</small></span>
        ${s.ketua ? '<span class="lencana-st kat">Ketua</span>' : s.wakil ? '<span class="lencana-st kat">Wakil</span>' : ''}
      </button></li>`).join('')}</ul>`).join('')}`}`;
}

async function bukaSiswa(id) {
  S.layar = 'detail'; S.detail = null; gambar();
  try { S.detail = await X.panggil(`/api/siswa-detail?id=${encodeURIComponent(id)}`); } catch (e) { galat(e); S.layar = 'daftar'; }
  gambar(); window.scrollTo(0, 0);
}

function bagianData(judul, ikon, isi) { return isi.replace(/\s/g, '') ? `<section class="kartu-kontrol"><h3 class="judul-kartu">${X.ik(ikon)}${judul}</h3>${isi}</section>` : ''; }

function isiDetailSiswa() {
  const { esc, ik } = X; const s = S.detail;
  if (!s) return '<div class="kosong">Memuat biodata…</div>';
  const o = s.ortu || {}, dm = s.domisili || {}, p = s.periodik || {}, r = s.riwayat_sekolah || {};
  const bk = ['koordinator', 'guru_bk'].includes(X.APP.sesi.role) && s.status === 'aktif';
  const ya = (v) => String(v).toLowerCase() === 'ya';
  return `
  <section class="kartu-kontrol kartu-identitas">
    <div class="foto-besar"><b>${esc(String(s.nama).trim().charAt(0))}</b></div>
    <div class="identitas-profil"><h2>${esc(s.nama)}</h2><p>${esc(s.nama_kelas)} · NISN ${esc(s.nisn || '-')}</p></div>
    <div class="cip-peran-daftar">
      <span>${esc(LABEL_STATUS[s.status] || s.status)}</span>${ya(s.is_ketua_kelas) ? '<span>Ketua Kelas</span>' : ''}${ya(s.is_wakil_ketua_kelas) ? '<span>Wakil Ketua Kelas</span>' : ''}
      ${s.grup_wali.map((g) => `<span>${esc(g)}</span>`).join('')}
    </div>
  </section>
  ${bagianData('Identitas', 'idc', baris('NIS', s.nis) + baris('Jenis kelamin', s.jk === 'L' ? 'Laki-laki' : s.jk === 'P' ? 'Perempuan' : s.jk) + baris('Tempat, tanggal lahir', [s.tempat_lahir, tglPendek(s.tgl_lahir)].filter(Boolean).join(', '))
    + baris('Agama', s.agama) + baris('NIK', s.nik_siswa) + baris('No. KK', s.no_kk) + baris('Anak ke / saudara', [s.anak_ke, s.jumlah_saudara].filter(Boolean).join(' dari '))
    + baris('Suku / asal daerah', [s.suku_bangsa, s.asal_daerah].filter(Boolean).join(' · ')) + baris('No. HP', s.no_hp) + baris('Email', s.email_siswa)
    + baris('Wali kelas', s.wali_kelas) + baris('Guru BK', s.guru_bk) + baris('Tanggal masuk', tglPendek(s.tgl_masuk)) + baris('Sekolah asal', s.sekolah_asal)
    + baris('Mutasi keluar', s.status === 'mutasi_keluar' ? `${tglPendek(s.tgl_mutasi)} ke ${s.sekolah_tujuan}${s.alasan_mutasi ? ' (' + s.alasan_mutasi + ')' : ''}` : ''))}
  ${bagianData('Orang tua / wali', 'heart', baris('Ayah', [o.nama_ayah || s.nama_ayah, o.status_ayah].filter(Boolean).join(' · ')) + baris('Pekerjaan / HP ayah', [o.pekerjaan_ayah, o.no_hp_ayah].filter(Boolean).join(' · '))
    + baris('Ibu', [o.nama_ibu || s.nama_ibu, o.status_ibu].filter(Boolean).join(' · ')) + baris('Pekerjaan / HP ibu', [o.pekerjaan_ibu, o.no_hp_ibu].filter(Boolean).join(' · '))
    + baris('Wali', [o.nama_wali || s.nama_wali, o.hubungan_wali].filter(Boolean).join(' · ')) + baris('HP orang tua', s.no_hp_ortu) + baris('NIK ayah / ibu', [o.nik_ayah, o.nik_ibu].filter(Boolean).join(' / ')))}
  ${bagianData('Domisili', 'rumah', baris('Alamat', [dm.alamat_domisili || s.alamat, dm.rt && `RT ${dm.rt}`, dm.rw && `RW ${dm.rw}`, dm.kelurahan, dm.kecamatan, dm.kota_kab].filter(Boolean).join(', '))
    + baris('Tinggal bersama', dm.tinggal_bersama) + baris('Transportasi', dm.transportasi) + baris('Jarak / waktu tempuh', [dm.jarak_ke_sekolah, dm.waktu_tempuh].filter(Boolean).join(' · ')))}
  ${bagianData('Data periodik & kesehatan', 'star', baris('Tinggi / berat', [p.tinggi_badan && `${p.tinggi_badan} cm`, p.berat_badan && `${p.berat_badan} kg`].filter(Boolean).join(' · ')) + baris('Golongan darah', p.golongan_darah)
    + baris('Penyakit', [p.penyakit_tetap, p.penyakit_menular].filter(Boolean).join(', ')) + baris('Alergi', p.riwayat_alergi) + baris('Riwayat sakit', p.riwayat_sakit))}
  ${bagianData('Riwayat sekolah', 'school', baris('SD asal', [r.nama_sd_asal, r.tahun_lulus_sd && `lulus ${r.tahun_lulus_sd}`].filter(Boolean).join(' · ')) + baris('Status pendaftaran', r.status_pendaftaran) + baris('PAUD / TK', [ya(r.pernah_paud) && 'PAUD', ya(r.pernah_tk) && 'TK'].filter(Boolean).join(', ')))}
  ${s.kontak_darurat.length ? bagianData('Kontak darurat', 'mail', s.kontak_darurat.map((k) => baris(k.hubungan || 'Kontak', [k.nama, k.no_hp].filter(Boolean).join(' · '))).join('')) : ''}
  ${s.catatan ? `<section class="kartu-kontrol"><div class="blok-teks"><span>Catatan</span><p>${esc(s.catatan)}</p></div></section>` : ''}
  <p class="ket-kartu" style="margin:0 4px">Biodata lengkap (orang tua, domisili, kesehatan) diisi siswa melalui menu Biodata di akunnya.</p>
  ${s.bisa_ubah || bk ? `<section class="kartu-kontrol aksi-akun">
    ${s.bisa_ubah ? `<button class="tombol-kedua" id="dUbahSiswa">${ik('note')}Ubah data</button>` : ''}
    ${bk ? `<button class="tombol-kedua" data-pengurus="ketua" data-jadi="${!ya(s.is_ketua_kelas)}">${ik('crown')}${ya(s.is_ketua_kelas) ? 'Lepas jabatan Ketua Kelas' : 'Jadikan Ketua Kelas'}</button>
      <button class="tombol-kedua" data-pengurus="wakil" data-jadi="${!ya(s.is_wakil_ketua_kelas)}">${ik('crown')}${ya(s.is_wakil_ketua_kelas) ? 'Lepas jabatan Wakil Ketua' : 'Jadikan Wakil Ketua Kelas'}</button>
      <button class="tombol-kedua bahaya" id="dMutasi">Catat mutasi keluar</button>` : ''}
  </section>` : ''}`;
}

async function bukaFormSiswa(d) {
  if (!S.kelas) { try { S.kelas = (await X.panggil('/api/kelas-daftar')).kelas; } catch (e) { return galat(e); } }
  S.form = d ? { ...d } : { jk: 'L', tgl_masuk: hariIni(), kelas_id: S.f.kelas_id || '' };
  S.layar = 'form'; gambar(); window.scrollTo(0, 0);
}

function formSiswa() {
  const { ik } = X; const f = S.form;
  const kelas = (S.kelas || []).map((k) => [k.kelas_id, k.nama_kelas]);
  return `<section class="kartu-kontrol form-tumpuk">
    ${isian('nama', 'Nama lengkap', f.nama, 'maxlength="150"')}
    <div class="baris-kontrol">${isian('nisn', 'NISN (10 digit)', f.nisn, 'inputmode="numeric" maxlength="10"')}${isian('nis', 'NIS', f.nis, 'maxlength="20"')}</div>
    <div class="baris-kontrol">${pilihan('jk', 'Jenis kelamin', [['L', 'Laki-laki'], ['P', 'Perempuan']], f.jk)}${pilihan('kelas_id', 'Kelas', [['', 'Pilih kelas'], ...kelas], f.kelas_id)}</div>
    <div class="baris-kontrol">${isian('tempat_lahir', 'Tempat lahir', f.tempat_lahir)}<label class="pilih">Tanggal lahir<input type="date" data-f="tgl_lahir" value="${X.esc(f.tgl_lahir || '')}" max="${hariIni()}"></label></div>
    <div class="baris-kontrol">${pilihan('agama', 'Agama', [['', '—'], ...['Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Konghucu'].map((a) => [a, a])], f.agama)}${isian('no_hp', 'No. HP siswa', f.no_hp, 'inputmode="tel"')}</div>
    <div class="baris-kontrol">${isian('nik_siswa', 'NIK siswa', f.nik_siswa, 'inputmode="numeric" maxlength="16"')}${isian('no_kk', 'No. KK', f.no_kk, 'inputmode="numeric" maxlength="16"')}</div>
    ${isian('alamat', 'Alamat', f.alamat, 'maxlength="300"')}
    <div class="baris-kontrol">${isian('nama_ayah', 'Nama ayah', f.nama_ayah)}${isian('nama_ibu', 'Nama ibu', f.nama_ibu)}</div>
    <div class="baris-kontrol">${isian('nama_wali', 'Nama wali', f.nama_wali)}${isian('no_hp_ortu', 'No. HP orang tua', f.no_hp_ortu, 'inputmode="tel"')}</div>
    ${!f.siswa_id ? `<div class="baris-kontrol"><label class="pilih">Tanggal masuk<input type="date" data-f="tgl_masuk" value="${X.esc(f.tgl_masuk || '')}" max="${hariIni()}"></label>${isian('sekolah_asal', 'Sekolah asal (isi bila mutasi masuk)', f.sekolah_asal)}</div>` : ''}
    <label class="pilih">Catatan<textarea data-f="catatan" rows="2">${X.esc(f.catatan || '')}</textarea></label>
    <button class="tombol-utama" id="dSimpanSiswa" ${S.sibuk ? 'disabled' : ''}>${ik('ok')}${S.sibuk ? 'Menyimpan…' : 'Simpan'}</button>
  </section>`;
}

function formMutasi() {
  const { ik, esc } = X; const s = S.detail;
  return `<section class="kartu-kontrol form-tumpuk">
    <p class="ket-kartu">${esc(s.nama)} (${esc(s.nama_kelas)}) akan berstatus mutasi keluar. Data dan riwayat layanannya tetap tersimpan.</p>
    <label class="pilih">Tanggal mutasi<input type="date" id="mTgl" value="${hariIni()}" max="${hariIni()}"></label>
    <label class="pilih">Sekolah tujuan<input id="mTujuan" maxlength="150"></label>
    <label class="pilih">Alasan<textarea id="mAlasan" rows="3"></textarea></label>
    <button class="tombol-utama" id="dSimpanMutasi">${ik('ok')}Simpan mutasi</button>
  </section>`;
}

/* ══════════ Rombel, penugasan, kelompok guru wali ══════════ */
async function muatKelas() {
  gambar();
  try {
    const [k, g] = await Promise.all([X.panggil('/api/kelas-daftar'), S.guru ? { guru: S.guru } : X.panggil('/api/guru-daftar')]);
    S.kelas = k.kelas; S.guru = g.guru;
    if (S.tabKelas === 'penugasan') S.penugasan = (await X.panggil(`/api/penugasan-daftar?kelas_id=${encodeURIComponent(S.f.kelas_id || S.kelas[0]?.kelas_id || '')}`)).penugasan;
    if (S.tabKelas === 'grup') S.grup = (await X.panggil('/api/grup-wali-daftar')).grup;
  } catch (e) { galat(e); }
  gambar();
}

function isiKelas() {
  const { esc, ik } = X; const t = S.tabKelas;
  const tab = `<div class="tab-dua tab-3" role="tablist">${[['rombel', 'Rombel'], ['penugasan', 'Penugasan'], ['grup', 'Guru wali']].map(([id, l]) => `<button role="tab" aria-selected="${t === id}" data-tabkelas="${id}">${l}</button>`).join('')}</div>`;
  if (!S.kelas) return tab + '<div class="kosong">Memuat…</div>';
  if (t === 'rombel') {
    const tot = S.kelas.reduce((a, k) => a + k.jumlah_siswa, 0);
    return `${tab}<button class="tombol-utama" id="dTambah">${ik('school')}Tambah kelas</button>
    <div class="info-kecil">${S.kelas.length} kelas · ${tot} siswa aktif</div>
    <ul class="daftar-kasus">${S.kelas.map((k) => `<li><button class="kartu-kasus" data-kelas="${esc(k.kelas_id)}">
      <span class="kepala-kasus"><b><i class="titik-jenis" style="background:${WARNA_TINGKAT[k.tingkat || tingkatDari(k.nama_kelas)] || '#888'}"></i>${esc(k.nama_kelas)}</b><span class="lencana-st kat">${k.jumlah_siswa} siswa</span></span>
      <span class="sub">Wali: ${esc(k.nama_wali_kelas || '— belum ditetapkan')} · BK: ${esc(k.nama_guru_bk || '—')}</span>
      <span class="kaki">L ${k.laki} · P ${k.perempuan}${k.ketua ? ' · Ketua: ' + esc(k.ketua) : ''}${k.wakil ? ' · Wakil: ' + esc(k.wakil) : ''}</span>
    </button></li>`).join('')}</ul>`;
  }
  if (t === 'penugasan') {
    const kid = S.f.kelas_id || S.kelas[0]?.kelas_id || '';
    const perHari = {};
    (S.penugasan || []).forEach((p) => { (perHari[p.hari] ||= []).push(p); });
    return `${tab}
    <section class="kartu-kontrol"><label class="pilih">Kelas<select id="fKelasTugas">${S.kelas.map((k) => `<option value="${esc(k.kelas_id)}" ${k.kelas_id === kid ? 'selected' : ''}>${esc(k.nama_kelas)}</option>`).join('')}</select></label></section>
    <button class="tombol-utama" id="dTambah">${ik('clock')}Tambah jadwal mengajar</button>
    ${!S.penugasan ? '<div class="kosong">Memuat…</div>' : !S.penugasan.length ? '<div class="kosong">Belum ada penugasan untuk kelas ini.</div>' : Object.entries(perHari).map(([h, isi]) => `
      <h2 class="judul-bagian">${esc(h)}</h2>
      <ul class="daftar-sesi">${isi.map((p) => `<li><div class="kartu-sesi">
        <span class="jam-sesi"><small>Jam ke</small><b>${p.jam_ke_mulai}${p.jam_ke_selesai && p.jam_ke_selesai !== p.jam_ke_mulai ? '-' + p.jam_ke_selesai : ''}</b></span>
        <span class="tx"><b>${esc(p.mapel)}</b><small>${esc(p.nama_guru)}</small></span>
        <button class="tombol-teks bahaya" data-hapus-tugas="${esc(p.penugasan_id)}">Hapus</button>
      </div></li>`).join('')}</ul>`).join('')}`;
  }
  return `${tab}<button class="tombol-utama" id="dTambah">${ik('users')}Buat kelompok guru wali</button>
    ${!S.grup ? '<div class="kosong">Memuat…</div>' : !S.grup.length ? '<div class="kosong">Belum ada kelompok guru wali.</div>' : `<ul class="daftar-kasus">${S.grup.map((g) => `<li><button class="kartu-kasus" data-grup="${esc(g.grup_id)}">
      <span class="kepala-kasus"><b>${esc(g.nama_grup)}</b><span class="lencana-st kat">${g.anggota.length} siswa</span></span>
      <span class="sub">Guru wali: ${esc(g.nama_guru || '-')}</span>
      <span class="kaki">${esc(g.anggota.slice(0, 6).map((a) => a.nama).join(', '))}${g.anggota.length > 6 ? ', …' : ''}</span>
    </button></li>`).join('')}</ul>`}`;
}

const pilihanGuru = (peran) => [['', '— pilih —'], ...(S.guru || []).filter((g) => !peran || peran.some((r) => g.roles.includes(r)) || true).map((g) => [g.user_id, g.nama])];

function formKelas() {
  const { ik } = X; const f = S.form;
  const waliLain = new Set(S.kelas.filter((k) => k.kelas_id !== f.kelas_id && k.wali_kelas_user_id).map((k) => k.wali_kelas_user_id));
  const guruWali = [['', '— belum ditetapkan —'], ...(S.guru || []).filter((g) => !waliLain.has(g.user_id)).map((g) => [g.user_id, g.nama])];
  const guruBk = [['', '— belum ditetapkan —'], ...(S.guru || []).filter((g) => g.roles.includes('guru_bk') || g.roles.includes('koordinator')).map((g) => [g.user_id, g.nama])];
  return `<section class="kartu-kontrol form-tumpuk">
    <div class="baris-kontrol">${isian('nama_kelas', 'Nama kelas', f.nama_kelas, 'maxlength="30" placeholder="mis. VII-A"')}${pilihan('tingkat', 'Tingkat', [['', '—'], ['VII', 'VII'], ['VIII', 'VIII'], ['IX', 'IX']], f.tingkat)}</div>
    ${pilihan('wali_kelas_user_id', 'Wali kelas', guruWali, f.wali_kelas_user_id)}
    <p class="ket-kartu">Guru yang sudah menjadi wali kelas lain tidak ditampilkan.</p>
    ${pilihan('guru_bk_user_id', 'Guru BK pembina', guruBk, f.guru_bk_user_id)}
    <button class="tombol-utama" id="dSimpanKelas">${ik('ok')}Simpan kelas</button>
    ${f.kelas_id ? '<button class="tombol-kedua bahaya" id="dHapusKelas">Nonaktifkan kelas</button>' : ''}
  </section>`;
}

function formPenugasan() {
  const { ik } = X; const f = S.form;
  const jam = Array.from({ length: 12 }, (_, i) => [String(i + 1), String(i + 1)]);
  return `<section class="kartu-kontrol form-tumpuk">
    ${pilihan('kelas_id', 'Kelas', S.kelas.map((k) => [k.kelas_id, k.nama_kelas]), f.kelas_id)}
    ${pilihan('user_id', 'Guru', pilihanGuru(), f.user_id)}
    ${isian('mapel', 'Mata pelajaran', f.mapel, 'maxlength="80" list="dlMapel"')}
    <datalist id="dlMapel">${[...new Set((S.guru || []).map((g) => g.mapel).filter(Boolean))].map((m) => `<option value="${X.esc(m)}">`).join('')}</datalist>
    ${pilihan('hari', 'Hari', ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'].map((h) => [h, h]), f.hari)}
    <div class="baris-kontrol">${pilihan('jam_ke_mulai', 'Jam ke (mulai)', jam, f.jam_ke_mulai)}${pilihan('jam_ke_selesai', 'Sampai jam ke', jam, f.jam_ke_selesai)}</div>
    <button class="tombol-utama" id="dSimpanTugas">${ik('ok')}Simpan penugasan</button>
  </section>`;
}

function formGrup() {
  const { ik, esc } = X; const f = S.form;
  return `<section class="kartu-kontrol form-tumpuk">
    ${isian('nama_grup', 'Nama kelompok', f.nama_grup, 'maxlength="80"')}
    ${pilihan('guru_wali_user_id', 'Guru wali', pilihanGuru(), f.guru_wali_user_id)}
    <div class="pilih">Anggota (${f.anggota.length} siswa)
      ${f.anggota.length ? `<div class="cip-siswa">${f.anggota.map((a) => `<span>${esc(a.nama)}<button type="button" data-lepas-anggota="${esc(a.siswa_id)}">×</button></span>`).join('')}</div>` : ''}
      <div class="cari-siswa">${ik('cari')}<input id="dCariAnggota" placeholder="Ketik nama siswa untuk menambah" value="${esc(S.cariAnggota)}" autocomplete="off"></div>
      ${S.hasilAnggota.length ? `<ul class="hasil-cari">${S.hasilAnggota.map((s) => `<li><button type="button" data-tambah-anggota="${esc(s.siswa_id)}"><b>${esc(s.nama)}</b><small>${esc(s.nama_kelas)}</small></button></li>`).join('')}</ul>` : ''}
    </div>
    ${isian('deskripsi', 'Keterangan', f.deskripsi, 'maxlength="300"')}
    <button class="tombol-utama" id="dSimpanGrup">${ik('ok')}Simpan kelompok</button>
    ${f.grup_id ? '<button class="tombol-kedua bahaya" id="dHapusGrup">Hapus kelompok</button>' : ''}
  </section>`;
}

/* ══════════ Pengguna ══════════ */
async function muatPengguna() {
  S.daftar = null; gambar();
  try { const r = await X.panggil('/api/pengguna-daftar'); S.daftar = r.pengguna; S.peran = r.peran; } catch (e) { galat(e); S.daftar = []; }
  gambar();
}

function isiPengguna() {
  const { esc, ik } = X; const d = S.daftar; const q = S.f.cari.toLowerCase();
  const tampil = (d || []).filter((u) => (!q || `${u.nama} ${u.username}`.toLowerCase().includes(q)) && (S.f.status === 'semua' || !S.f.status || u.status === S.f.status || (S.f.status === 'aktif' && u.status === 'menunggu')));
  const warna = Object.fromEntries((S.peran || []).map((p) => [p.id, p]));
  return `<button class="tombol-utama" id="dTambah">${ik('userAdd')}Buat akun baru</button>
  <section class="kartu-kontrol">
    <div class="baris-kontrol"><label class="pilih">Status<select id="fStatusAkun">${[['aktif', 'Aktif & menunggu'], ['nonaktif', 'Nonaktif'], ['semua', 'Semua']].map(([v, l]) => `<option value="${v}" ${S.f.status === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
    <div class="cari-siswa">${ik('cari')}<input id="fCariAkun" placeholder="Cari nama atau nama pengguna" value="${esc(S.f.cari)}"></div>
  </section>
  ${!d ? '<div class="kosong">Memuat…</div>' : `<div class="info-kecil">${tampil.length} akun · ${d.filter((u) => u.email).length} memiliki email</div>
  <ul class="daftar-kasus">${tampil.map((u) => `<li><button class="kartu-kasus" data-akun="${esc(u.user_id)}">
    <span class="kepala-kasus"><b>${esc(u.nama)}</b>${u.status !== 'aktif' ? `<span class="lencana-st" style="background:${u.status === 'menunggu' ? '#FFF4DB' : '#EEF1F6'};color:${u.status === 'menunggu' ? '#7A5200' : '#3B4A63'}">${esc(LABEL_STATUS[u.status] || u.status)}</span>` : ''}</span>
    <span class="sub">@${esc(u.username)}${u.wali_kelas ? ' · Wali ' + esc(u.wali_kelas) : ''}${u.mapel ? ' · ' + esc(u.mapel) : ''}</span>
    <span class="kaki">${u.roles.map((r) => `<span class="cip-akun" style="color:${warna[r]?.warna};border-color:${warna[r]?.warna}55">${esc(warna[r]?.nama || r)}</span>`).join('')}
      ${u.sandi_sementara ? '<span class="cip-akun peringatan">Sandi sementara</span>' : ''}${!u.email ? '<span class="cip-akun">Tanpa email</span>' : ''}
      · ${u.last_login ? 'Masuk ' + esc(tglPendek(String(u.last_login).slice(0, 10))) : 'Belum pernah masuk'}</span>
  </button></li>`).join('')}</ul>`}`;
}

function formPengguna() {
  const { ik, esc } = X; const f = S.form;
  return `<section class="kartu-kontrol form-tumpuk">
    ${isian('nama', 'Nama lengkap dan gelar', f.nama, 'maxlength="150"')}
    <div class="baris-kontrol">${isian('username', 'Nama pengguna', f.username, 'maxlength="60" autocapitalize="off"')}${isian('nip', 'NIP (18 digit, opsional)', f.nip, 'inputmode="numeric" maxlength="18"')}</div>
    <div class="baris-kontrol">${isian('email', 'Email (untuk lupa sandi)', f.email, 'type="email" maxlength="120"')}${isian('no_hp', 'No. HP', f.no_hp, 'inputmode="tel"')}</div>
    <div class="baris-kontrol">${isian('mapel', 'Mata pelajaran', f.mapel, 'maxlength="80"')}<label class="pilih">Tanggal lahir<input type="date" data-f="tgl_lahir" value="${esc(f.tgl_lahir || '')}"></label></div>
    <div class="pilih">Peran (boleh lebih dari satu)
      <div class="kisi-kelas peran">${(S.peran || []).map((p) => `<label><input type="checkbox" data-peran="${p.id}" ${f.roles.includes(p.id) ? 'checked' : ''}>${esc(p.nama)}</label>`).join('')}</div>
    </div>
    ${pilihan('role_utama', 'Peran utama saat masuk', (S.peran || []).filter((p) => f.roles.includes(p.id)).map((p) => [p.id, p.nama]), f.role_utama)}
    ${!f.user_id ? isian('sandi', 'Kata sandi awal (kosongkan agar dibuat otomatis)', '', 'type="text" autocomplete="off"') : ''}
    <button class="tombol-utama" id="dSimpanAkun" ${S.sibuk ? 'disabled' : ''}>${ik('ok')}${S.sibuk ? 'Menyimpan…' : 'Simpan akun'}</button>
  </section>
  ${f.user_id ? `<section class="kartu-kontrol aksi-akun">
    ${f.status === 'menunggu' ? `<button class="tombol-utama" data-status-akun="aktif">${ik('setuju')}Setujui pendaftaran</button>` : ''}
    <button class="tombol-kedua" id="dResetSandi">${ik('kunci')}Atur ulang kata sandi</button>
    ${f.status === 'aktif' ? '<button class="tombol-kedua bahaya" data-status-akun="nonaktif">Nonaktifkan akun</button>' : f.status === 'nonaktif' ? `<button class="tombol-kedua" data-status-akun="aktif">${ik('ok')}Aktifkan kembali</button>` : ''}
  </section>` : ''}`;
}

function tampilSandi(judul, username, sandi) {
  alert(`${judul}\n\nNama pengguna: ${username}\nKata sandi sementara: ${sandi}\n\nCatat dan serahkan kepada pemilik akun. Kata sandi ini hanya ditampilkan sekali dan wajib diganti saat masuk pertama.`);
}

/* ══════════ Pengaturan sekolah ══════════ */
async function muatPengaturan() {
  gambar();
  try { S.pengaturan = (await X.panggil('/api/pengaturan')).kolom; } catch (e) { galat(e); S.pengaturan = []; }
  gambar();
}
function isiPengaturan() {
  const { esc, ik } = X;
  if (!S.pengaturan) return '<div class="kosong">Memuat pengaturan…</div>';
  const grup = [['Identitas sekolah', ['nama_sekolah', 'npsn_sekolah', 'akreditasi_sekolah', 'alamat_sekolah', 'kode_pos_sekolah', 'telepon_sekolah', 'email_sekolah', 'website_sekolah']],
    ['Kop & tanda tangan', ['nama_pemerintah', 'nama_dinas', 'kota_ttd', 'nama_kepala_sekolah', 'nip_kepala_sekolah', 'nama_koordinator_bk', 'logo_url', 'logo_kiri_url', 'logo_kanan_url']],
    ['Tahun ajaran & sistem', ['tahun_ajaran_aktif', 'semester_aktif', 'jam_batas_absen', 'durasi_sesi_jam', 'folder_drive_id']]];
  const k = Object.fromEntries(S.pengaturan.map((x) => [x.key, x]));
  return grup.map(([judul, kunci]) => `<section class="kartu-kontrol form-tumpuk"><h3 class="judul-kartu">${ik('gear')}${judul}</h3>
    ${kunci.filter((x) => k[x]).map((x) => x === 'semester_aktif'
      ? `<label class="pilih">${esc(k[x].label)}<select data-set="${x}"><option ${k[x].value === 'Ganjil' ? 'selected' : ''}>Ganjil</option><option ${k[x].value === 'Genap' ? 'selected' : ''}>Genap</option></select></label>`
      : `<label class="pilih">${esc(k[x].label)}<input data-set="${x}" value="${esc(k[x].value)}" maxlength="500"></label>${/logo/.test(x) && k[x].value ? `<img class="pratinjau-logo" src="${esc(k[x].value)}" alt="" referrerpolicy="no-referrer">` : ''}`).join('')}
  </section>`).join('') + `<button class="tombol-utama" id="dSimpanSetelan" ${S.sibuk ? 'disabled' : ''}>${ik('ok')}${S.sibuk ? 'Menyimpan…' : 'Simpan pengaturan'}</button>`;
}

/* ══════════ Peristiwa ══════════ */
async function aksi(jalur, data, sesudah) {
  S.sibuk = true;
  try { const r = await X.panggil(jalur, data); X.toast(r.pesan); S.sibuk = false; await sesudah(r); }
  catch (e) { S.sibuk = false; gambar(); galat(e); }
}
let tunda;
function pasang() {
  const $ = X.$; const on = (sel, ev, fn) => $(sel)?.addEventListener(ev, fn);
  // siswa
  on('#fKelas', 'change', (e) => { S.f.kelas_id = e.target.value; muatSiswa(); });
  on('#fStatus', 'change', (e) => { S.f.status = e.target.value; S.kelasFilter = null; muatSiswa(); });
  on('#fCari', 'input', (e) => { clearTimeout(tunda); tunda = setTimeout(() => { S.f.cari = e.target.value; muatSiswa().then(() => { const i = $('#fCari'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }); }, 400); });
  document.querySelectorAll('[data-siswa]').forEach((b) => b.addEventListener('click', () => bukaSiswa(b.dataset.siswa)));
  on('#dTambahSiswa', 'click', () => bukaFormSiswa(null));
  on('#dUbahSiswa', 'click', () => bukaFormSiswa(S.detail));
  on('#dSimpanSiswa', 'click', () => { simpanIsian(); gambar(); aksi('/api/siswa-simpan', S.form, (r) => bukaSiswa(r.siswa_id)); });
  document.querySelectorAll('[data-pengurus]').forEach((b) => b.addEventListener('click', () => aksi('/api/siswa-pengurus', { id: S.detail.siswa_id, jabatan: b.dataset.pengurus, jadi: b.dataset.jadi === 'true' }, () => bukaSiswa(S.detail.siswa_id))));
  on('#dMutasi', 'click', () => { S.layar = 'mutasi'; gambar(); });
  on('#dSimpanMutasi', 'click', () => {
    if (!confirm('Catat mutasi keluar untuk siswa ini?')) return;
    aksi('/api/siswa-mutasi-keluar', { id: S.detail.siswa_id, tanggal: $('#mTgl').value, sekolah_tujuan: $('#mTujuan').value, alasan: $('#mAlasan').value }, () => bukaSiswa(S.detail.siswa_id));
  });
  // kelas
  document.querySelectorAll('[data-tabkelas]').forEach((b) => b.addEventListener('click', () => { S.tabKelas = b.dataset.tabkelas; S.penugasan = null; S.grup = null; muatKelas(); }));
  on('#fKelasTugas', 'change', (e) => { S.f.kelas_id = e.target.value; S.penugasan = null; muatKelas(); });
  document.querySelectorAll('[data-kelas]').forEach((b) => b.addEventListener('click', () => { S.form = { ...S.kelas.find((k) => k.kelas_id === b.dataset.kelas) }; S.layar = 'form'; gambar(); }));
  document.querySelectorAll('[data-grup]').forEach((b) => b.addEventListener('click', () => { const g = S.grup.find((x) => x.grup_id === b.dataset.grup); S.form = { ...g, anggota: [...g.anggota] }; S.cariAnggota = ''; S.hasilAnggota = []; S.layar = 'form'; gambar(); }));
  on('#dTambah', 'click', () => {
    if (S.bagian === 'pengguna') S.form = { roles: ['guru_mapel'], role_utama: 'guru_mapel' };
    else if (S.tabKelas === 'rombel') S.form = {};
    else if (S.tabKelas === 'penugasan') S.form = { kelas_id: S.f.kelas_id || S.kelas[0]?.kelas_id, hari: 'Senin', jam_ke_mulai: '1', jam_ke_selesai: '2' };
    else { S.form = { anggota: [] }; S.cariAnggota = ''; S.hasilAnggota = []; }
    S.layar = 'form'; gambar(); window.scrollTo(0, 0);
  });
  const kembaliKelas = () => { S.layar = 'daftar'; S.penugasan = null; S.grup = null; return muatKelas(); };
  on('#dSimpanKelas', 'click', () => { simpanIsian(); aksi('/api/kelas-simpan', S.form, kembaliKelas); });
  on('#dHapusKelas', 'click', () => { if (confirm('Nonaktifkan kelas ini?')) aksi('/api/kelas-hapus', { id: S.form.kelas_id }, kembaliKelas); });
  on('#dSimpanTugas', 'click', () => { simpanIsian(); S.f.kelas_id = S.form.kelas_id; aksi('/api/penugasan-simpan', S.form, kembaliKelas); });
  document.querySelectorAll('[data-hapus-tugas]').forEach((b) => b.addEventListener('click', () => { if (confirm('Hapus penugasan ini?')) aksi('/api/penugasan-hapus', { id: b.dataset.hapusTugas }, () => { S.penugasan = null; return muatKelas(); }); }));
  on('#dSimpanGrup', 'click', () => { simpanIsian(); aksi('/api/grup-wali-simpan', { ...S.form, siswa_ids: S.form.anggota.map((a) => a.siswa_id) }, kembaliKelas); });
  on('#dHapusGrup', 'click', () => { if (confirm('Hapus kelompok ini?')) aksi('/api/grup-wali-hapus', { id: S.form.grup_id }, kembaliKelas); });
  document.querySelectorAll('[data-lepas-anggota]').forEach((b) => b.addEventListener('click', () => { simpanIsian(); S.form.anggota = S.form.anggota.filter((a) => a.siswa_id !== b.dataset.lepasAnggota); gambar(); }));
  document.querySelectorAll('[data-tambah-anggota]').forEach((b) => b.addEventListener('click', () => {
    const s = S.hasilAnggota.find((x) => x.siswa_id === b.dataset.tambahAnggota); simpanIsian();
    if (s) S.form.anggota.push({ siswa_id: s.siswa_id, nama: s.nama }); S.hasilAnggota = []; S.cariAnggota = ''; gambar();
  }));
  on('#dCariAnggota', 'input', (e) => {
    S.cariAnggota = e.target.value; clearTimeout(tunda);
    if (S.cariAnggota.trim().length < 2) return;
    tunda = setTimeout(async () => {
      try { const r = await X.panggil(`/api/kasus-siswa?${new URLSearchParams({ q: S.cariAnggota.trim(), untuk: 'catatan' })}`); S.hasilAnggota = r.siswa.filter((s) => !S.form.anggota.some((a) => a.siswa_id === s.siswa_id)); } catch (err) { galat(err); }
      simpanIsian(); gambar(); const i = $('#dCariAnggota'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
    }, 300);
  });
  // pengguna
  on('#fStatusAkun', 'change', (e) => { S.f.status = e.target.value; gambar(); });
  on('#fCariAkun', 'input', (e) => { clearTimeout(tunda); tunda = setTimeout(() => { S.f.cari = e.target.value; gambar(); const i = $('#fCariAkun'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 250); });
  document.querySelectorAll('[data-akun]').forEach((b) => b.addEventListener('click', () => { S.form = { ...S.daftar.find((u) => u.user_id === b.dataset.akun) }; S.layar = 'form'; gambar(); window.scrollTo(0, 0); }));
  document.querySelectorAll('[data-peran]').forEach((c) => c.addEventListener('change', () => {
    simpanIsian(); S.form.roles = [...document.querySelectorAll('[data-peran]:checked')].map((x) => x.dataset.peran);
    if (!S.form.roles.includes(S.form.role_utama)) S.form.role_utama = S.form.roles[0] || ''; gambar();
  }));
  on('#dSimpanAkun', 'click', () => {
    simpanIsian(); const baru = !S.form.user_id;
    aksi('/api/pengguna-simpan', S.form, async (r) => { if (baru && r.sandi) tampilSandi(r.pesan, r.username, r.sandi); S.layar = 'daftar'; await muatPengguna(); });
  });
  on('#dResetSandi', 'click', () => { if (confirm(`Atur ulang kata sandi ${S.form.nama}?`)) aksi('/api/pengguna-reset', { id: S.form.user_id }, async (r) => { tampilSandi(r.pesan, r.username, r.sandi); S.layar = 'daftar'; await muatPengguna(); }); });
  document.querySelectorAll('[data-status-akun]').forEach((b) => b.addEventListener('click', () => { if (confirm('Ubah status akun ini?')) aksi('/api/pengguna-status', { id: S.form.user_id, status: b.dataset.statusAkun }, async () => { S.layar = 'daftar'; await muatPengguna(); }); }));
  // pengaturan
  on('#dSimpanSetelan', 'click', () => {
    const nilai = Object.fromEntries([...document.querySelectorAll('[data-set]')].map((el) => [el.dataset.set, el.value]));
    aksi('/api/pengaturan-simpan', { nilai }, () => muatPengaturan());
  });
}
