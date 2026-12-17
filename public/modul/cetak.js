/*
 * Pencetak dokumen SIMBK — kertas F4 (8,5 × 13 inci), margin 2 cm (aturan #19),
 * kop surat, garis tabel ½ pt, header & judul tebal, isi reguler (aturan #20),
 * tanda tangan Kepala Sekolah dan guru sejajar (aturan #21).
 *
 * Dokumen disusun di elemen #areaCetak; saat mencetak hanya elemen itu yang
 * tampil. Cara ini bekerja di desktop maupun Chrome Android (termasuk PWA).
 */

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** 'YYYY-MM-DD' → '17 Desember 2026' */
export function tglCetak(iso) {
  const [y, m, d] = String(iso || '').split('-').map(Number);
  return y && m && d ? `${d} ${BULAN[m - 1]} ${y}` : '';
}

/** Kop surat: logo kiri, teks tengah, logo kanan, garis ganda. */
export function kopSurat(k = {}) {
  const logo = (src) => (src ? `<img src="${esc(src)}" alt="" referrerpolicy="no-referrer">` : '');
  return `
  <table class="ck-kop"><tr>
    <td class="ck-logo">${logo(k.logo_kiri)}</td>
    <td class="ck-kop-teks">
      ${k.pemerintah ? `<div class="ck-k1">${esc(k.pemerintah)}</div>` : ''}
      ${k.dinas ? `<div class="ck-k1">${esc(k.dinas)}</div>` : ''}
      <div class="ck-k2">${esc(String(k.sekolah || '').toUpperCase())}</div>
      ${k.alamat ? `<div class="ck-k3">${esc(k.alamat)}</div>` : ''}
      ${k.kontak ? `<div class="ck-k3">${esc(k.kontak)}</div>` : ''}
      ${k.identitas ? `<div class="ck-k4">${esc(k.identitas)}</div>` : ''}
    </td>
    <td class="ck-logo">${logo(k.logo_kanan)}</td>
  </tr></table>
  <div class="ck-garis"></div>`;
}

/** Blok tanda tangan: Kepala Sekolah (kiri) dan guru (kanan), sejajar. */
export function tandaTangan(t = {}) {
  const blok = (atas, p) => `
    <td>
      <div>${atas}</div>
      <div>${esc(p?.jabatan || '')},</div>
      <div class="ck-ruang-ttd"></div>
      <div class="ck-nama">${esc(p?.nama || '……………………………')}</div>
      <div>NIP. ${esc(p?.nip || '-')}</div>
    </td>`;
  return `<table class="ck-ttd"><tr>
    ${blok('Mengetahui,', t.kiri)}
    ${blok(`${esc(t.kota || '')}, ${tglCetak(t.tanggal)}`, t.kanan)}
  </tr></table>`;
}

const GAYA = `
@media screen { #areaCetak { display: none !important; } }
@media print {
  @page { size: 8.5in 13in; margin: 2cm; }
  html, body { background: #fff !important; }
  body > *:not(#areaCetak) { display: none !important; }
  #areaCetak { display: block !important; color: #000; font-family: "Times New Roman", Times, serif; font-size: 11pt; line-height: 1.3; }
  #areaCetak * { color: #000 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .ck-kop { width: 100%; border-collapse: collapse; }
  .ck-kop td { border: 0 !important; padding: 0; vertical-align: middle; }
  .ck-logo { width: 2.2cm; text-align: center; }
  .ck-logo img { max-width: 2cm; max-height: 2.2cm; }
  .ck-kop-teks { text-align: center; }
  .ck-k1 { font-size: 13pt; }
  .ck-k2 { font-size: 15pt; font-weight: bold; }
  .ck-k3 { font-size: 8.5pt; }
  .ck-k4 { font-size: 10.5pt; }
  .ck-garis { border-top: 2.25pt solid #000; border-bottom: 0.75pt solid #000; height: 2pt; margin: 6pt 0 12pt; }
  .ck-judul { text-align: center; font-weight: bold; font-size: 12.5pt; margin: 0 0 2pt; text-transform: uppercase; }
  .ck-subjudul { text-align: center; font-weight: bold; font-size: 11pt; margin: 0 0 10pt; }
  .ck-info { border-collapse: collapse; margin-bottom: 8pt; }
  .ck-info td { border: 0 !important; padding: 1pt 6pt 1pt 0; vertical-align: top; }
  .ck-tabel { width: 100%; border-collapse: collapse; font-size: 10pt; }
  .ck-tabel th, .ck-tabel td { border: 0.5pt solid #000; padding: 3pt 4pt; }
  .ck-tabel th { font-weight: bold; text-align: center; vertical-align: middle; }
  .ck-tabel td { font-weight: normal; }
  .ck-tabel thead { display: table-header-group; }
  .ck-tabel tr { page-break-inside: avoid; }
  .ck-tabel .t { text-align: center; }
  .ck-tabel .jumlah td { font-weight: bold; }
  .ck-catatan { font-size: 9pt; margin-top: 4pt; }
  .ck-label { width: 100%; border-collapse: collapse; }
  .ck-label td { border: 0 !important; padding: 2.5pt 4pt 2.5pt 0; vertical-align: top; }
  .ck-label td.l { width: 32%; } .ck-label td.t { width: 2%; }
  .ck-tabel td.atas { vertical-align: top; white-space: pre-wrap; }
  .ck-ttd { width: 100%; border-collapse: collapse; margin-top: 18pt; page-break-inside: avoid; }
  .ck-ttd td { border: 0 !important; width: 50%; vertical-align: top; padding: 0 0 0 1.2cm; }
  .ck-ruang-ttd { height: 1.8cm; }
  .ck-nama { font-weight: bold; text-decoration: underline; }
}`;

/** Dokumen label–nilai (RPL, laporan per item): baris "Label : isi". */
export function tabelLabel(baris) {
  return `<table class="ck-label">${baris.filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '')
    .map(([l, v]) => `<tr><td class="l">${esc(l)}</td><td class="t">:</td><td>${esc(v).replace(/\n/g, '<br>')}</td></tr>`).join('')}</table>`;
}

/** Tampilkan dokumen lalu buka dialog cetak. opsi.lanskap = F4 mendatar (13 × 8,5 inci). */
export async function cetakDokumen(html, judul = 'SIMBK', opsi = {}) {
  let gaya = document.getElementById('gayaCetak');
  if (!gaya) { gaya = document.createElement('style'); gaya.id = 'gayaCetak'; gaya.textContent = GAYA; document.head.appendChild(gaya); }
  let arah = document.getElementById('gayaArahCetak');
  if (!arah) { arah = document.createElement('style'); arah.id = 'gayaArahCetak'; document.head.appendChild(arah); }
  arah.textContent = `@media print { @page { size: ${opsi.lanskap ? '13in 8.5in' : '8.5in 13in'}; margin: 2cm; } }`;
  let area = document.getElementById('areaCetak');
  if (!area) { area = document.createElement('div'); area.id = 'areaCetak'; document.body.appendChild(area); }
  area.innerHTML = html;
  // Tunggu logo termuat (maks. 4 detik) supaya kop tidak kosong.
  await Promise.all([...area.querySelectorAll('img')].map((img) => (img.complete ? null
    : new Promise((ok) => { img.onload = img.onerror = ok; setTimeout(ok, 4000); }))));
  const judulLama = document.title;
  document.title = judul; // dipakai peramban sebagai nama berkas PDF
  window.print();
  setTimeout(() => { document.title = judulLama; }, 1000);
}
