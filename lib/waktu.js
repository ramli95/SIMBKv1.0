/** Semua tanggal mengikuti zona sekolah: WITA (Asia/Makassar). */
const ZONA = 'Asia/Makassar';
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

function bagian(d = new Date()) {
  const f = new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, weekday: 'short'
  });
  const o = Object.fromEntries(f.formatToParts(d).map((p) => [p.type, p.value]));
  return o;
}

/** 'YYYY-MM-DD' hari ini (WITA). */
export function hariIni(d = new Date()) {
  const o = bagian(d);
  return `${o.year}-${o.month}-${o.day}`;
}

/** 'YYYY-MM-01' bulan berjalan (WITA). */
export function awalBulan(d = new Date()) {
  const o = bagian(d);
  return `${o.year}-${o.month}-01`;
}

/** Nama hari Indonesia hari ini (WITA), mis. 'Kamis'. */
export function namaHari(d = new Date()) {
  const tgl = new Date(hariIni(d) + 'T00:00:00Z');
  return HARI[tgl.getUTCDay()];
}

/** Stempel waktu tampilan: 'dd/mm/yyyy hh:mm' (WITA). */
export function stempelWaktu(d = new Date()) {
  const o = bagian(d);
  const jam = o.hour === '24' ? '00' : o.hour;
  return `${o.day}/${o.month}/${o.year} ${jam}:${o.minute}`;
}

/** Stempel waktu penyimpanan: 'YYYY-MM-DD HH:MM:SS' (WITA) — format yang sudah dipakai di database. */
export function stempelDb(d = new Date()) {
  const o = bagian(d);
  const jam = o.hour === '24' ? '00' : o.hour;
  return `${o.year}-${o.month}-${o.day} ${jam}:${o.minute}:${o.second}`;
}

/**
 * Normalkan tanggal masukan ke 'YYYY-MM-DD'.
 * Menerima 'dd/mm/yyyy', 'dd-mm-yyyy', atau 'yyyy-mm-dd'.
 */
export function tglNormal(teks) {
  const s = String(teks || '').trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return '';
}
