/**
 * Tiruan klien Supabase di memori — cukup untuk menguji api/ tanpa
 * menyentuh database sungguhan. Mendukung rantai filter yang dipakai kode.
 */
function cocokIlike(nilai, pola) {
  const t = String(pola).replace(/\\(.)/g, '$1').toLowerCase(), n = String(nilai ?? '').toLowerCase();
  if (t.startsWith('%') && t.endsWith('%') && t.length > 1) return n.includes(t.slice(1, -1));
  return n === t;
}

export function buatTiruan(tabel) {
  const data = JSON.parse(JSON.stringify(tabel));
  function kueri(nama) {
    let baris = () => (data[nama] ||= []);
    const filter = [];
    let mode = 'select', isi = null, hitung = false, kepala = false, dari = 0, sampai = Infinity, batas = Infinity;
    const q = {
      select(_k, o = {}) { if (mode === 'select') { hitung = o.count === 'exact'; kepala = !!o.head; } return q; },
      eq(k, v) { filter.push((r) => String(r[k] ?? '') === String(v)); return q; },
      neq(k, v) { filter.push((r) => String(r[k] ?? '') !== String(v)); return q; },
      gte(k, v) { filter.push((r) => String(r[k] ?? '') >= String(v)); return q; },
      lte(k, v) { filter.push((r) => String(r[k] ?? '') <= String(v)); return q; },
      in(k, arr) { filter.push((r) => arr.map(String).includes(String(r[k]))); return q; },
      ilike(k, v) { filter.push((r) => cocokIlike(r[k], v)); return q; },
      or(teks) {
        const syarat = teks.split(',').map((s) => { const [k, op, ...v] = s.split('.'); return [k, op, v.join('.')]; });
        filter.push((r) => syarat.some(([k, op, v]) => (op === 'ilike' ? cocokIlike(r[k], v) : String(r[k] ?? '') === v))); return q;
      },
      order() { return q; },
      limit(n) { batas = n; return q; },
      range(a, b) { dari = a; sampai = b; return q; },
      update(v) { mode = 'update'; isi = v; return q; },
      insert(v) { mode = 'insert'; isi = v; return q; },
      delete() { mode = 'delete'; return q; },
      then(selesai, gagal) {
        try {
          if (mode === 'insert') { const arr = Array.isArray(isi) ? isi : [isi]; baris().push(...arr); return Promise.resolve({ data: arr, error: null }).then(selesai, gagal); }
          let cocok = baris().filter((r) => filter.every((f) => f(r)));
          if (mode === 'delete') { const sisa = baris().filter((r) => !filter.every((f) => f(r))); const hapusan = baris().length - sisa.length; data[nama] = sisa; return Promise.resolve({ data: Array(hapusan).fill({}), error: null }).then(selesai, gagal); }
          if (mode === 'update') { cocok.forEach((r) => Object.assign(r, isi)); return Promise.resolve({ data: cocok, error: null }).then(selesai, gagal); }
          const n = cocok.length;
          cocok = cocok.slice(dari, sampai + 1).slice(0, batas);
          // Salinan, seperti database sungguhan (bukan rujukan ke baris tersimpan).
          return Promise.resolve({ data: kepala ? null : cocok.map((r) => ({ ...r })), count: hitung ? n : null, error: null }).then(selesai, gagal);
        } catch (e) { return Promise.reject(e).then(selesai, gagal); }
      }
    };
    return q;
  }
  function rpc(nama, arg) {
    if (nama !== 'next_id') return Promise.resolve({ data: null, error: { message: 'rpc tidak dikenal' } });
    const t = (data.id_counters ||= []);
    let r = t.find((x) => x.prefix === arg.p_prefix);
    if (!r) { r = { prefix: arg.p_prefix, next_val: 1 }; t.push(r); }
    const v = Number(r.next_val); r.next_val = v + 1;
    return Promise.resolve({ data: `${arg.p_prefix}-${String(v).padStart(arg.p_width || 4, '0')}`, error: null });
  }
  return { from: kueri, rpc, _data: data };
}

/** Jalankan handler Vercel dengan req/res tiruan. */
export async function jalankan(handler, { method = 'GET', body, cookie = '', header = {}, query = {}, url = '/' } = {}) {
  const req = { method, body, query, url, headers: { cookie, ...(method === 'POST' ? { 'x-simbk': '1' } : {}), ...header } };
  const res = {
    statusCode: 200, header: {}, isi: '', writableEnded: false,
    setHeader(k, v) { this.header[k.toLowerCase()] = v; },
    end(t) { this.isi = t; this.writableEnded = true; }
  };
  await handler(req, res);
  let json = {};
  try { json = typeof res.isi === 'string' || res.isi === undefined ? JSON.parse(res.isi || '{}') : {}; } catch { json = {}; }
  return { status: res.statusCode, json, isi: res.isi, header: res.header, cookie: res.header['set-cookie'] || '' };
}
