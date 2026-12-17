/* Modul Profil — data pemilik akun, foto profil, email & nomor HP, ganti kata sandi. */

let X;
let P = null;
let sibuk = '';
let RL = null; // hasil cek relay (khusus koordinator)

export async function buka(konteks) {
  X = konteks; P = null; sibuk = ''; RL = null;
  gambar();
  try { P = await X.panggil('/api/profil'); } catch (e) { if (e.message !== 'SESI_HABIS') X.toast(e.message); }
  gambar();
}

function baris(label, nilai) {
  return `<div class="baris-data"><span>${label}</span><b>${X.esc(nilai || '–')}</b></div>`;
}

function gambar() {
  const { ik, esc, APP } = X;
  const s = APP.sesi;
  X.$('#app').innerHTML = `
  <main class="halaman">
    <header class="appbar">
      <button class="tombol-kaca" id="fKembali" aria-label="Kembali ke beranda">${ik('kiriP')}</button>
      <h1>Profil Saya</h1><span class="ruang"></span>
    </header>
    <div class="isi-halaman profil">
      <section class="kartu-kontrol kartu-identitas">
        <div class="foto-besar-wadah">
          ${X.avatar('foto-besar')}
          ${P?.foto_bisa_diubah ? `<label class="tombol-kamera" title="Ganti foto profil">${ik('camera')}<span class="sr">Ganti foto profil</span>
            <input type="file" id="fFoto" accept="image/*" hidden></label>` : ''}
        </div>
        <div class="identitas-profil">
          <h2>${esc(P?.nama || s.nama)}</h2>
          <p>${esc(P?.username ? '@' + P.username : (P?.nisn ? 'NISN ' + P.nisn : s.nama_anak ? 'Orang tua/wali ' + s.nama_anak : ''))}</p>
          <div class="cip-peran-daftar">${(P?.peran || [s.peran?.nama]).map((r) => `<span>${esc(r)}</span>`).join('')}</div>
        </div>
        ${sibuk === 'foto' ? '<div class="info-kecil"><span class="putar" aria-hidden="true"></span> Mengunggah foto ke Google Drive sekolah…</div>' : ''}
        ${P && !P.foto_bisa_diubah && P.jenis === 'internal' ? '<div class="info-kecil">Penggantian foto profil akan aktif setelah Google Drive sekolah disambungkan.</div>' : ''}
        ${P?.jenis === 'siswa' ? '<div class="info-kecil">Foto siswa diunggah oleh Guru BK.</div>' : ''}
      </section>

      ${!P ? '<div class="kosong">Memuat profil…</div>' : P.jenis === 'internal' ? `
      <section class="kartu-kontrol">
        <h3 class="judul-kartu">${ik('mail')}Kontak</h3>
        <p class="ket-kartu">Email dipakai untuk mengirim tautan atur ulang kata sandi bila Anda lupa.</p>
        <form id="fKontak" class="form-tumpuk" novalidate>
          <label class="pilih">Email<input type="email" id="fEmail" value="${esc(P.email)}" placeholder="nama@email.com" autocomplete="email"></label>
          <label class="pilih">Nomor HP<input type="tel" id="fHp" value="${esc(P.no_hp)}" placeholder="081234567890" autocomplete="tel"></label>
          <button class="tombol-utama" ${sibuk === 'kontak' ? 'disabled' : ''}>${sibuk === 'kontak' ? 'Menyimpan…' : 'Simpan kontak'}</button>
        </form>
        ${!P.email ? '<div class="pesan-galat" style="margin-top:4px">Akun Anda belum memiliki email, sehingga belum bisa mengatur ulang kata sandi sendiri.</div>' : ''}
      </section>
      <section class="kartu-kontrol">
        <h3 class="judul-kartu">${ik('gembok')}Ganti kata sandi</h3>
        <form id="fSandi" class="form-tumpuk" novalidate>
          <label class="pilih">Kata sandi lama<input type="password" id="fLama" autocomplete="current-password"></label>
          <label class="pilih">Kata sandi baru<input type="password" id="fBaru" autocomplete="new-password" placeholder="Minimal 8 karakter, huruf dan angka"></label>
          <label class="pilih">Ulangi kata sandi baru<input type="password" id="fUlang" autocomplete="new-password"></label>
          <button class="tombol-utama" ${sibuk === 'sandi' ? 'disabled' : ''}>${sibuk === 'sandi' ? 'Menyimpan…' : 'Ganti kata sandi'}</button>
        </form>
      </section>
      <section class="kartu-kontrol">
        <h3 class="judul-kartu">${ik('idc')}Data akun</h3>
        ${baris('NIP', P.nip)}${baris('Mata pelajaran', P.mapel)}${baris('Terakhir masuk', P.terakhir_masuk)}
      </section>` : P.jenis === 'siswa' ? `
      <section class="kartu-kontrol">
        <h3 class="judul-kartu">${ik('idc')}Data siswa</h3>
        ${baris('NISN', P.nisn)}${baris('Kelas', P.nama_kelas)}${baris('Jenis kelamin', P.jk === 'L' ? 'Laki-laki' : P.jk === 'P' ? 'Perempuan' : P.jk)}
        <p class="ket-kartu">Perubahan data diri disampaikan kepada Guru BK.</p>
      </section>` : `
      <section class="kartu-kontrol">
        <h3 class="judul-kartu">${ik('heart')}Data anak</h3>
        ${baris('Nama anak', P.nama_anak)}${baris('Kelas', P.nama_kelas)}
      </section>`}

      ${s.role === 'koordinator' ? `
      <section class="kartu-kontrol">
        <h3 class="judul-kartu">${ik('mail')}Sambungan Google sekolah</h3>
        <p class="ket-kartu">Dipakai untuk email atur ulang kata sandi dan penyimpanan foto di Google Drive.</p>
        ${RL && RL !== 'cek' ? (RL.tersambung
          ? `<div class="pesan-ok">Tersambung ke ${X.esc(RL.akun_google || 'akun Google')}. Sisa kuota email hari ini: ${X.esc(String(RL.sisa_kuota_email_hari_ini ?? '-'))}.</div>`
          : `<div class="pesan-galat">Belum tersambung: ${X.esc(RL.pesan || '')}</div>`) : ''}
        <button class="tombol-utama" id="fRelay" ${RL === 'cek' ? 'disabled' : ''}>${RL === 'cek' ? 'Memeriksa…' : 'Cek sambungan'}</button>
      </section>` : ''}
      <section class="kartu-kontrol aksi-akun">
        ${s.roles.length > 1 ? `<button class="pilihan" id="fPeran"><span class="bulat" style="background:#1A5FA3">${ik('tukar')}</span><b>Alih peran</b></button>` : ''}
        <button class="pilihan bahaya" id="fKeluar"><span class="bulat" style="background:#B4282D">${ik('keluar')}</span><b>Keluar</b></button>
      </section>
    </div>
  </main>`;
  pasang();
}

function pasang() {
  const $ = X.$;
  $('#fKembali').addEventListener('click', X.kembali);
  $('#fKeluar').addEventListener('click', X.keluar);
  $('#fRelay')?.addEventListener('click', async () => {
    RL = 'cek'; gambar();
    try { RL = await X.panggil('/api/relay-cek'); }
    catch (err) { RL = { tersambung: false, pesan: err.message === 'SESI_HABIS' ? 'Sesi berakhir, silakan masuk lagi.' : err.message }; }
    gambar();
  });
  $('#fPeran')?.addEventListener('click', X.bukaAlihPeran);
  $('#fFoto')?.addEventListener('change', (e) => { const f = e.target.files?.[0]; if (f) unggahFoto(f); });
  $('#fKontak')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    sibuk = 'kontak'; const email = $('#fEmail').value.trim(), no_hp = $('#fHp').value.trim(); gambar();
    try { const r = await X.panggil('/api/profil-simpan', { email, no_hp }); P.email = email; P.no_hp = no_hp.replace(/[\s-]/g, ''); X.toast(r.pesan); }
    catch (err) { if (err.message !== 'SESI_HABIS') X.toast(err.message); }
    sibuk = ''; gambar();
  });
  $('#fSandi')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const lama = $('#fLama').value, baru = $('#fBaru').value, ulang = $('#fUlang').value;
    if (!lama || !baru) return X.toast('Isi kata sandi lama dan kata sandi baru.');
    if (baru !== ulang) return X.toast('Kata sandi baru dan ulangannya tidak sama.');
    sibuk = 'sandi'; gambar();
    try { const r = await X.panggil('/api/ganti-sandi', { lama, baru }); X.toast(r.pesan); }
    catch (err) { if (err.message !== 'SESI_HABIS') X.toast(err.message); }
    sibuk = ''; gambar();
  });
}

/** Potong jadi persegi, kecilkan ke 320 px, JPEG — supaya unggah cepat dan hemat kuota. */
async function kecilkan(berkas) {
  if (!/^image\//.test(berkas.type)) throw new Error('Pilih berkas gambar (JPG atau PNG).');
  if (berkas.size > 15 * 1024 * 1024) throw new Error('Ukuran foto maksimal 15 MB.');
  const url = URL.createObjectURL(berkas);
  try {
    const img = await new Promise((ok, gagal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => gagal(new Error('Foto tidak bisa dibaca.')); i.src = url; });
    const sisi = Math.min(img.naturalWidth, img.naturalHeight);
    const kanvas = document.createElement('canvas'); kanvas.width = kanvas.height = 320;
    const k = kanvas.getContext('2d');
    k.drawImage(img, (img.naturalWidth - sisi) / 2, (img.naturalHeight - sisi) / 2, sisi, sisi, 0, 0, 320, 320);
    return kanvas.toDataURL('image/jpeg', 0.86);
  } finally { URL.revokeObjectURL(url); }
}

async function unggahFoto(berkas) {
  try {
    const base64 = await kecilkan(berkas);
    sibuk = 'foto'; gambar();
    const r = await X.panggil('/api/foto-unggah', { base64 });
    X.APP.foto = r.foto; X.APP.fotoDiubah = true; P.foto = r.foto;
    X.toast(r.pesan);
  } catch (err) { if (err.message !== 'SESI_HABIS') X.toast(err.message); }
  sibuk = ''; gambar();
}
