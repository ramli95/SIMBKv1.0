/* Modul Sosiometri (staf): pengisian per kelas, sosiogram + analisis + cetak F4, dan Sosiometri Bullying (khusus BK). */
import { kopSurat, tandaTangan, cetakDokumen, esc as escC } from './cetak.js';

const STATUS = {
  Populer: { w: '#1B8048', bg: '#E6F5EC', ket: 'Banyak dipilih teman (bintang kelas)' },
  Kontroversial: { w: '#B67D0B', bg: '#FFF1DC', ket: 'Banyak dipilih sekaligus banyak ditolak' },
  'Rata-rata': { w: '#1B5FB8', bg: '#E3F0FC', ket: 'Diterima wajar oleh teman' },
  Ditolak: { w: '#B4282D', bg: '#FDE8E8', ket: 'Lebih banyak ditolak daripada dipilih' },
  Terisolasi: { w: '#64748B', bg: '#EEF1F6', ket: 'Tidak dipilih siapa pun' }
};

let X;
const S = {};
const tglPendek = (iso) => { const [y, m, d] = String(iso || '').split('-'); return d ? `${d}/${m}/${y}` : '–'; };
const hariIni = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Makassar' }).format(new Date());
const galat = (e) => { if (e.message !== 'SESI_HABIS') X.toast(e.message); };
const bk = () => ['koordinator', 'guru_bk'].includes(X.APP.sesi.role);

export async function buka(konteks) {
  X = konteks;
  for (const k of Object.keys(S)) delete S[k];
  Object.assign(S, { tab: 'isi', layar: 'daftar', kelas: null, kelasId: '', status: null, gram: null, pilihNode: '', tampilTolak: false,
    bully: null, bullyKelas: '', form: null, sibuk: false });
  if (!['koordinator', 'guru_bk', 'wali_kelas'].includes(X.APP.sesi.role)) { kerangka('<div class="kosong">Sosiometri dikelola oleh Guru BK dan Wali Kelas. Siswa mengisinya lewat menu Asesmen.</div>'); return; }
  muat();
}

function kerangka(isi) {
  const { ik } = X;
  const judul = S.layar === 'isi-staf' ? 'Catat Sosiometri' : S.layar === 'bully-form' ? 'Catat Perundungan' : 'Sosiometri';
  X.$('#app').innerHTML = `<main class="halaman"><header class="appbar"><button class="tombol-kaca" id="soKembali" aria-label="Kembali">${ik('kiriP')}</button><h1>${judul}</h1><span class="ruang"></span></header><div class="isi-halaman">${isi}</div></main>`;
  X.$('#soKembali').addEventListener('click', () => {
    if (S.layar !== 'daftar') { S.layar = 'daftar'; S.form = null; gambar(); return; }
    X.kembali();
  });
}

async function muat() {
  gambar();
  try {
    if (!S.kelas) { S.kelas = (await X.panggil('/api/kasus-opsi')).kelas; S.kelasId ||= S.kelas[0]?.kelas_id || ''; }
    if (S.tab === 'isi' && S.kelasId) S.status = await X.panggil(`/api/sosio-status?kelas_id=${encodeURIComponent(S.kelasId)}`);
    if (S.tab === 'gram' && S.kelasId) {
      S.gram = null; S.pilihNode = '';
      try { S.gram = await X.panggil(`/api/sosiogram?kelas_id=${encodeURIComponent(S.kelasId)}`); } catch (e) { S.gram = { galat: e.message }; }
    }
    if (S.tab === 'bully') S.bully = await X.panggil(`/api/bullying-daftar?kelas_id=${encodeURIComponent(S.bullyKelas)}`);
  } catch (e) { galat(e); }
  gambar();
}

function gambar() {
  let isi;
  if (S.layar === 'isi-staf') isi = formStaf();
  else if (S.layar === 'bully-form') isi = formBully();
  else isi = daftar();
  kerangka(isi); pasang();
}

const pilihKelas = (id, nilai, semua) => `<label class="pilih">Kelas<select id="${id}">${semua ? '<option value="">Semua kelas</option>' : ''}${S.kelas.map((k) => `<option value="${X.esc(k.kelas_id)}" ${k.kelas_id === nilai ? 'selected' : ''}>${X.esc(k.nama_kelas)}</option>`).join('')}</select></label>`;

function daftar() {
  const tabs = [['isi', 'Pengisian'], ['gram', 'Sosiogram'], ...(bk() ? [['bully', 'Bullying']] : [])];
  const tab = `<div class="tab-dua tab-${tabs.length}">${tabs.map(([id, l]) => `<button aria-selected="${S.tab === id}" data-tab="${id}">${l}</button>`).join('')}</div>`;
  if (!S.kelas) return `${tab}<div class="kosong">Memuat…</div>`;
  if (!S.kelas.length) return `${tab}<div class="kosong">Belum ada kelas dalam cakupan Anda.</div>`;
  if (S.tab === 'gram') return tab + isiGram();
  if (S.tab === 'bully') return tab + isiBully();
  return tab + isiPengisian();
}

/* ══════════ Pengisian ══════════ */
function isiPengisian() {
  const { esc, ik } = X; const d = S.status;
  const atas = `<section class="kartu-kontrol form-tumpuk">${pilihKelas('soKelas', S.kelasId)}
    <p class="ket-kartu" style="margin:0">Siswa memilih maks. 3 teman yang paling disukai dan 1 yang kurang disukai. Siswa mengisi sendiri di menu Asesmen dengan token; Anda juga bisa mencatat hasil pengisian kertas.</p>
    ${bk() ? `<button class="tombol-kedua" id="soToken">${ik('kunci')}Buat token sosiometri untuk kelas ini</button>` : ''}</section>`;
  if (!d) return atas + '<div class="kosong">Memuat…</div>';
  const sudah = d.siswa.filter((s) => s.sudah_isi).length;
  return `${atas}<div class="info-kecil">${sudah} dari ${d.siswa.length} siswa sudah mengisi (${d.siswa.length ? Math.round((sudah / d.siswa.length) * 100) : 0}%)</div>
  <ul class="daftar-kasus">${d.siswa.map((s) => `<li class="kartu-kasus statis">
    <span class="kepala-kasus"><b>${esc(s.nama)}</b>${s.sudah_isi ? '<span class="lencana-st" style="background:#E6F5EC;color:#145F35">Sudah</span>' : '<span class="lencana-st kat">Belum</span>'}</span>
    ${s.pilihan ? `<span class="sub">Memilih: ${s.pilihan.map(esc).join(', ') || '–'}${s.tolakan ? ` · <span style="color:#B4282D">Kurang disukai: ${esc(s.tolakan)}</span>` : ''}</span>${s.alasan ? `<span class="kaki">Alasan: ${esc(s.alasan)}</span>` : ''}` : ''}
    <span class="kaki">${esc(s.nisn)} · ${esc(s.jk)}${s.sudah_isi ? `<button class="tombol-teks bahaya" data-hapus="${esc(s.sosio_id)}">Hapus</button>` : `<button class="tombol-teks" style="margin-left:auto" data-catat="${esc(s.siswa_id)}">Catat ${ik('kananP')}</button>`}</span>
  </li>`).join('')}</ul>`;
}

function formStaf() {
  const { esc } = X; const f = S.form;
  const teman = S.status.siswa.filter((s) => s.siswa_id !== f.siswa_id);
  const terpakai = [...f.pilihan, f.tolakan].filter(Boolean);
  const opsi = (nilai) => `<option value="">— Pilih —</option>${teman.filter((t) => t.siswa_id === nilai || !terpakai.includes(t.siswa_id)).map((t) => `<option value="${esc(t.siswa_id)}" ${t.siswa_id === nilai ? 'selected' : ''}>${esc(t.nama)}</option>`).join('')}`;
  return `<section class="kartu-kontrol form-tumpuk">
    <h3 class="judul-kartu">${esc(f.nama)}</h3>
    <p class="ket-kartu" style="margin:0">Catat jawaban sesuai lembar sosiometri yang diisi siswa.</p>
    ${[0, 1, 2].map((i) => `<label class="pilih">Pilihan ke-${i + 1}${i ? ' (opsional)' : ''}<select data-pilih="${i}">${opsi(f.pilihan[i])}</select></label>`).join('')}
    <label class="pilih">Kurang disukai (opsional)<select id="sfTolak">${opsi(f.tolakan)}</select></label>
    <label class="pilih">Alasan (opsional)<textarea id="sfAlasan" maxlength="500">${esc(f.alasan)}</textarea></label>
    <button class="tombol-utama" id="sfSimpan" ${S.sibuk || !f.pilihan.some(Boolean) ? 'disabled' : ''}>${S.sibuk ? 'Menyimpan…' : 'Simpan'}</button>
  </section>`;
}

/* ══════════ Sosiogram ══════════ */
function posisi(g) {
  // Sosiogram sasaran: makin sering dipilih, makin dekat ke pusat. Sudut emas agar simbol tidak bertumpuk.
  const maks = Math.max(1, ...g.nodes.map((n) => n.dipilih));
  const pos = {};
  g.nodes.slice().sort((a, b) => b.dipilih - a.dipilih || a.nama.localeCompare(b.nama, 'id')).forEach((n, i) => {
    const R = 38 + 222 * Math.pow(1 - n.dipilih / maks, 0.85) + (i % 2) * 10;
    const sudut = i * 2.39996 - Math.PI / 2;
    pos[n.siswa_id] = { x: 300 + R * Math.cos(sudut), y: 300 + R * Math.sin(sudut) };
  });
  return pos;
}

function svgSosiogram(g, cetak) {
  const pos = posisi(g);
  const nomor = Object.fromEntries(g.nodes.map((n, i) => [n.siswa_id, i + 1]));
  const sorot = cetak ? '' : S.pilihNode;
  const terkait = (e) => !sorot || e.dari === sorot || e.ke === sorot;
  const garis = (e) => {
    const a = pos[e.dari], b = pos[e.ke];
    if (!a || !b) return '';
    const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, r = 16;
    const x1 = a.x + (dx / L) * r, y1 = a.y + (dy / L) * r, x2 = b.x - (dx / L) * (r + 3), y2 = b.y - (dy / L) * (r + 3);
    const op = terkait(e) ? 1 : 0.08;
    if (e.jenis === 'tolak') return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#C0262D" stroke-width="1.4" stroke-dasharray="5 4" marker-end="url(#pTolak)" opacity="${op}"/>`;
    if (e.mutual) return e.dari < e.ke ? `<line x1="${x1}" y1="${y1}" x2="${b.x - (dx / L) * r}" y2="${b.y - (dy / L) * r}" stroke="#1B8048" stroke-width="2.6" opacity="${op}"/>` : '';
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#1B5FB8" stroke-width="1.2" marker-end="url(#pPilih)" opacity="${op * 0.85}"/>`;
  };
  const tampil = g.edges.filter((e) => e.jenis === 'pilih' || S.tampilTolak || cetak);
  return `<svg class="sosiogram" viewBox="0 0 600 600" role="img" aria-label="Sosiogram kelas ${escC(g.kelas.nama_kelas)}">
    <defs>
      <marker id="pPilih" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="#1B5FB8"/></marker>
      <marker id="pTolak" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="#C0262D"/></marker>
    </defs>
    ${[90, 170, 250].map((r) => `<circle cx="300" cy="300" r="${r}" fill="none" stroke="#94A3B8" stroke-opacity=".35" stroke-dasharray="2 5"/>`).join('')}
    ${tampil.map(garis).join('')}
    ${g.nodes.map((n) => {
      const p = pos[n.siswa_id]; const w = STATUS[n.status].w; const redup = sorot && sorot !== n.siswa_id && !g.edges.some((e) => (e.dari === sorot && e.ke === n.siswa_id) || (e.ke === sorot && e.dari === n.siswa_id));
      const bentuk = n.jk === 'P' ? `<circle r="14" fill="${w}" stroke="#fff" stroke-width="2"/>` : `<rect x="-13" y="-13" width="26" height="26" rx="5" fill="${w}" stroke="#fff" stroke-width="2"/>`;
      return `<g transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})" data-node="${escC(n.siswa_id)}" opacity="${redup ? 0.25 : 1}" style="cursor:pointer">${bentuk}
        ${n.mengisi ? '' : '<circle r="17" fill="none" stroke="#94A3B8" stroke-dasharray="2 2"/>'}
        <text y="4" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">${nomor[n.siswa_id]}</text></g>`;
    }).join('')}
  </svg>`;
}

function isiGram() {
  const { esc, ik } = X; const g = S.gram;
  const atas = `<section class="kartu-kontrol form-tumpuk">${pilihKelas('soKelas', S.kelasId)}
    ${g && !g.galat ? `<button class="tombol-kedua" id="soCetak">${ik('print')}Cetak analisis sosiometri (F4)</button>` : ''}</section>`;
  if (!g) return atas + '<div class="kosong">Memuat…</div>';
  if (g.galat) return atas + `<div class="kosong">${esc(g.galat)}</div>`;
  const pilih = g.nodes.find((n) => n.siswa_id === S.pilihNode);
  const nomor = Object.fromEntries(g.nodes.map((n, i) => [n.siswa_id, i + 1]));
  const nm = Object.fromEntries(g.nodes.map((n) => [n.siswa_id, n.nama]));
  return `${atas}
  <div class="kisi-angka">${Object.entries(g.ringkasan).map(([k, v]) => `<div style="background:${STATUS[k].w}"><small>${k}</small><b>${v}</b></div>`).join('')}<div style="background:#6C63FF"><small>Responden</small><b>${g.jumlah_responden}/${g.jumlah_siswa}</b></div></div>
  <section class="kartu-kontrol">
    <div class="legenda-sosio"><span><i class="g-pilih"></i>Memilih</span><span><i class="g-mutual"></i>Saling memilih</span><span><i class="g-tolak"></i>Menolak</span><span>■ L · ● P</span></div>
    ${svgSosiogram(g)}
    <label class="centang"><input type="checkbox" id="soTolakTampil" ${S.tampilTolak ? 'checked' : ''}>Tampilkan garis penolakan</label>
    ${pilih ? `<div class="info-node" style="border-color:${STATUS[pilih.status].w}"><b>${nomor[pilih.siswa_id]}. ${esc(pilih.nama)}</b> — ${esc(pilih.status)}<br>
      Dipilih ${pilih.dipilih}× · ditolak ${pilih.ditolak}× · saling memilih ${pilih.mutual}${pilih.mengisi ? '' : ' · belum mengisi'}<br>
      <small>Memilih: ${g.edges.filter((e) => e.dari === pilih.siswa_id && e.jenis === 'pilih').map((e) => esc(nm[e.ke])).join(', ') || '–'}</small></div>` : '<p class="ket-kartu" style="margin:6px 0 0">Ketuk simbol siswa untuk menyorot hubungannya. Lingkaran putus-putus = belum mengisi.</p>'}
  </section>
  <h3 class="judul-bagian">Status sosial siswa</h3>
  <div class="bungkus-tabel"><table class="tabel-rekap"><thead><tr><th>No</th><th class="kiri">Nama</th><th>Dipilih</th><th>Ditolak</th><th>Timbal balik</th><th>Status</th></tr></thead>
  <tbody>${g.nodes.map((n) => ({ ...n, no: nomor[n.siswa_id] })).sort((a, b) => b.dipilih - a.dipilih || a.ditolak - b.ditolak).map((n) => `<tr><td>${n.no}</td><td class="kiri"><b>${esc(n.nama)}</b><small>${esc(n.jk)}${n.mengisi ? '' : ' · belum mengisi'}</small></td><td>${n.dipilih}</td><td>${n.ditolak}</td><td>${n.mutual}</td>
    <td><span class="lencana-st" style="background:${STATUS[n.status].bg};color:${STATUS[n.status].w};text-transform:none">${n.status}</span></td></tr>`).join('')}</tbody></table></div>
  <section class="kartu-kontrol">
    <h3 class="judul-kartu">Kelompok akrab (semua anggota saling memilih)</h3>
    ${g.kelompok.length ? g.kelompok.map((k, i) => `<p class="baris-kelompok"><b>Kelompok ${i + 1}</b> (${k.length}): ${k.map(esc).join(', ')}</p>`).join('') : '<p class="ket-kartu" style="margin:0">Belum terbentuk kelompok saling memilih yang beranggotakan 3 orang atau lebih.</p>'}
    <p class="ket-kartu" style="margin:6px 0 0">${g.pasangan_mutual.length} pasangan saling memilih.</p>
  </section>
  <section class="kartu-kontrol"><h3 class="judul-kartu">Saran tindak lanjut</h3>${saran(g).map((t) => `<p class="ket-kartu" style="margin:0">• ${esc(t)}</p>`).join('')}</section>`;
}

function saran(g) {
  const nama = (st) => g.nodes.filter((n) => n.status === st).map((n) => n.nama);
  const out = [];
  const iso = nama('Terisolasi'), tolak = nama('Ditolak'), pop = nama('Populer'), kon = nama('Kontroversial');
  if (iso.length) out.push(`Siswa terisolasi (${iso.join(', ')}): lakukan konseling individual untuk memahami penyebabnya, dan libatkan mereka dalam kelompok belajar bersama teman yang mereka pilih.`);
  if (tolak.length) out.push(`Siswa yang banyak ditolak (${tolak.join(', ')}): telusuri perilaku yang membuat teman menjauh; pertimbangkan layanan bimbingan kelompok keterampilan sosial.`);
  if (kon.length) out.push(`Siswa kontroversial (${kon.join(', ')}): perhatikan dinamika konflik di kelas dan kemungkinan perundungan.`);
  if (pop.length) out.push(`Siswa populer (${pop.join(', ')}) dapat diberdayakan sebagai teman sebaya pendamping atau ketua kelompok.`);
  if (g.jumlah_responden < g.jumlah_siswa) out.push(`${g.jumlah_siswa - g.jumlah_responden} siswa belum mengisi; hasil akan lebih akurat bila semua siswa mengisi.`);
  return out.length ? out : ['Hubungan sosial di kelas ini relatif merata.'];
}

function cetakGram() {
  const g = S.gram; const e = escC;
  const nomor = Object.fromEntries(g.nodes.map((n, i) => [n.siswa_id, i + 1]));
  const html = `${kopSurat(g.kop)}
    <div class="ck-judul">Analisis Sosiometri Kelas</div>
    <div class="ck-subjudul">Tahun Ajaran ${e(g.tahun_ajaran)} Semester ${e(g.semester)}</div>
    <table class="ck-info"><tr><td>Kelas</td><td>: ${e(g.kelas.nama_kelas)}</td></tr><tr><td>Wali Kelas</td><td>: ${e(g.kelas.wali_kelas || '-')}</td></tr>
      <tr><td>Responden</td><td>: ${g.jumlah_responden} dari ${g.jumlah_siswa} siswa</td></tr>
      <tr><td>Ringkasan</td><td>: ${Object.entries(g.ringkasan).map(([k, v]) => `${k} ${v}`).join(', ')}</td></tr></table>
    <div style="text-align:center;margin:4pt 0">${svgSosiogram(g, true).replace('class="sosiogram"', 'style="width:11cm;height:11cm"')}</div>
    <p class="ck-catatan" style="text-align:center">Garis biru = memilih, garis hijau tebal = saling memilih, garis merah putus-putus = menolak. Kotak = laki-laki, lingkaran = perempuan. Makin ke tengah makin sering dipilih.</p>
    <table class="ck-tabel" style="margin-top:8pt"><thead><tr><th style="width:5%">No.</th><th style="width:13%">NISN</th><th>Nama Siswa</th><th style="width:5%">JK</th><th style="width:9%">Dipilih</th><th style="width:9%">Ditolak</th><th style="width:10%">Timbal Balik</th><th style="width:9%">Indeks Pilihan</th><th style="width:14%">Status</th></tr></thead>
    <tbody>${g.nodes.map((n) => `<tr><td class="t">${nomor[n.siswa_id]}</td><td class="t">${e(n.nisn)}</td><td>${e(n.nama)}${n.mengisi ? '' : ' *'}</td><td class="t">${e(n.jk)}</td><td class="t">${n.dipilih}</td><td class="t">${n.ditolak}</td><td class="t">${n.mutual}</td><td class="t">${String(n.indeks).replace('.', ',')}</td><td class="t">${e(n.status)}</td></tr>`).join('')}</tbody></table>
    <p class="ck-catatan">JK: L = Laki-laki, P = Perempuan. * belum mengisi angket. Indeks pilihan = jumlah dipilih ÷ (jumlah siswa − 1).</p>
    <p style="margin:8pt 0 3pt"><b>Kelompok akrab:</b> ${g.kelompok.length ? g.kelompok.map((k, i) => `Kelompok ${i + 1}: ${k.map(e).join(', ')}`).join('; ') : 'belum terbentuk.'}</p>
    <p style="margin:6pt 0 3pt"><b>Saran tindak lanjut:</b></p><ol style="margin:0;padding-left:16pt">${saran(g).map((t) => `<li>${e(t)}</li>`).join('')}</ol>
    ${tandaTangan(g.ttd)}`;
  cetakDokumen(html, `Sosiometri ${g.kelas.nama_kelas}`);
}

/* ══════════ Bullying (A-08) ══════════ */
function isiBully() {
  const { esc, ik } = X; const d = S.bully;
  const atas = `<section class="kartu-kontrol form-tumpuk">${pilihKelas('buKelas', S.bullyKelas, true)}
    <div class="baris-kontrol"><button class="tombol-utama" id="buBaru">${ik('flag')}Catat kejadian</button>${d?.data.length ? `<button class="tombol-kedua" id="buCetak">${ik('print')}Cetak</button>` : ''}</div>
    <p class="ket-kartu" style="margin:0">Data ini rahasia: hanya Koordinator BK dan Guru BK pembina kelas yang dapat melihatnya.</p></section>`;
  if (!d) return atas + '<div class="kosong">Memuat…</div>';
  if (!d.data.length) return atas + '<div class="kosong">Belum ada catatan perundungan.</div>';
  return `${atas}
  <h3 class="judul-bagian">Siswa yang sering disebut</h3>
  <div class="bungkus-tabel"><table class="tabel-rekap"><thead><tr><th class="kiri">Nama</th><th>Pelaku</th><th>Korban</th></tr></thead>
  <tbody>${d.rekap.slice(0, 15).map((r) => `<tr><td class="kiri"><b>${esc(r.nama)}</b><small>${esc(r.nisn)} · ${esc(r.jk)}</small></td><td>${r.pelaku || '–'}</td><td>${r.korban || '–'}</td></tr>`).join('')}</tbody></table></div>
  <h3 class="judul-bagian">Catatan kejadian <small>${d.data.length}</small></h3>
  <ul class="daftar-kasus">${d.data.map((r) => `<li class="kartu-kasus statis">
    <span class="kepala-kasus"><b>${esc(r.bentuk)}</b><span class="lencana-st kat">${esc(r.nama_kelas)}</span></span>
    <span class="sub">Pelaku: ${r.pelaku.map((p) => esc(p.nama)).join(', ') || '–'}</span>
    <span class="sub">Korban: ${r.korban.map((p) => esc(p.nama)).join(', ') || '–'}</span>
    <span class="kaki">${tglPendek(r.tanggal_isi)}${r.lokasi ? ' · ' + esc(r.lokasi) : ''}${r.frekuensi ? ' · ' + esc(r.frekuensi) : ''}<button class="tombol-teks bahaya" data-hapus-bully="${esc(r.sosiob_id)}">Hapus</button></span>
  </li>`).join('')}</ul>`;
}

function formBully() {
  const { esc } = X; const f = S.form; const siswa = f.siswa || [];
  const daftarCentang = (peran) => (siswa.length ? `<div class="kisi-kelas peran">${siswa.map((s) => `<label><input type="checkbox" data-bu="${peran}" value="${esc(s.siswa_id)}" ${f[peran].includes(s.siswa_id) ? 'checked' : ''} ${f[peran === 'pelaku' ? 'korban' : 'pelaku'].includes(s.siswa_id) ? 'disabled' : ''}>${esc(s.nama)}</label>`).join('')}</div>` : '<p class="ket-kartu">Memuat siswa…</p>');
  return `<section class="kartu-kontrol form-tumpuk">
    ${pilihKelas('bfKelas', f.kelas_id)}
    <label class="pilih">Tanggal<input type="date" id="bfTgl" value="${esc(f.tanggal)}" max="${hariIni()}"></label>
    <div class="pilih">Pelaku (${f.pelaku.length})${daftarCentang('pelaku')}</div>
    <div class="pilih">Korban (${f.korban.length})${daftarCentang('korban')}</div>
    <label class="pilih">Bentuk perundungan<select id="bfBentuk">${S.bully.bentuk.map((b) => `<option ${b === f.bentuk ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select></label>
    <label class="pilih">Frekuensi<select id="bfFrek">${S.bully.frekuensi.map((b) => `<option ${b === f.frekuensi ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select></label>
    <label class="pilih">Lokasi (opsional)<input id="bfLokasi" maxlength="150" value="${esc(f.lokasi)}" placeholder="Contoh: kantin, kelas, grup WhatsApp"></label>
    <button class="tombol-utama" id="bfSimpan" ${S.sibuk ? 'disabled' : ''}>${S.sibuk ? 'Menyimpan…' : 'Simpan catatan'}</button>
  </section>`;
}

function cetakBully() {
  const d = S.bully; const e = escC;
  const kelas = S.kelas.find((k) => k.kelas_id === S.bullyKelas)?.nama_kelas || 'Semua kelas';
  const html = `${kopSurat(d.kop)}
    <div class="ck-judul">Rekap Sosiometri Bullying (Rahasia)</div>
    <div class="ck-subjudul">${e(kelas)} · Tahun Ajaran ${e(d.tahun_ajaran)} Semester ${e(d.semester)}</div>
    <p style="margin:6pt 0 3pt"><b>A. Rekap per siswa</b></p>
    <table class="ck-tabel"><thead><tr><th style="width:6%">No.</th><th style="width:16%">NISN</th><th>Nama Siswa</th><th style="width:6%">JK</th><th style="width:15%">Sebagai Pelaku</th><th style="width:15%">Sebagai Korban</th></tr></thead>
    <tbody>${d.rekap.map((r, i) => `<tr><td class="t">${i + 1}</td><td class="t">${e(r.nisn)}</td><td>${e(r.nama)}</td><td class="t">${e(r.jk)}</td><td class="t">${r.pelaku}</td><td class="t">${r.korban}</td></tr>`).join('')}</tbody></table>
    <p style="margin:10pt 0 3pt"><b>B. Daftar kejadian</b></p>
    <table class="ck-tabel"><thead><tr><th style="width:5%">No.</th><th style="width:13%">Tanggal</th><th style="width:10%">Kelas</th><th>Pelaku</th><th>Korban</th><th style="width:13%">Bentuk</th><th style="width:12%">Frekuensi</th><th style="width:13%">Lokasi</th></tr></thead>
    <tbody>${d.data.map((r, i) => `<tr><td class="t">${i + 1}</td><td class="t">${tglPendek(r.tanggal_isi)}</td><td class="t">${e(r.nama_kelas)}</td><td>${r.pelaku.map((p) => e(p.nama)).join(', ')}</td><td>${r.korban.map((p) => e(p.nama)).join(', ')}</td><td>${e(r.bentuk)}</td><td>${e(r.frekuensi)}</td><td>${e(r.lokasi)}</td></tr>`).join('')}</tbody></table>
    <p class="ck-catatan">JK: L = Laki-laki, P = Perempuan. Dokumen ini bersifat rahasia dan hanya untuk keperluan layanan bimbingan dan konseling.</p>
    ${tandaTangan(d.ttd)}`;
  cetakDokumen(html, `Rekap Bullying ${kelas}`, { lanskap: true });
}

async function muatSiswaForm() {
  try { S.form.siswa = (await X.panggil(`/api/sosio-status?kelas_id=${encodeURIComponent(S.form.kelas_id)}`)).siswa; }
  catch (e) { galat(e); S.form.siswa = []; }
  gambar();
}

/* ══════════ Peristiwa ══════════ */
function pasang() {
  const $ = X.$; const on = (sel, ev, fn) => $(sel)?.addEventListener(ev, fn);
  document.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { S.tab = b.dataset.tab; muat(); }));
  on('#soKelas', 'change', (e) => { S.kelasId = e.target.value; S.status = null; muat(); });
  on('#soToken', 'click', async () => {
    try {
      const r = await X.panggil('/api/token-buat', { instrumen: 'A-07', target: 'kelas', kelas_ids: [S.kelasId] });
      alert(`${r.pesan}\n\nBagikan kode ${r.kode_token} kepada siswa. Siswa mengisinya di menu Asesmen.`);
    } catch (e) { galat(e); }
  });
  document.querySelectorAll('[data-catat]').forEach((b) => b.addEventListener('click', () => {
    const s = S.status.siswa.find((x) => x.siswa_id === b.dataset.catat);
    S.form = { siswa_id: s.siswa_id, nama: s.nama, pilihan: ['', '', ''], tolakan: '', alasan: '' }; S.layar = 'isi-staf'; gambar(); window.scrollTo(0, 0);
  }));
  document.querySelectorAll('[data-hapus]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm('Hapus data sosiometri siswa ini? Siswa dapat mengisi ulang.')) return;
    try { X.toast((await X.panggil('/api/sosio-hapus', { id: b.dataset.hapus })).pesan); muat(); } catch (e) { galat(e); }
  }));
  document.querySelectorAll('[data-pilih]').forEach((sel) => sel.addEventListener('change', () => { S.form.alasan = $('#sfAlasan').value; S.form.pilihan[+sel.dataset.pilih] = sel.value; gambar(); }));
  on('#sfTolak', 'change', (e) => { S.form.alasan = $('#sfAlasan').value; S.form.tolakan = e.target.value; gambar(); });
  on('#sfAlasan', 'input', (e) => { S.form.alasan = e.target.value; });
  on('#sfSimpan', 'click', async () => {
    S.sibuk = true; gambar();
    try {
      const r = await X.panggil('/api/sosio-simpan', { siswa_id: S.form.siswa_id, pilihan: S.form.pilihan.filter(Boolean), tolakan: S.form.tolakan, alasan: S.form.alasan });
      X.toast(r.pesan); S.layar = 'daftar'; S.form = null; S.sibuk = false; muat(); return;
    } catch (e) { galat(e); }
    S.sibuk = false; gambar();
  });
  // sosiogram
  document.querySelectorAll('[data-node]').forEach((g) => g.addEventListener('click', () => { S.pilihNode = S.pilihNode === g.dataset.node ? '' : g.dataset.node; const y = window.scrollY; gambar(); window.scrollTo(0, y); }));
  on('#soTolakTampil', 'change', (e) => { S.tampilTolak = e.target.checked; const y = window.scrollY; gambar(); window.scrollTo(0, y); });
  on('#soCetak', 'click', cetakGram);
  // bullying
  on('#buKelas', 'change', (e) => { S.bullyKelas = e.target.value; muat(); });
  on('#buCetak', 'click', cetakBully);
  on('#buBaru', 'click', () => {
    S.form = { kelas_id: S.bullyKelas || S.kelas[0].kelas_id, tanggal: hariIni(), pelaku: [], korban: [], bentuk: S.bully.bentuk[0], frekuensi: S.bully.frekuensi[0], lokasi: '', siswa: null };
    S.layar = 'bully-form'; gambar(); window.scrollTo(0, 0); muatSiswaForm();
  });
  const simpanIsian = () => { if (!S.form || S.layar !== 'bully-form') return; S.form.tanggal = $('#bfTgl').value; S.form.bentuk = $('#bfBentuk').value; S.form.frekuensi = $('#bfFrek').value; S.form.lokasi = $('#bfLokasi').value; };
  on('#bfKelas', 'change', (e) => { simpanIsian(); Object.assign(S.form, { kelas_id: e.target.value, pelaku: [], korban: [], siswa: null }); gambar(); muatSiswaForm(); });
  document.querySelectorAll('[data-bu]').forEach((c) => c.addEventListener('change', () => {
    simpanIsian(); const l = S.form[c.dataset.bu];
    if (c.checked) l.push(c.value); else l.splice(l.indexOf(c.value), 1);
    const y = window.scrollY; gambar(); window.scrollTo(0, y);
  }));
  on('#bfSimpan', 'click', async () => {
    simpanIsian(); const f = S.form;
    if (!f.pelaku.length && !f.korban.length) return X.toast('Pilih minimal satu pelaku atau korban.');
    S.sibuk = true; gambar();
    try {
      const r = await X.panggil('/api/bullying-simpan', { kelas_id: f.kelas_id, tanggal_isi: f.tanggal, pelaku_ids: f.pelaku, korban_ids: f.korban, bentuk: f.bentuk, frekuensi: f.frekuensi, lokasi: f.lokasi });
      X.toast(r.pesan); S.layar = 'daftar'; S.form = null; S.sibuk = false; muat(); return;
    } catch (e) { galat(e); }
    S.sibuk = false; gambar();
  });
  document.querySelectorAll('[data-hapus-bully]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm('Hapus catatan ini?')) return;
    try { X.toast((await X.panggil('/api/bullying-hapus', { id: b.dataset.hapusBully })).pesan); muat(); } catch (e) { galat(e); }
  }));
}
