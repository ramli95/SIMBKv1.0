import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.SESI_RAHASIA = 'uji-rahasia-yang-panjangnya-lebih-dari-32-karakter';
process.env.SUPABASE_URL = 'http://tiruan';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'tiruan';

const { hashSandi, periksaSandi, buatSalt } = await import('../lib/sandi.js');
const { tglNormal, hariIni, namaHari, stempelDb } = await import('../lib/waktu.js');
const { _setKlien } = await import('../lib/db.js');
const { buatTiruan, jalankan } = await import('./tiruan-db.js');
const pintu = (await import('../lib/pintu.js')).default;
/** Handler yang meneruskan ke pintu tunggal api/index.js dengan jalur tertentu. */
// Meniru Vercel: berkas api/[rute].js mengisi req.query.rute (satu segmen).
const rute = (nama) => (req, res) => { req.query = { ...(req.query || {}), rute: nama }; req.url = '/api/' + nama; return pintu(req, res); };

test('hash sandi identik dengan versi Apps Script (dibandingkan dengan perhitungan di database)', () => {
  // Nilai acuan dihitung langsung di Postgres dengan algoritma lama: 1000x base64(sha256(...)).
  assert.equal(hashSandi('Coba1234', 'salt-uji'), 'wDG+/ZUscSNfyhdtPjJ2UUh7AZddqTs1PLUoO90C5pE=');
  const salt = buatSalt();
  assert.ok(periksaSandi('Rahasia99', hashSandi('Rahasia99', salt), salt));
  assert.ok(!periksaSandi('salah', hashSandi('Rahasia99', salt), salt));
  assert.ok(!periksaSandi('x', '', ''));
});

test('tanggal: format masukan dinormalkan', () => {
  assert.equal(tglNormal('05/03/2012'), '2012-03-05');
  assert.equal(tglNormal('5-3-2012'), '2012-03-05');
  assert.equal(tglNormal('2012-03-05'), '2012-03-05');
  assert.equal(tglNormal('2012/03'), '');
  // 23.30 UTC = 07.30 WITA keesokan harinya
  const d = new Date('2026-12-16T23:30:00Z');
  assert.equal(hariIni(d), '2026-12-17');
  assert.equal(namaHari(d), 'Kamis');
  assert.equal(stempelDb(d), '2026-12-17 07:30:00');
});

function dataDasar() {
  const salt = 's-1';
  return {
    config: [{ key: 'nama_sekolah', value: 'UPTD SPF SMP Negeri 19 Makassar' }, { key: 'tahun_ajaran_aktif', value: '2026/2027' }, { key: 'semester_aktif', value: 'Ganjil' }, { key: 'durasi_sesi_jam', value: '8' }],
    id_counters: [{ prefix: 'AKT', next_val: 25 }, { prefix: 'HDR', next_val: 10202 }],
    users: [
      { user_id: 'USR-1', username: 'Ramli', nama: 'Ramli', password_hash: hashSandi('Sandi123', salt), salt, jalur: 'konselor', roles: 'guru_bk,koordinator,guru_wali', role_utama: 'koordinator', status: 'aktif', harus_ganti_sandi: 'tidak' },
      { user_id: 'USR-2', username: 'baru', nama: 'Guru Baru', password_hash: hashSandi('Sandi123', salt), salt, jalur: 'guru', roles: 'guru_mapel', role_utama: 'guru_mapel', status: 'menunggu' }
    ],
    siswa: [
      { siswa_id: 'SIS-1', nisn: '0123456789', nama: 'Andi', tgl_lahir: '2012-11-15', status: 'aktif', kelas_id: 'K1', is_ketua_kelas: 'ya', is_wakil_ketua_kelas: 'tidak' },
      { siswa_id: 'SIS-2', nisn: '0123456780', nama: 'Budi', tgl_lahir: '2012-01-01', status: 'aktif', kelas_id: 'K1' }
    ],
    siswa_ortu: [{ siswa_id: 'SIS-1', nama_ayah: 'Pak Andi', nik_ayah: '7371000000000001', tgl_lahir_ayah: '1980-02-01' }],
    kelas: [{ kelas_id: 'K1', nama_kelas: 'VIII-2', guru_bk_user_id: 'USR-1', wali_kelas_user_id: 'USR-9' }],
    riwayat_aktivitas: [], laporan_kejadian: [{ kejadian_id: 'KJD-1', kelas_id: 'K1', sumber: 'wali_kelas', tanggal_lapor: '2026-12-16', status: 'baru' }],
    kartu_masalah: [{ kartu_id: 'KRT-1', siswa_id: 'SIS-2', tingkat: 'Berat', status: 'terbuka' }],
    kehadiran: [
      { tipe: 'harian', tanggal: hariIni(), kelas_id: 'K1', siswa_id: 'SIS-1', status: 'Hadir' },
      { tipe: 'harian', tanggal: hariIni(), kelas_id: 'K1', siswa_id: 'SIS-2', status: 'Terlambat' }
    ],
    asesmen_hasil: [{ siswa_id: 'SIS-1', instrumen: 'A-02', tahun_ajaran: '2026/2027' }, { siswa_id: 'SIS-1', instrumen: 'A-03', tahun_ajaran: '2026/2027' }],
    jadwal_konseling: [], pengumuman: [{ pengumuman_id: 'P1', judul: 'Asesmen dibuka', isi: 'Isi', target_peran: 'semua', status: 'aktif', tanggal_mulai: '2026-01-01' }],
    notifikasi: [{ notif_id: 'N1', user_id: 'USR-1', dibaca: 'tidak' }, { notif_id: 'N2', user_id: 'USR-1', dibaca: 'ya' }]
  };
}

test('alur masuk internal → sesi → beranda koordinator → alih peran → keluar', async () => {
  const t = buatTiruan(dataDasar()); _setKlien(t);
  const masuk = rute('masuk');
  const sesi = rute('sesi');
  const beranda = rute('beranda');
  const ganti = rute('ganti-peran');
  const keluar = rute('keluar');

  const salah = await jalankan(masuk, { method: 'POST', body: { jalur: 'internal', id: 'ramli', sandi: 'keliru' } });
  assert.equal(salah.status, 401);
  assert.match(salah.json.galat, /salah/);

  const tunggu = await jalankan(masuk, { method: 'POST', body: { jalur: 'internal', id: 'baru', sandi: 'Sandi123' } });
  assert.equal(tunggu.status, 403);

  const ok = await jalankan(masuk, { method: 'POST', body: { jalur: 'internal', id: 'RAMLI', sandi: 'Sandi123' } });
  assert.equal(ok.status, 200, JSON.stringify(ok.json));
  assert.equal(ok.json.role, 'koordinator');
  assert.deepEqual(ok.json.roles, ['guru_bk', 'koordinator', 'guru_wali']);
  assert.ok(!('password_hash' in ok.json));
  assert.match(ok.cookie, /HttpOnly; Secure; SameSite=Lax; Max-Age=28800/);
  const cookie = ok.cookie.split(';')[0];
  assert.equal(t._data.riwayat_aktivitas[0].aktivitas_id, 'AKT-0025');

  const s = await jalankan(sesi, { cookie });
  assert.equal(s.json.nama, 'Ramli');

  const b = await jalankan(beranda, { cookie });
  assert.equal(b.status, 200, JSON.stringify(b.json));
  assert.equal(b.json.stat[0].n, '1');            // 1 laporan baru
  assert.equal(b.json.stat[1].k, '1 kategori berat');
  assert.equal(b.json.stat[2].n, '100%');         // Hadir + Terlambat = 2/2
  assert.equal(b.json.notif, 1);
  assert.equal(b.json.pengumuman[0].judul, 'Asesmen dibuka');
  assert.equal(b.json.lencana.laporan_masuk, 1);

  const tolak = await jalankan(ganti, { method: 'POST', cookie, body: { peran: 'kepsek' } });
  assert.equal(tolak.status, 403);
  const g = await jalankan(ganti, { method: 'POST', cookie, body: { peran: 'guru_bk' } });
  assert.equal(g.json.role, 'guru_bk');

  // Akun dinonaktifkan → sesi langsung tidak berlaku
  t._data.users[0].status = 'nonaktif';
  assert.equal((await jalankan(sesi, { cookie })).status, 401);

  const k = await jalankan(keluar, { method: 'POST', cookie });
  assert.match(k.cookie, /Max-Age=0/);
});

test('POST tanpa header X-SIMBK ditolak (anti-CSRF)', async () => {
  _setKlien(buatTiruan(dataDasar()));
  const masuk = rute('masuk');
  const r = await jalankan(masuk, { method: 'POST', body: { jalur: 'internal', id: 'ramli', sandi: 'Sandi123' }, header: { 'x-simbk': '' } });
  assert.equal(r.status, 403);
});

test('masuk siswa (NISN + tgl lahir) mengenali peran Ketua Kelas; beranda siswa hanya datanya sendiri', async () => {
  _setKlien(buatTiruan(dataDasar()));
  const masuk = rute('masuk');
  const beranda = rute('beranda');
  const r = await jalankan(masuk, { method: 'POST', body: { jalur: 'siswa', id: '0123456789', sandi: '15/11/2012' } });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.deepEqual(r.json.roles, ['siswa', 'ketua_kelas']);
  assert.equal(r.json.nama_kelas, 'VIII-2');
  const b = await jalankan(beranda, { cookie: r.cookie.split(';')[0] });
  assert.equal(b.json.stat[0].n, '100%');
  assert.equal(b.json.stat[1].n, '2/8');
  assert.equal(b.json.token, true);

  const salah = await jalankan(masuk, { method: 'POST', body: { jalur: 'siswa', id: '0123456789', sandi: '16/11/2012' } });
  assert.equal(salah.status, 401);
});

test('masuk orang tua dengan NIK + tanggal lahir sendiri', async () => {
  _setKlien(buatTiruan(dataDasar()));
  const masuk = rute('masuk');
  const r = await jalankan(masuk, { method: 'POST', body: { jalur: 'ortu', id: '7371000000000001', sandi: '01/02/1980' } });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.equal(r.json.nama, 'Pak Andi');
  assert.equal(r.json.nama_anak, 'Andi');
  assert.equal(r.json.role, 'ortu');
});

test('beranda tanpa login ditolak', async () => {
  _setKlien(buatTiruan(dataDasar()));
  const beranda = rute('beranda');
  const r = await jalankan(beranda, {});
  assert.equal(r.status, 401);
  assert.equal(r.json.galat, 'SESI_HABIS');
});

test('presensi harian: wali kelas mengisi & memperbarui; guru lain ditolak; ketua kelas boleh kelasnya sendiri', async () => {
  const d = dataDasar();
  const salt = 's-2';
  d.users.push(
    { user_id: 'USR-9', username: 'wali', nama: 'Wali VIII-2', password_hash: hashSandi('Sandi123', salt), salt, jalur: 'guru', roles: 'wali_kelas,guru_mapel', role_utama: 'wali_kelas', status: 'aktif' },
    { user_id: 'USR-7', username: 'mapel', nama: 'Guru Mapel', password_hash: hashSandi('Sandi123', salt), salt, jalur: 'guru', roles: 'guru_mapel', role_utama: 'guru_mapel', status: 'aktif' }
  );
  d.kehadiran = [];
  const t = buatTiruan(d); _setKlien(t);
  const masuk = rute('masuk');
  const login = async (body) => (await jalankan(masuk, { method: 'POST', body })).cookie.split(';')[0];

  const cWali = await login({ jalur: 'internal', id: 'wali', sandi: 'Sandi123' });
  const daftarKelas = await jalankan(rute('presensi-kelas'), { cookie: cWali });
  assert.deepEqual(daftarKelas.json.kelas.map((k) => k.kelas_id), ['K1']);

  const awal = await jalankan(rute('presensi-harian'), { cookie: cWali, query: { kelas_id: 'K1' } });
  assert.equal(awal.status, 200, JSON.stringify(awal.json));
  assert.equal(awal.json.siswa.length, 2);
  assert.equal(awal.json.sudah_diisi, false);

  const simpan = await jalankan(rute('presensi-simpan-harian'), { method: 'POST', cookie: cWali,
    body: { kelas_id: 'K1', daftar: [{ siswa_id: 'SIS-1', status: 'Hadir' }, { siswa_id: 'SIS-2', status: 'Sakit', keterangan: 'Demam' }] } });
  assert.equal(simpan.status, 200, JSON.stringify(simpan.json));
  assert.equal(simpan.json.baru, 2);
  assert.equal(simpan.json.rekap.persen, 50);
  assert.deepEqual(t._data.kehadiran.map((r) => r.hadir_id).sort(), ['HDR-10202', 'HDR-10203']);
  assert.equal(t._data.kehadiran.find((r) => r.siswa_id === 'SIS-2').keterangan, 'Demam');

  const ulang = await jalankan(rute('presensi-simpan-harian'), { method: 'POST', cookie: cWali,
    body: { kelas_id: 'K1', daftar: [{ siswa_id: 'SIS-1', status: 'Hadir' }, { siswa_id: 'SIS-2', status: 'Izin' }] } });
  assert.equal(ulang.json.baru, 0);
  assert.equal(ulang.json.diubah, 1);
  assert.equal(t._data.kehadiran.length, 2);

  const asing = await jalankan(rute('presensi-simpan-harian'), { method: 'POST', cookie: cWali,
    body: { kelas_id: 'K1', daftar: [{ siswa_id: 'SIS-X', status: 'Hadir' }] } });
  assert.equal(asing.status, 400);

  const depan = await jalankan(rute('presensi-simpan-harian'), { method: 'POST', cookie: cWali,
    body: { kelas_id: 'K1', tanggal: '2099-01-01', daftar: [{ siswa_id: 'SIS-1', status: 'Hadir' }] } });
  assert.equal(depan.status, 400);

  const cMapel = await login({ jalur: 'internal', id: 'mapel', sandi: 'Sandi123' });
  const tolak = await jalankan(rute('presensi-simpan-harian'), { method: 'POST', cookie: cMapel,
    body: { kelas_id: 'K1', daftar: [{ siswa_id: 'SIS-1', status: 'Alpa' }] } });
  assert.equal(tolak.status, 403);

  // Andi adalah ketua kelas K1
  const cKetua = await login({ jalur: 'siswa', id: '0123456789', sandi: '15/11/2012' });
  const kk = await jalankan(rute('presensi-harian'), { cookie: cKetua, query: { kelas_id: 'K1' } });
  assert.equal(kk.status, 200);
  assert.equal(kk.json.boleh_isi, true);
  assert.equal(kk.json.siswa.find((s) => s.siswa_id === 'SIS-2').status, 'Izin');

  const rekap = await jalankan(rute('presensi-rekap-saya'), { cookie: cKetua });
  assert.equal(rekap.json.rekap.total, 1);
  assert.equal(rekap.json.rekap.persen, 100);

  const nyasar = await jalankan(pintu, { url: '/api/tidak-ada' });
  assert.equal(nyasar.status, 404);
  // Cadangan: tanpa req.query.jalur, rute dibaca dari URL.
  const viaUrl = await jalankan(pintu, { url: '/api/presensi-kelas?x=1', cookie: cWali });
  assert.equal(viaUrl.status, 200);
  // Bentuk teks (bukan array) juga diterima.
  const viaTeks = await jalankan(pintu, { query: { '...jalur': 'presensi-kelas' }, cookie: cWali });
  assert.equal(viaTeks.status, 200);
});

test('akun: lupa sandi via email (relay), atur ulang sekali pakai, ganti sandi, profil, foto', async () => {
  const d = dataDasar();
  d.users[0].email = 'ramli@sekolah.sch.id';
  d.users[0].foto_url = '';
  d.config.push({ key: 'folder_drive_id', value: 'https://drive.google.com/drive/folders/1ZGJHpUnFsS_aPoGKUx-UCTLXOIAoe1cH' });
  const t = buatTiruan(d); _setKlien(t);
  process.env.RELAY_URL = 'https://relay.tiruan/exec';
  process.env.RELAY_RAHASIA = 'rahasia-relay';
  const kiriman = [];
  const fetchAsli = globalThis.fetch;
  globalThis.fetch = async (url, opsi) => {
    const isi = JSON.parse(opsi.body); kiriman.push(isi);
    assert.equal(isi.rahasia, 'rahasia-relay');
    return { status: 200, json: async () => (isi.aksi === 'unggah' ? { ok: true, id: 'BERKAS123' } : isi.aksi === 'ambil' ? { ok: true, mime: 'image/jpeg', base64: Buffer.from('JPEGDATA').toString('base64') } : { ok: true }) };
  };
  try {
    // Akun tanpa email: jawaban sama, tidak ada email terkirim.
    const tanpa = await jalankan(rute('lupa-sandi'), { method: 'POST', body: { id: 'baru' } });
    assert.equal(tanpa.status, 200);
    assert.equal(kiriman.length, 0);

    const minta = await jalankan(rute('lupa-sandi'), { method: 'POST', body: { id: 'ramli@sekolah.sch.id' }, header: { host: 'simbk.vercel.app' } });
    assert.equal(minta.status, 200, JSON.stringify(minta.json));
    assert.equal(tanpa.json.pesan, minta.json.pesan);
    assert.equal(kiriman.length, 1);
    assert.equal(kiriman[0].aksi, 'email');
    assert.equal(kiriman[0].ke, 'ramli@sekolah.sch.id');
    assert.match(kiriman[0].html, /Buat kata sandi baru/);
    const token = kiriman[0].teks.match(/#reset=([\w.-]+)/)[1];

    // Token reset tidak bisa dipakai sebagai sesi.
    assert.equal((await jalankan(rute('sesi'), { cookie: 'simbk_sesi=' + token })).status, 401);

    const lemah = await jalankan(rute('reset-sandi'), { method: 'POST', body: { token, sandi: 'pendek' } });
    assert.equal(lemah.status, 400);
    const ok = await jalankan(rute('reset-sandi'), { method: 'POST', body: { token, sandi: 'BaruSekali9' } });
    assert.equal(ok.status, 200, JSON.stringify(ok.json));
    assert.equal(kiriman.at(-1).subjek, 'SIMBK — Kata sandi Anda telah diubah');
    const ulang = await jalankan(rute('reset-sandi'), { method: 'POST', body: { token, sandi: 'LainLagi99' } });
    assert.equal(ulang.status, 400, 'tautan harus hangus setelah dipakai');

    const masuk = await jalankan(rute('masuk'), { method: 'POST', body: { jalur: 'internal', id: 'ramli', sandi: 'BaruSekali9' } });
    assert.equal(masuk.status, 200);
    const cookie = masuk.cookie.split(';')[0];

    const p = await jalankan(rute('profil'), { cookie });
    assert.equal(p.json.email, 'ramli@sekolah.sch.id');
    assert.equal(p.json.foto_bisa_diubah, true);

    assert.equal((await jalankan(rute('profil-simpan'), { method: 'POST', cookie, body: { email: 'bukan-email' } })).status, 400);
    assert.equal((await jalankan(rute('profil-simpan'), { method: 'POST', cookie, body: { email: 'ramli@sekolah.sch.id', no_hp: '0812 3456 7890' } })).status, 200);
    assert.equal(t._data.users[0].no_hp, '081234567890');

    assert.equal((await jalankan(rute('ganti-sandi'), { method: 'POST', cookie, body: { lama: 'salah', baru: 'Apa12345' } })).status, 400);
    assert.equal((await jalankan(rute('ganti-sandi'), { method: 'POST', cookie, body: { lama: 'BaruSekali9', baru: 'Apa12345' } })).status, 200);

    const foto = await jalankan(rute('foto-unggah'), { method: 'POST', cookie, body: { base64: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==' } });
    assert.equal(foto.status, 200, JSON.stringify(foto.json));
    const unggah = kiriman.find((k) => k.aksi === 'unggah');
    assert.equal(unggah.folder_id, '1ZGJHpUnFsS_aPoGKUx-UCTLXOIAoe1cH');
    assert.equal(unggah.subfolder, 'Foto Profil');
    assert.match(t._data.users[0].foto_url, /thumbnail\?id=BERKAS123/);

    const b = await jalankan(rute('beranda'), { cookie });
    assert.equal(b.json.foto, '/api/foto?v=BERKAS123');
    assert.equal(foto.json.foto, '/api/foto?v=BERKAS123');

    // Foto ditampilkan lewat SIMBK (relay "ambil"), hanya foto milik sendiri.
    const g = await jalankan(rute('foto'), { cookie, query: { v: 'BERKAS_LAIN' } });
    assert.equal(g.status, 200);
    assert.equal(g.header['content-type'], 'image/jpeg');
    assert.equal(Buffer.from(g.isi).toString(), 'JPEGDATA');
    assert.equal(kiriman.at(-1).aksi, 'ambil');
    assert.equal(kiriman.at(-1).id, 'BERKAS123');
    const g304 = await jalankan(rute('foto'), { cookie, header: { 'if-none-match': '"BERKAS123"' } });
    assert.equal(g304.status, 304);
    assert.equal((await jalankan(rute('foto'), {})).status, 401);
  } finally {
    globalThis.fetch = fetchAsli;
    delete process.env.RELAY_URL; delete process.env.RELAY_RAHASIA;
  }
});

test('relay-cek: khusus koordinator, melapor bila relay belum diisi', async () => {
  const { relayCek } = await import('../lib/rute/akun.js');
  const lama = { u: process.env.RELAY_URL, r: process.env.RELAY_RAHASIA };
  delete process.env.RELAY_URL; delete process.env.RELAY_RAHASIA;
  const tanpa = await jalankan(relayCek, { method: 'GET' });
  assert.equal(tanpa.status, 401);
  if (lama.u) process.env.RELAY_URL = lama.u; if (lama.r) process.env.RELAY_RAHASIA = lama.r;
});

test('presensi per sesi: jadwal guru mapel, simpan, batas wewenang; rekap kelas siap cetak', async () => {
  const d = dataDasar();
  const salt = 's-3';
  d.users.push(
    { user_id: 'USR-9', username: 'wali', nama: 'Wali VIII-2', nip: '1980', password_hash: hashSandi('Sandi123', salt), salt, jalur: 'guru', roles: 'wali_kelas', role_utama: 'wali_kelas', status: 'aktif' },
    { user_id: 'USR-7', username: 'mapel', nama: 'Bu Mat', nip: '1975', password_hash: hashSandi('Sandi123', salt), salt, jalur: 'guru', roles: 'guru_mapel', role_utama: 'guru_mapel', status: 'aktif' },
    { user_id: 'USR-8', username: 'mapel2', nama: 'Pak IPA', password_hash: hashSandi('Sandi123', salt), salt, jalur: 'guru', roles: 'guru_mapel', role_utama: 'guru_mapel', status: 'aktif' }
  );
  d.kelas.push({ kelas_id: 'K2', nama_kelas: 'VIII-3', guru_bk_user_id: 'USR-X', wali_kelas_user_id: 'USR-X' });
  d.siswa.push({ siswa_id: 'SIS-3', nisn: '0000000003', nama: 'Cici', status: 'aktif', kelas_id: 'K2' });
  d.config.push({ key: 'nama_kepala_sekolah', value: 'Muhammad Warham' }, { key: 'nip_kepala_sekolah', value: '1974' }, { key: 'nama_pemerintah', value: 'PEMERINTAH KOTA MAKASSAR' });
  const hari = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][new Date(hariIni() + 'T00:00:00Z').getUTCDay()];
  d.penugasan_mengajar = [
    { penugasan_id: 'PGJ-1', user_id: 'USR-7', mapel: 'Matematika', kelas_id: 'K1', tahun_ajaran: '2026/2027', semester: 'Ganjil', hari, jam_ke_mulai: 1, jam_ke_selesai: 3, status: 'aktif' },
    { penugasan_id: 'PGJ-2', user_id: 'USR-8', mapel: 'IPA', kelas_id: 'K1', tahun_ajaran: '2026/2027', semester: 'Ganjil', hari: 'Lainhari', jam_ke_mulai: 4, jam_ke_selesai: 5, status: 'aktif' },
    { penugasan_id: 'PGJ-3', user_id: 'USR-7', mapel: 'Matematika', kelas_id: 'K2', tahun_ajaran: '2025/2026', semester: 'Genap', hari, jam_ke_mulai: 4, jam_ke_selesai: 5, status: 'aktif' }
  ];
  d.kehadiran = [];
  const t = buatTiruan(d); _setKlien(t);
  const login = async (body) => (await jalankan(rute('masuk'), { method: 'POST', body })).cookie.split(';')[0];
  const cMapel = await login({ jalur: 'internal', id: 'mapel', sandi: 'Sandi123' });
  const cIpa = await login({ jalur: 'internal', id: 'mapel2', sandi: 'Sandi123' });
  const cWali = await login({ jalur: 'internal', id: 'wali', sandi: 'Sandi123' });
  const cKetua = await login({ jalur: 'siswa', id: '0123456789', sandi: '15/11/2012' });

  // Jadwal hari ini guru mapel: hanya penugasan tahun ajaran aktif.
  const j = await jalankan(rute('presensi-sesi-jadwal'), { cookie: cMapel });
  assert.equal(j.status, 200, JSON.stringify(j.json));
  assert.deepEqual(j.json.sesi.map((s) => [s.nama_kelas, s.mapel, s.jam_ke]), [['VIII-2', 'Matematika', '1-3']]);
  assert.equal(j.json.pilihan.length, 1);
  assert.equal((await jalankan(rute('presensi-sesi-jadwal'), { cookie: cWali })).status, 403);

  const isi = { kelas_id: 'K1', mapel: 'Matematika', jam_ke: '1-3', tanggal: hariIni(), daftar: [{ siswa_id: 'SIS-1', status: 'Hadir' }, { siswa_id: 'SIS-2', status: 'Sakit', keterangan: 'Demam' }] };
  const simpan = await jalankan(rute('presensi-simpan-sesi'), { method: 'POST', cookie: cMapel, body: isi });
  assert.equal(simpan.status, 200, JSON.stringify(simpan.json));
  assert.equal(simpan.json.baru, 2);
  assert.equal(t._data.kehadiran.filter((r) => r.tipe === 'per_sesi' && r.jam_ke === '1-3' && r.mapel === 'Matematika').length, 2);
  // Simpan ulang: memperbarui, tidak menggandakan.
  const ulang = await jalankan(rute('presensi-simpan-sesi'), { method: 'POST', cookie: cMapel, body: { ...isi, daftar: [{ siswa_id: 'SIS-2', status: 'Hadir' }] } });
  assert.equal(ulang.json.diubah, 1); assert.equal(ulang.json.baru, 0);

  // Guru IPA tidak boleh mengisi Matematika; mapel di luar penugasan ditolak; jam tidak valid ditolak.
  assert.equal((await jalankan(rute('presensi-simpan-sesi'), { method: 'POST', cookie: cIpa, body: isi })).status, 403);
  assert.equal((await jalankan(rute('presensi-simpan-sesi'), { method: 'POST', cookie: cMapel, body: { ...isi, kelas_id: 'K2' } })).status, 403);
  assert.equal((await jalankan(rute('presensi-simpan-sesi'), { method: 'POST', cookie: cMapel, body: { ...isi, jam_ke: '3-1' } })).status, 400);

  // Ketua kelas: boleh mapel yang diajarkan di kelasnya (IPA), tidak boleh mapel karangan.
  assert.equal((await jalankan(rute('presensi-simpan-sesi'), { method: 'POST', cookie: cKetua, body: { ...isi, mapel: 'IPA', jam_ke: '4-5' } })).status, 200);
  assert.equal((await jalankan(rute('presensi-simpan-sesi'), { method: 'POST', cookie: cKetua, body: { ...isi, mapel: 'Seni Ngarang' } })).status, 403);

  // Ambil sesi: wali kelas hanya melihat.
  const lihat = await jalankan(rute('presensi-sesi'), { cookie: cWali, query: { kelas_id: 'K1', mapel: 'Matematika', jam_ke: '1-3', tanggal: hariIni() } });
  assert.equal(lihat.status, 200, JSON.stringify(lihat.json));
  assert.equal(lihat.json.boleh_isi, false); assert.equal(lihat.json.guru, 'Bu Mat');
  assert.equal(lihat.json.siswa.find((s) => s.siswa_id === 'SIS-2').status, 'Hadir');

  // Rekap: guru mapel hanya per sesi mapelnya; wali kelas harian kelasnya.
  const opsi = await jalankan(rute('presensi-rekap-opsi'), { cookie: cMapel });
  assert.deepEqual(opsi.json.kelas.map((k) => [k.kelas_id, k.harian, k.mapel]), [['K1', false, ['Matematika']]]);
  const q = { kelas_id: 'K1', dari: opsi.json.dari, sampai: opsi.json.hari_ini };
  assert.equal((await jalankan(rute('presensi-rekap'), { cookie: cMapel, query: { ...q, tipe: 'harian' } })).status, 403);
  assert.equal((await jalankan(rute('presensi-rekap'), { cookie: cMapel, query: { ...q, tipe: 'per_sesi', mapel: 'IPA' } })).status, 403);
  const rk = await jalankan(rute('presensi-rekap'), { cookie: cMapel, query: { ...q, tipe: 'per_sesi', mapel: 'Matematika' } });
  assert.equal(rk.status, 200, JSON.stringify(rk.json));
  assert.equal(rk.json.pertemuan, 1);
  assert.equal(rk.json.total.persen, 100);
  assert.equal(rk.json.ttd.kanan.jabatan, 'Guru Mata Pelajaran'); assert.equal(rk.json.ttd.kanan.nama, 'Bu Mat');
  assert.equal(rk.json.ttd.kiri.nama, 'Muhammad Warham');
  assert.equal(rk.json.siswa[0].nisn, '0123456789');
  assert.equal((await jalankan(rute('presensi-rekap'), { cookie: cWali, query: { ...q, kelas_id: 'K2', tipe: 'harian' } })).status, 403);
  const rw = await jalankan(rute('presensi-rekap'), { cookie: cWali, query: { ...q, tipe: 'harian' } });
  assert.equal(rw.status, 200); assert.equal(rw.json.ttd.kanan.jabatan, 'Wali Kelas');
  assert.equal((await jalankan(rute('presensi-rekap'), { cookie: cWali, query: { ...q, tipe: 'harian', dari: '' } })).status, 400);
});

test('kasus: lapor (siswa anonim & guru), antrean BK, eskalasi, kartu & konseling, catatan, rekap tanpa narasi', async () => {
  const d = dataDasar();
  const salt = 's-4';
  d.users.push(
    { user_id: 'USR-9', username: 'wali', nama: 'Wali VIII-2', password_hash: hashSandi('Sandi123', salt), salt, jalur: 'guru', roles: 'wali_kelas', role_utama: 'wali_kelas', status: 'aktif' },
    { user_id: 'USR-5', username: 'bk2', nama: 'BK Lain', password_hash: hashSandi('Sandi123', salt), salt, jalur: 'konselor', roles: 'guru_bk', role_utama: 'guru_bk', status: 'aktif' },
    { user_id: 'USR-6', username: 'kepsek', nama: 'Kepsek', password_hash: hashSandi('Sandi123', salt), salt, jalur: 'guru', roles: 'kepsek', role_utama: 'kepsek', status: 'aktif' }
  );
  d.kelas.push({ kelas_id: 'K2', nama_kelas: 'IX-1', guru_bk_user_id: 'USR-5', wali_kelas_user_id: 'USR-X' });
  d.siswa.push({ siswa_id: 'SIS-3', nisn: '0000000003', nama: 'Cici Lain', status: 'aktif', kelas_id: 'K2' });
  d.laporan_kejadian = []; d.kartu_masalah = []; d.kartu_konseling = []; d.catatan_masalah = []; d.notifikasi = [];
  const t = buatTiruan(d); _setKlien(t);
  const login = async (body) => (await jalankan(rute('masuk'), { method: 'POST', body })).cookie.split(';')[0];
  const cKoor = await login({ jalur: 'internal', id: 'ramli', sandi: 'Sandi123' });
  const alih = await jalankan(rute('ganti-peran'), { method: 'POST', cookie: cKoor, body: { peran: 'guru_bk' } });
  const cBk = alih.cookie.split(';')[0];
  assert.ok(cBk.startsWith('simbk_sesi='));
  const cBk2 = await login({ jalur: 'internal', id: 'bk2', sandi: 'Sandi123' });
  const cWali = await login({ jalur: 'internal', id: 'wali', sandi: 'Sandi123' });
  const cKs = await login({ jalur: 'internal', id: 'kepsek', sandi: 'Sandi123' });
  const cSiswa = await login({ jalur: 'siswa', id: '0123456789', sandi: '15/11/2012' });

  // Cari siswa: siswa boleh se-sekolah tanpa NISN; wali kelas hanya kelasnya.
  const cs = await jalankan(rute('kasus-siswa'), { cookie: cSiswa, query: { q: 'ci', untuk: 'lapor' } });
  assert.deepEqual(cs.json.siswa.map((s) => s.nama), ['Cici Lain']); assert.equal(cs.json.siswa[0].nisn, undefined);
  assert.equal((await jalankan(rute('kasus-siswa'), { cookie: cWali, query: { q: 'ci', untuk: 'lapor' } })).json.siswa.length, 0);

  // Siswa melapor anonim tentang siswa kelas lain → masuk antrean BK pembina K2 (USR-5).
  const lap = await jalankan(rute('kejadian-buat'), { method: 'POST', cookie: cSiswa, body: { judul: 'Perundungan', siswa_ids: ['SIS-3'], uraian: 'Diejek terus', anonim: true, waktu_kejadian: '07:30' } });
  assert.equal(lap.status, 200, JSON.stringify(lap.json));
  assert.equal(t._data.notifikasi.at(-1).user_id, 'USR-5');
  const antre2 = await jalankan(rute('kejadian-daftar'), { cookie: cBk2, query: { mode: 'masuk' } });
  assert.equal(antre2.json.laporan.length, 1); assert.equal(antre2.json.laporan[0].nama_pelapor, 'Anonim');
  assert.equal((await jalankan(rute('kejadian-daftar'), { cookie: cBk, query: { mode: 'masuk' } })).json.laporan.length, 0);
  const milikSiswa = await jalankan(rute('kejadian-daftar'), { cookie: cSiswa });
  assert.equal(milikSiswa.json.laporan[0].nama_pelapor, 'Andi');
  assert.equal((await jalankan(rute('kejadian-daftar'), { cookie: cWali, query: { mode: 'masuk' } })).status, 403);

  // Wali kelas melapor siswa kelasnya; ditolak untuk siswa kelas lain.
  assert.equal((await jalankan(rute('kejadian-buat'), { method: 'POST', cookie: cWali, body: { judul: 'X', siswa_ids: 'SIS-3', uraian: 'y' } })).status, 403);
  const lw = await jalankan(rute('kejadian-buat'), { method: 'POST', cookie: cWali, body: { judul: 'Bolos', siswa_ids: 'SIS-2', uraian: 'Tidak masuk jam 3', tanggal_kejadian: hariIni() } });
  assert.equal(lw.status, 200);
  const det = await jalankan(rute('kejadian-detail'), { cookie: cBk, query: { id: lw.json.kejadian_id } });
  assert.equal(det.json.bisa_tindak, true); assert.equal(det.json.nama_pelapor, 'Wali VIII-2');
  assert.equal((await jalankan(rute('kejadian-detail'), { cookie: cBk2, query: { id: lw.json.kejadian_id } })).status, 403);

  // Eskalasi → kartu masalah, pelapor dapat notifikasi; dua kali ditolak.
  const esk = await jalankan(rute('kejadian-tindak'), { method: 'POST', cookie: cBk, body: { id: lw.json.kejadian_id, aksi: 'eskalasi', catatan: 'Panggil siswa' } });
  assert.equal(esk.status, 200, JSON.stringify(esk.json));
  assert.equal(t._data.notifikasi.at(-1).user_id, 'USR-9');
  assert.equal((await jalankan(rute('kejadian-tindak'), { method: 'POST', cookie: cBk, body: { id: lw.json.kejadian_id, aksi: 'eskalasi' } })).status, 400);

  // Kartu: wali tidak melihat karena hanya_bk; setelah 'info' boleh lihat tapi tidak ubah.
  assert.equal((await jalankan(rute('kartu-daftar'), { cookie: cWali })).json.kartu.length, 0);
  assert.equal((await jalankan(rute('kartu-ubah'), { method: 'POST', cookie: cBk, body: { id: esk.json.kartu_id, visibilitas: 'info', tingkat: 'Sedang' } })).status, 200);
  assert.equal((await jalankan(rute('kartu-daftar'), { cookie: cWali })).json.kartu.length, 1);
  assert.equal((await jalankan(rute('kartu-ubah'), { method: 'POST', cookie: cWali, body: { id: esk.json.kartu_id, status: 'selesai' } })).status, 403);
  assert.equal((await jalankan(rute('kartu-ubah'), { method: 'POST', cookie: cBk, body: { id: esk.json.kartu_id, tingkat: 'Parah' } })).status, 400);

  // Konseling: sesi ke-1, status jadi ditangani; detail memuat riwayat.
  const ks = await jalankan(rute('konseling-buat'), { method: 'POST', cookie: cBk, body: { kartu_id: esk.json.kartu_id, tanggal: hariIni(), masalah: 'Bolos', proses: 'Wawancara', waktu_mulai: '09:00' } });
  assert.equal(ks.json.sesi_ke, 1);
  const kd = await jalankan(rute('kartu-detail'), { cookie: cBk, query: { id: esk.json.kartu_id } });
  assert.equal(kd.json.status, 'ditangani'); assert.equal(kd.json.riwayat_konseling.length, 1);
  assert.equal((await jalankan(rute('kartu-ubah'), { method: 'POST', cookie: cBk, body: { id: esk.json.kartu_id, status: 'selesai', hasil: 'Membaik' } })).json.pesan, 'Kartu masalah ditutup (selesai).');
  assert.equal(t._data.kartu_masalah[0].tanggal_selesai, hariIni());

  // Catatan: wali menulis (selalu hanya_bk), BK melihat, wali hanya hapus miliknya.
  const ct = await jalankan(rute('catatan-buat'), { method: 'POST', cookie: cWali, body: { siswa_id: 'SIS-1', kategori: 'Prestasi/Positif', narasi: 'Juara kelas', visibilitas: 'terbuka' } });
  assert.equal(ct.status, 200);
  assert.equal(t._data.catatan_masalah[0].visibilitas, 'hanya_bk');
  assert.equal((await jalankan(rute('catatan-daftar'), { cookie: cBk })).json.catatan.length, 1);
  assert.equal((await jalankan(rute('catatan-daftar'), { cookie: cBk2 })).json.catatan.length, 0);
  assert.equal((await jalankan(rute('catatan-buat'), { method: 'POST', cookie: cWali, body: { siswa_id: 'SIS-3', kategori: 'Masalah Ringan', narasi: 'x' } })).status, 403);
  assert.equal((await jalankan(rute('catatan-hapus'), { method: 'POST', cookie: cBk, body: { id: ct.json.catatan_id } })).status, 403);
  assert.equal((await jalankan(rute('catatan-hapus'), { method: 'POST', cookie: cWali, body: { id: ct.json.catatan_id } })).status, 200);

  // Kepsek: rekap angka saja, tidak boleh daftar kartu.
  assert.equal((await jalankan(rute('kartu-daftar'), { cookie: cKs })).status, 403);
  const rk = await jalankan(rute('kartu-rekap'), { cookie: cKs });
  assert.equal(rk.json.total, 1); assert.equal(rk.json.per_tingkat.Sedang, 1); assert.equal(JSON.stringify(rk.json).includes('Bolos'), false);
  assert.equal((await jalankan(rute('kartu-rekap'), { cookie: cWali })).status, 403);
});

test('layanan BK: jurnal (sasaran siswa/kelas, milik sendiri, atas nama), RPL draf→final, laporan merujuk RPL, cetak', async () => {
  const d = dataDasar();
  const salt = 's-5';
  d.users.push({ user_id: 'USR-5', username: 'bk2', nama: 'BK Lain', nip: '1990', password_hash: hashSandi('Sandi123', salt), salt, jalur: 'konselor', roles: 'guru_bk', role_utama: 'guru_bk', status: 'aktif' });
  d.jurnal_harian = [{ jurnal_id: 'JRN-0001', tanggal: '2026-10-01', user_id: 'USR-5', jenis_layanan: 'Konsultasi', bidang_layanan: 'Sosial', sasaran: 'Orang tua Budi', uraian_kegiatan: 'Lama' }];
  d.rpl = []; d.laporan_layanan = []; d.id_counters.push({ prefix: 'JRN', next_val: 2 });
  d.topik_materi = [{ bidang: 'Belajar', judul: 'Cara belajar efektif', no_urut: 1 }];
  d.metode_media = [{ jenis: 'Metode', nama: 'Diskusi', no_urut: 1 }, { jenis: 'Media', nama: 'Proyektor', no_urut: 1 }];
  const t = buatTiruan(d); _setKlien(t);
  const login = async (body) => (await jalankan(rute('masuk'), { method: 'POST', body })).cookie.split(';')[0];
  const cKoor = await login({ jalur: 'internal', id: 'ramli', sandi: 'Sandi123' });
  const cBk2 = await login({ jalur: 'internal', id: 'bk2', sandi: 'Sandi123' });

  const o = await jalankan(rute('layanan-opsi'), { cookie: cKoor });
  assert.equal(o.status, 200, JSON.stringify(o.json));
  assert.ok(o.json.jenis.includes('Tugas Tambahan')); assert.deepEqual(o.json.metode, ['Diskusi']); assert.deepEqual(o.json.media, ['Proyektor']);
  assert.deepEqual(o.json.guru.map((g) => g.user_id).sort(), ['USR-1', 'USR-5']);

  // Guru BK lain tidak melihat jurnal koordinator dan sebaliknya hanya miliknya.
  const j = { tanggal: hariIni(), waktu_mulai: '08:00', waktu_selesai: '08:40', jenis_layanan: 'Konseling Individual', bidang_layanan: 'Pribadi', sasaran_tipe: 'siswa', sasaran_ids: ['SIS-1', 'SIS-2'], uraian_kegiatan: 'Konseling', hasil_dicapai: 'Paham' };
  const s1 = await jalankan(rute('jurnal-simpan'), { method: 'POST', cookie: cKoor, body: j });
  assert.equal(s1.status, 200, JSON.stringify(s1.json));
  assert.equal(t._data.jurnal_harian.at(-1).sasaran, 'Andi, Budi');
  assert.equal((await jalankan(rute('jurnal-daftar'), { cookie: cBk2 })).json.jurnal.length, 1);
  assert.equal((await jalankan(rute('jurnal-detail'), { cookie: cBk2, query: { id: s1.json.jurnal_id } })).status, 403);
  assert.equal((await jalankan(rute('jurnal-simpan'), { method: 'POST', cookie: cKoor, body: { ...j, waktu_selesai: '07:00' } })).status, 400);
  assert.equal((await jalankan(rute('jurnal-simpan'), { method: 'POST', cookie: cKoor, body: { ...j, sasaran_ids: [] } })).status, 400);
  // Koordinator mencatat atas nama Guru BK lain, sasaran kelas.
  const s2 = await jalankan(rute('jurnal-simpan'), { method: 'POST', cookie: cKoor, body: { ...j, user_id: 'USR-5', jenis_layanan: 'Tugas Tambahan', sasaran_tipe: 'kelas', sasaran_ids: 'K1' } });
  assert.equal(t._data.jurnal_harian.at(-1).user_id, 'USR-5'); assert.equal(t._data.jurnal_harian.at(-1).sasaran, 'VIII-2');
  // Jurnal lama berteks bebas tetap bisa diubah tanpa memilih ulang sasaran.
  const ubahLama = await jalankan(rute('jurnal-simpan'), { method: 'POST', cookie: cBk2, body: { jurnal_id: 'JRN-0001', tanggal: '2026-10-01', jenis_layanan: 'Konsultasi', bidang_layanan: 'Sosial', uraian_kegiatan: 'Diperbarui' } });
  assert.equal(ubahLama.status, 200, JSON.stringify(ubahLama.json));
  assert.equal(t._data.jurnal_harian[0].sasaran, 'Orang tua Budi');
  // Cetak: guru BK selalu miliknya sendiri.
  const ck = await jalankan(rute('jurnal-cetak'), { cookie: cBk2, query: { dari: '2026-01-01', sampai: hariIni(), user_id: 'USR-1' } });
  assert.equal(ck.status, 200); assert.equal(ck.json.guru.nama, 'BK Lain'); assert.equal(ck.json.jurnal.length, 2); assert.equal(ck.json.ttd.kanan.jabatan, 'Guru BK');
  assert.equal((await jalankan(rute('jurnal-hapus'), { method: 'POST', cookie: cBk2, body: { id: s1.json.jurnal_id } })).status, 403);

  // RPL → final → laporan merujuk → RPL tidak bisa dihapus.
  const rpl = await jalankan(rute('rpl-simpan'), { method: 'POST', cookie: cBk2, body: { topik: 'Cara belajar efektif', jenis_layanan: 'Layanan Klasikal', bidang_layanan: 'Belajar', komponen_layanan: 'Layanan Dasar', tanggal_rencana: hariIni(), tujuan_umum: 'Siswa memahami cara belajar', sasaran_kelas: 'VIII-2' } });
  assert.equal(rpl.status, 200, JSON.stringify(rpl.json));
  assert.equal(t._data.rpl[0].status, 'draft'); assert.equal(t._data.rpl[0].tahun_ajaran, '2026/2027');
  assert.equal((await jalankan(rute('rpl-final'), { method: 'POST', cookie: cBk2, body: { id: rpl.json.rpl_id, final: true } })).status, 200);
  assert.equal(t._data.rpl[0].status, 'final');
  // Laporan tidak boleh merujuk RPL milik guru lain.
  const lapIsi = { rpl_id: rpl.json.rpl_id, jenis_layanan: 'Layanan Klasikal', bidang_layanan: 'Belajar', tanggal_pelaksanaan: hariIni(), kelas_id: 'K1', jumlah_peserta: '32', topik: 'Cara belajar', deskripsi_kegiatan: 'Ceramah dan diskusi' };
  assert.equal((await jalankan(rute('laporan-layanan-simpan'), { method: 'POST', cookie: cKoor, body: lapIsi })).status, 400);
  const lap = await jalankan(rute('laporan-layanan-simpan'), { method: 'POST', cookie: cBk2, body: lapIsi });
  assert.equal(lap.status, 200, JSON.stringify(lap.json));
  assert.equal((await jalankan(rute('rpl-hapus'), { method: 'POST', cookie: cBk2, body: { id: rpl.json.rpl_id } })).status, 400);
  const ld = await jalankan(rute('laporan-layanan-detail'), { cookie: cKoor, query: { id: lap.json.laporan_id } });
  assert.equal(ld.json.kode_rpl, rpl.json.rpl_id); assert.equal(ld.json.nama_kelas, 'VIII-2'); assert.equal(ld.json.ttd.kanan.nama, 'BK Lain');
  assert.equal((await jalankan(rute('laporan-layanan-daftar'), { cookie: cKoor, query: { user_id: 'USR-5' } })).json.laporan.length, 1);
  assert.equal((await jalankan(rute('laporan-layanan-simpan'), { method: 'POST', cookie: cBk2, body: { ...lapIsi, jumlah_peserta: 'banyak' } })).status, 400);

  // Wali kelas / siswa tidak punya akses.
  const cSiswa = await login({ jalur: 'siswa', id: '0123456789', sandi: '15/11/2012' });
  assert.equal((await jalankan(rute('jurnal-daftar'), { cookie: cSiswa })).status, 403);
});

test('data: siswa sesuai cakupan, ubah & mutasi, pengurus kelas, kelas & penugasan, pengguna, pengaturan', async () => {
  const d = dataDasar();
  const salt = 's-6';
  d.users.push(
    { user_id: 'USR-9', username: 'wali', nama: 'Wali VIII-2', password_hash: hashSandi('Sandi123', salt), salt, jalur: 'guru', roles: 'wali_kelas', role_utama: 'wali_kelas', status: 'aktif' },
    { user_id: 'USR-8', username: 'gwali', nama: 'Guru Wali', password_hash: hashSandi('Sandi123', salt), salt, jalur: 'guru', roles: 'guru_wali', role_utama: 'guru_wali', status: 'aktif' }
  );
  d.kelas.push({ kelas_id: 'K2', nama_kelas: 'IX-1', tahun_ajaran: '2026/2027', wali_kelas_user_id: 'USR-X' });
  d.kelas[0].tahun_ajaran = '2026/2027';
  d.siswa.push({ siswa_id: 'SIS-3', nisn: '0000000003', nama: 'Cici', jk: 'P', tgl_lahir: '2011-01-01', status: 'aktif', kelas_id: 'K2' });
  d.bimbingan_wali = [{ grup_id: 'GRP-1', nama_grup: 'Kelompok A', guru_wali_user_id: 'USR-8', siswa_ids: 'SIS-2', status: 'aktif' }];
  d.siswa_ortu.push({ siswa_id: 'SIS-2', nama_ayah: 'Pak Budi', nik_ayah: '7371000000000002' });
  d.penugasan_mengajar = [];
  const t = buatTiruan(d); _setKlien(t);
  const login = async (body) => (await jalankan(rute('masuk'), { method: 'POST', body })).cookie.split(';')[0];
  const cKoor = await login({ jalur: 'internal', id: 'ramli', sandi: 'Sandi123' });
  const cWali = await login({ jalur: 'internal', id: 'wali', sandi: 'Sandi123' });
  const cGw = await login({ jalur: 'internal', id: 'gwali', sandi: 'Sandi123' });

  assert.equal((await jalankan(rute('siswa-daftar'), { cookie: cKoor })).json.siswa.length, 3);
  assert.deepEqual((await jalankan(rute('siswa-daftar'), { cookie: cWali })).json.siswa.map((s) => s.siswa_id).sort(), ['SIS-1', 'SIS-2']);
  // Guru wali hanya anggota kelompoknya (bukan sekelas), tanpa NIK ortu.
  assert.deepEqual((await jalankan(rute('siswa-daftar'), { cookie: cGw })).json.siswa.map((s) => s.siswa_id), ['SIS-2']);
  const dg = await jalankan(rute('siswa-detail'), { cookie: cGw, query: { id: 'SIS-2' } });
  assert.equal(dg.status, 200); assert.equal(dg.json.ortu.nik_ayah, undefined); assert.equal(dg.json.periodik, null); assert.deepEqual(dg.json.grup_wali, ['Kelompok A']);
  assert.equal((await jalankan(rute('siswa-detail'), { cookie: cGw, query: { id: 'SIS-1' } })).status, 403);

  // Wali kelas mengubah siswa kelasnya; tidak boleh memindah ke kelas lain; NISN unik.
  const ubahBudi = { siswa_id: 'SIS-2', nisn: '0123456780', nama: 'Budi Santoso', jk: 'L', tgl_lahir: '01/01/2012', kelas_id: 'K1', no_hp_ortu: '081234567890' };
  assert.equal((await jalankan(rute('siswa-simpan'), { method: 'POST', cookie: cWali, body: ubahBudi })).status, 200);
  assert.equal(t._data.siswa[1].nama, 'Budi Santoso');
  assert.equal((await jalankan(rute('siswa-simpan'), { method: 'POST', cookie: cWali, body: { ...ubahBudi, kelas_id: 'K2' } })).status, 403);
  assert.equal((await jalankan(rute('siswa-simpan'), { method: 'POST', cookie: cKoor, body: { ...ubahBudi, nisn: '0000000003' } })).status, 400);
  assert.equal((await jalankan(rute('siswa-simpan'), { method: 'POST', cookie: cKoor, body: { ...ubahBudi, no_hp_ortu: '12345' } })).status, 400);
  const baru = await jalankan(rute('siswa-simpan'), { method: 'POST', cookie: cKoor, body: { nisn: '0000000009', nama: 'Dodi', jk: 'L', tgl_lahir: '2012-03-03', kelas_id: 'K2', sekolah_asal: 'SMPN 1' } });
  assert.equal(baru.status, 200, JSON.stringify(baru.json));

  // Pengurus: ketua lama dilepas otomatis.
  assert.equal((await jalankan(rute('siswa-pengurus'), { method: 'POST', cookie: cKoor, body: { id: 'SIS-2', jabatan: 'ketua', jadi: true } })).status, 200);
  assert.equal(t._data.siswa[0].is_ketua_kelas, 'tidak'); assert.equal(t._data.siswa[1].is_ketua_kelas, 'ya');
  assert.equal((await jalankan(rute('siswa-pengurus'), { method: 'POST', cookie: cWali, body: { id: 'SIS-1', jabatan: 'ketua', jadi: true } })).status, 403);
  // Mutasi keluar.
  assert.equal((await jalankan(rute('siswa-mutasi-keluar'), { method: 'POST', cookie: cKoor, body: { id: 'SIS-3', sekolah_tujuan: 'SMPN 5 Gowa' } })).status, 200);
  assert.equal(t._data.siswa[2].status, 'mutasi_keluar');
  assert.equal((await jalankan(rute('siswa-daftar'), { cookie: cKoor, query: { status: 'mutasi_keluar' } })).json.siswa.length, 1);

  // Kelas: wali rangkap ditolak; penugasan bentrok ditolak dan peran guru_mapel ditambahkan.
  assert.equal((await jalankan(rute('kelas-simpan'), { method: 'POST', cookie: cKoor, body: { nama_kelas: 'IX-2', tingkat: 'IX', wali_kelas_user_id: 'USR-9' } })).status, 400);
  assert.equal((await jalankan(rute('kelas-simpan'), { method: 'POST', cookie: cKoor, body: { nama_kelas: 'viii-2' } })).status, 400);
  assert.equal((await jalankan(rute('kelas-hapus'), { method: 'POST', cookie: cKoor, body: { id: 'K1' } })).status, 400);
  assert.equal((await jalankan(rute('kelas-simpan'), { method: 'POST', cookie: cWali, body: { nama_kelas: 'X' } })).status, 403);
  const p1 = await jalankan(rute('penugasan-simpan'), { method: 'POST', cookie: cKoor, body: { user_id: 'USR-9', kelas_id: 'K1', mapel: 'IPA', hari: 'Senin', jam_ke_mulai: 1, jam_ke_selesai: 2 } });
  assert.equal(p1.status, 200, JSON.stringify(p1.json));
  assert.ok(t._data.users.find((u) => u.user_id === 'USR-9').roles.includes('guru_mapel'));
  assert.equal((await jalankan(rute('penugasan-simpan'), { method: 'POST', cookie: cKoor, body: { user_id: 'USR-8', kelas_id: 'K1', mapel: 'IPS', hari: 'Senin', jam_ke_mulai: 2, jam_ke_selesai: 3 } })).status, 400);
  assert.equal((await jalankan(rute('penugasan-simpan'), { method: 'POST', cookie: cKoor, body: { user_id: 'USR-9', kelas_id: 'K2', mapel: 'IPA', hari: 'Senin', jam_ke_mulai: 2, jam_ke_selesai: 2 } })).status, 400);
  assert.equal((await jalankan(rute('grup-wali-simpan'), { method: 'POST', cookie: cKoor, body: { nama_grup: 'B', guru_wali_user_id: 'USR-8', siswa_ids: ['SIS-2'] } })).status, 400);

  // Pengguna: buat (sandi sementara sekali tampil), bentrok username, reset, nonaktif diri sendiri ditolak.
  const akun = await jalankan(rute('pengguna-simpan'), { method: 'POST', cookie: cKoor, body: { nama: 'Bu Guru', username: 'buguru', roles: ['guru_mapel'], email: 'bu@sekolah.id' } });
  assert.equal(akun.status, 200, JSON.stringify(akun.json)); assert.match(akun.json.sandi, /^[A-Za-z]{7}\d{3}$/);
  assert.equal(t._data.users.at(-1).harus_ganti_sandi, 'ya');
  assert.equal((await jalankan(rute('pengguna-simpan'), { method: 'POST', cookie: cKoor, body: { nama: 'X', username: 'BUGURU', roles: ['guru_mapel'] } })).status, 400);
  assert.equal((await jalankan(rute('pengguna-simpan'), { method: 'POST', cookie: cKoor, body: { nama: 'X', username: 'xxxx', roles: ['siswa'] } })).status, 400);
  assert.equal((await jalankan(rute('pengguna-reset'), { method: 'POST', cookie: cKoor, body: { id: akun.json.user_id } })).status, 200);
  assert.equal((await jalankan(rute('pengguna-status'), { method: 'POST', cookie: cKoor, body: { id: 'USR-1', status: 'nonaktif' } })).status, 400);
  assert.equal((await jalankan(rute('pengguna-status'), { method: 'POST', cookie: cKoor, body: { id: 'USR-2', status: 'aktif' } })).status, 200);
  assert.equal((await jalankan(rute('pengguna-daftar'), { cookie: cWali })).status, 403);

  // Pengaturan: validasi & upsert kunci baru.
  assert.equal((await jalankan(rute('pengaturan-simpan'), { method: 'POST', cookie: cKoor, body: { nilai: { tahun_ajaran_aktif: '2026-2027' } } })).status, 400);
  const ps = await jalankan(rute('pengaturan-simpan'), { method: 'POST', cookie: cKoor, body: { nilai: { nama_dinas: 'DINAS PENDIDIKAN', semester_aktif: 'Genap' } } });
  assert.equal(ps.status, 200, JSON.stringify(ps.json));
  const pb = await jalankan(rute('pengaturan'), { cookie: cKoor });
  assert.equal(pb.json.kolom.find((k) => k.key === 'nama_dinas').value, 'DINAS PENDIDIKAN');
  assert.equal(pb.json.kolom.find((k) => k.key === 'semester_aktif').value, 'Genap');
});

test('asesmen: token kelas, siswa mengisi sekali per semester, skor sama mesin lama, cakupan staf, potensi orang tua', async () => {
  const d = dataDasar();
  d.asesmen_hasil = []; d.token_akses = []; d.token_pemakaian = []; d.asesmen_gaya_belajar = [];
  d.kelas.push({ kelas_id: 'K2', nama_kelas: 'IX-1', guru_bk_user_id: 'USR-X' });
  d.siswa.push({ siswa_id: 'SIS-3', nisn: '0000000003', nama: 'Cici', tgl_lahir: '2011-01-01', status: 'aktif', kelas_id: 'K2' });
  const t = buatTiruan(d); _setKlien(t);
  const login = async (body) => (await jalankan(rute('masuk'), { method: 'POST', body })).cookie.split(';')[0];
  const cKoor = await login({ jalur: 'internal', id: 'ramli', sandi: 'Sandi123' });
  const cBk = (await jalankan(rute('ganti-peran'), { method: 'POST', cookie: cKoor, body: { peran: 'guru_bk' } })).cookie.split(';')[0];
  const cSiswa = await login({ jalur: 'siswa', id: '0123456789', sandi: '15/11/2012' });
  const cOrtu = await login({ jalur: 'ortu', id: '7371000000000001', sandi: '01/02/1980' });

  // Guru BK hanya untuk kelas binaan.
  assert.equal((await jalankan(rute('token-buat'), { method: 'POST', cookie: cBk, body: { instrumen: 'A-02', target: 'kelas', kelas_ids: ['K2'] } })).status, 403);
  const tk = await jalankan(rute('token-buat'), { method: 'POST', cookie: cBk, body: { instrumen: 'A-02', target: 'kelas', kelas_ids: ['K1'] } });
  assert.equal(tk.status, 200, JSON.stringify(tk.json));
  assert.match(tk.json.kode_token, /^[A-HJ-NP-Z2-9]{5}$/); assert.equal(tk.json.jumlah_siswa, 2);

  // Token salah instrumen ditolak; benar diterima.
  assert.equal((await jalankan(rute('asesmen-token-cek'), { method: 'POST', cookie: cSiswa, body: { kode: tk.json.kode_token, instrumen: 'A-05' } })).status, 400);
  assert.equal((await jalankan(rute('asesmen-token-cek'), { method: 'POST', cookie: cSiswa, body: { kode: tk.json.kode_token.toLowerCase(), instrumen: 'A-02' } })).status, 200);

  const { BANK_SOAL } = await import('../lib/instrumen.js');
  const jawab = Object.fromEntries(BANK_SOAL['A-02'].pertanyaan.map((p, i) => [p.id, ['A', 'B', 'C'][i % 3]]));
  const kurang = { ...jawab }; delete kurang.gb1;
  assert.equal((await jalankan(rute('asesmen-kirim'), { method: 'POST', cookie: cSiswa, body: { kode: tk.json.kode_token, instrumen: 'A-02', jawaban: kurang } })).status, 400);
  const k = await jalankan(rute('asesmen-kirim'), { method: 'POST', cookie: cSiswa, body: { kode: tk.json.kode_token, instrumen: 'A-02', jawaban: jawab } });
  assert.equal(k.status, 200, JSON.stringify(k.json));
  assert.equal(t._data.asesmen_hasil.length, 1); assert.equal(t._data.asesmen_gaya_belajar.length, 1); assert.equal(t._data.token_pemakaian.length, 1);
  assert.match(k.json.hasil.interpretasi, /^Kecenderungan paling dominan/);
  // Tidak bisa mengisi dua kali semester ini.
  assert.equal((await jalankan(rute('asesmen-kirim'), { method: 'POST', cookie: cSiswa, body: { kode: tk.json.kode_token, instrumen: 'A-02', jawaban: jawab } })).status, 400);
  // Staf: kelengkapan & daftar; detail oleh orang tua (anak sendiri).
  const kl = await jalankan(rute('asesmen-kelengkapan'), { cookie: cBk, query: { kelas_id: 'K1' } });
  assert.equal(kl.json.siswa.find((s) => s.siswa_id === 'SIS-1').isi['A-02'], true);
  assert.equal((await jalankan(rute('asesmen-daftar'), { cookie: cBk })).json.hasil.length, 1);
  const hid = t._data.asesmen_hasil[0].hasil_id;
  assert.equal((await jalankan(rute('asesmen-detail'), { cookie: cOrtu, query: { id: hid } })).status, 200);
  const ps = await jalankan(rute('asesmen-saya'), { cookie: cOrtu });
  assert.equal(ps.json.instrumen.find((m) => m.kode === 'A-02').hasil.hasil_id, hid);
  // Hapus oleh BK → siswa bisa mengisi ulang.
  assert.equal((await jalankan(rute('asesmen-hapus'), { method: 'POST', cookie: cBk, body: { id: hid } })).status, 200);
  assert.equal(t._data.asesmen_gaya_belajar.length, 0);
  assert.equal((await jalankan(rute('asesmen-token-cek'), { method: 'POST', cookie: cSiswa, body: { kode: tk.json.kode_token, instrumen: 'A-02' } })).status, 200);
  // Siswa kelas lain tidak termasuk token kelas K1.
  assert.equal((await jalankan(rute('token-daftar'), { cookie: cSiswa })).status, 403);
});

test('sosiometri: token A-07, siswa memilih teman sekelas, validasi, sosiogram & status sosial, bullying khusus BK', async () => {
  const d = dataDasar();
  d.token_akses = []; d.token_pemakaian = []; d.sosiometri = []; d.sosiometri_bullying = [];
  ['SIS-4|Dodi|L', 'SIS-5|Eka|P', 'SIS-6|Fani|P'].forEach((x) => { const [id, nama, jk] = x.split('|'); d.siswa.push({ siswa_id: id, nisn: '000000000' + id.slice(-1), nama, jk, tgl_lahir: '2012-01-01', status: 'aktif', kelas_id: 'K1' }); });
  d.siswa.push({ siswa_id: 'SIS-9', nisn: '0000000009', nama: 'Zaki', tgl_lahir: '2011-01-01', status: 'aktif', kelas_id: 'K2' });
  d.kelas.push({ kelas_id: 'K2', nama_kelas: 'IX-1', guru_bk_user_id: 'USR-X' });
  const t = buatTiruan(d); _setKlien(t);
  const login = async (body) => (await jalankan(rute('masuk'), { method: 'POST', body })).cookie.split(';')[0];
  const cKoor = await login({ jalur: 'internal', id: 'ramli', sandi: 'Sandi123' });
  const cBk = (await jalankan(rute('ganti-peran'), { method: 'POST', cookie: cKoor, body: { peran: 'guru_bk' } })).cookie.split(';')[0];
  const cSiswa = await login({ jalur: 'siswa', id: '0123456789', sandi: '15/11/2012' });

  const tk = await jalankan(rute('token-buat'), { method: 'POST', cookie: cBk, body: { instrumen: 'A-07', target: 'kelas', kelas_ids: ['K1'] } });
  assert.equal(tk.status, 200, JSON.stringify(tk.json));
  // Kotak token di beranda mengenali token sosiometri.
  const kenal = await jalankan(rute('asesmen-token-cek'), { method: 'POST', cookie: cSiswa, body: { kode: tk.json.kode_token } });
  assert.equal(kenal.json.instrumen, 'A-07');
  assert.equal((await jalankan(rute('sosio-token-cek'), { method: 'POST', cookie: cSiswa, body: { kode: tk.json.kode_token } })).status, 200);
  const tm = await jalankan(rute('sosio-teman'), { cookie: cSiswa });
  assert.deepEqual(tm.json.teman.map((x) => x.nama), ['Budi', 'Dodi', 'Eka', 'Fani']);
  assert.equal(JSON.stringify(tm.json).includes('nisn'), false); // siswa hanya melihat nama
  const kirim = (body, c = cSiswa) => jalankan(rute('sosio-simpan'), { method: 'POST', cookie: c, body });
  assert.equal((await kirim({ kode: 'ZZZZZ', pilihan: ['SIS-2'] })).status, 400);
  assert.equal((await kirim({ kode: tk.json.kode_token, pilihan: ['SIS-2', 'SIS-2'] })).status, 400);
  assert.equal((await kirim({ kode: tk.json.kode_token, pilihan: ['SIS-9'] })).status, 400); // beda kelas
  assert.equal((await kirim({ kode: tk.json.kode_token, pilihan: ['SIS-1'] })).status, 400); // diri sendiri
  assert.equal((await kirim({ kode: tk.json.kode_token, pilihan: ['SIS-2'], tolakan: 'SIS-2' })).status, 400);
  const ok = await kirim({ kode: tk.json.kode_token, pilihan: ['SIS-2', 'SIS-4'], tolakan: 'SIS-6', alasan: 'teman belajar' });
  assert.equal(ok.status, 200, JSON.stringify(ok.json));
  assert.equal(t._data.token_pemakaian.length, 1);
  assert.equal((await kirim({ kode: tk.json.kode_token, pilihan: ['SIS-2'] })).status, 400); // sekali per semester
  assert.equal((await jalankan(rute('asesmen-saya'), { cookie: cSiswa })).json.sosiometri.sudah_semester_ini, true);

  // Guru BK mencatat lembar kertas siswa lain.
  for (const [sid, p, tol] of [['SIS-2', ['SIS-1', 'SIS-4'], 'SIS-6'], ['SIS-4', ['SIS-1', 'SIS-2'], ''], ['SIS-5', ['SIS-1'], 'SIS-6']]) {
    assert.equal((await kirim({ siswa_id: sid, pilihan: p, tolakan: tol }, cBk)).status, 200);
  }
  const st = await jalankan(rute('sosio-status'), { cookie: cBk, query: { kelas_id: 'K1' } });
  assert.equal(st.json.siswa.filter((s) => s.sudah_isi).length, 4);
  assert.equal(st.json.siswa.find((s) => s.siswa_id === 'SIS-1').alasan, 'teman belajar');
  assert.equal((await jalankan(rute('sosio-status'), { cookie: cBk, query: { kelas_id: 'K2' } })).status, 403);

  const g = await jalankan(rute('sosiogram'), { cookie: cBk, query: { kelas_id: 'K1' } });
  assert.equal(g.status, 200, JSON.stringify(g.json));
  const n = Object.fromEntries(g.json.nodes.map((x) => [x.nama, x]));
  assert.equal(n.Andi.dipilih, 3); assert.equal(n.Andi.status, 'Populer');
  assert.equal(n.Fani.ditolak, 3); assert.equal(n.Fani.status, 'Ditolak');
  assert.equal(n.Eka.status, 'Terisolasi');
  assert.deepEqual(g.json.kelompok, [['Andi', 'Budi', 'Dodi']]);
  assert.ok(g.json.kop && g.json.ttd.kanan.jabatan === 'Guru BK');

  // Bullying: hanya BK; pelaku & korban sekelas; siswa ditolak.
  assert.equal((await jalankan(rute('bullying-daftar'), { cookie: cSiswa })).status, 403);
  const bs = (body) => jalankan(rute('bullying-simpan'), { method: 'POST', cookie: cBk, body });
  assert.equal((await bs({ kelas_id: 'K1', pelaku_ids: ['SIS-9'], korban_ids: ['SIS-6'], bentuk: 'Verbal' })).status, 400);
  assert.equal((await bs({ kelas_id: 'K1', pelaku_ids: ['SIS-2'], korban_ids: ['SIS-2'], bentuk: 'Verbal' })).status, 400);
  assert.equal((await bs({ kelas_id: 'K1', pelaku_ids: ['SIS-2', 'SIS-4'], korban_ids: ['SIS-6'], bentuk: 'Verbal', frekuensi: 'Sering', lokasi: 'Kantin' })).status, 200);
  const bd = await jalankan(rute('bullying-daftar'), { cookie: cBk, query: { kelas_id: 'K1' } });
  assert.equal(bd.json.data.length, 1);
  assert.equal(bd.json.rekap.find((r) => r.nama === 'Fani').korban, 1);
  assert.equal((await jalankan(rute('bullying-hapus'), { method: 'POST', cookie: cBk, body: { id: bd.json.data[0].sosiob_id } })).status, 200);
});

test('profil kelas: distribusi tiap instrumen, nama per kecenderungan, rekap per siswa; di luar cakupan ditolak', async () => {
  const d = dataDasar();
  const { hitungSkor } = await import('../lib/skor-asesmen.js');
  const { BANK_SOAL } = await import('../lib/instrumen.js');
  const jwbA02 = (h) => Object.fromEntries(BANK_SOAL['A-02'].pertanyaan.map((p) => [p.id, h]));
  const jwbA01 = { [Object.values(BANK_SOAL['A-01'])[0][0].id]: true };
  const baris = (id, sid, kode, j) => ({ hasil_id: id, siswa_id: sid, instrumen: kode, tahun_ajaran: '2026/2027', semester: 'Ganjil', jawaban_json: JSON.stringify(j), skor_json: JSON.stringify(hitungSkor(kode, j).skor) });
  d.asesmen_hasil = [baris('HSL-1', 'SIS-1', 'A-02', jwbA02('A')), baris('HSL-2', 'SIS-2', 'A-02', jwbA02('A')), baris('HSL-3', 'SIS-1', 'A-01', jwbA01)];
  d.kelas.push({ kelas_id: 'K2', nama_kelas: 'IX-1', guru_bk_user_id: 'USR-X' });
  const t = buatTiruan(d); _setKlien(t);
  const cKoor = (await jalankan(rute('masuk'), { method: 'POST', body: { jalur: 'internal', id: 'ramli', sandi: 'Sandi123' } })).cookie.split(';')[0];
  const cBk = (await jalankan(rute('ganti-peran'), { method: 'POST', cookie: cKoor, body: { peran: 'guru_bk' } })).cookie.split(';')[0];
  const r = await jalankan(rute('asesmen-profil-kelas'), { cookie: cBk, query: { kelas_id: 'K1' } });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  const a02 = r.json.instrumen.find((m) => m.kode === 'A-02');
  assert.equal(a02.jumlah_mengisi, 2);
  assert.equal(a02.dimensi[0].jumlah_dominan, 2); assert.deepEqual(a02.dimensi[0].siswa, ['Andi', 'Budi']);
  const a01 = r.json.instrumen.find((m) => m.kode === 'A-01');
  assert.equal(a01.butir_teratas[0].jumlah, 1); assert.deepEqual(a01.belum, ['Budi']);
  assert.equal(r.json.siswa.find((s) => s.nama === 'Andi').dominan['A-02'], a02.dimensi[0].dimensi);
  assert.equal((await jalankan(rute('asesmen-profil-kelas'), { cookie: cBk, query: { kelas_id: 'K2' } })).status, 403);
});

test('evaluasi: instrumen POP BK per peran, token siswa, sekali per semester/triwulan/sesi, rekap BK', async () => {
  const d = dataDasar();
  d.token_akses = []; d.token_pemakaian = []; d.evaluasi_layanan = [];
  d.users.push({ user_id: 'USR-9', username: 'wali', nama: 'Bu Wali', password_hash: hashSandi('Sandi123', 's-1'), salt: 's-1', jalur: 'guru', roles: 'wali_kelas', role_utama: 'wali_kelas', status: 'aktif', harus_ganti_sandi: 'tidak' });
  d.jurnal_harian = [
    { jurnal_id: 'JRN-1', tanggal: hariIni(), user_id: 'USR-1', jenis_layanan: 'Layanan Klasikal', topik: 'Mengelola waktu', sasaran_tipe: 'kelas', sasaran_ids: 'K1' },
    { jurnal_id: 'JRN-2', tanggal: hariIni(), user_id: 'USR-1', jenis_layanan: 'Konseling Individual', topik: 'Rahasia', sasaran_tipe: 'siswa', sasaran_ids: 'SIS-1' }
  ];
  const t = buatTiruan(d); _setKlien(t);
  const login = async (body) => (await jalankan(rute('masuk'), { method: 'POST', body })).cookie.split(';')[0];
  const cKoor = await login({ jalur: 'internal', id: 'ramli', sandi: 'Sandi123' });
  const cBk = (await jalankan(rute('ganti-peran'), { method: 'POST', cookie: cKoor, body: { peran: 'guru_bk' } })).cookie.split(';')[0];
  const cSiswa = await login({ jalur: 'siswa', id: '0123456789', sandi: '15/11/2012' });
  const cOrtu = await login({ jalur: 'ortu', id: '7371000000000001', sandi: '01/02/1980' });
  const cWali = await login({ jalur: 'internal', id: 'wali', sandi: 'Sandi123' });

  const sy = await jalankan(rute('evaluasi-saya'), { cookie: cSiswa });
  assert.deepEqual(sy.json.instrumen.map((m) => m.kode), ['siswa_proses', 'siswa_hasil']);
  assert.deepEqual(sy.json.instrumen[1].sesi.map((s) => s.jurnal_id), ['JRN-1']); // konseling individual tidak ikut
  assert.equal((await jalankan(rute('evaluasi-saya'), { cookie: cWali })).json.instrumen[0].kode, 'guru_kepsek');
  assert.equal((await jalankan(rute('evaluasi-saya'), { cookie: cOrtu })).json.instrumen[0].kode, 'ortu');

  const isi = (n, pg = 0) => ({ ...Object.fromEntries(Array.from({ length: n }, (_, i) => [`item_${i}`, '4'])), ...Object.fromEntries(Array.from({ length: pg }, (_, i) => [`pg_${i}`, '3'])) });
  const ev = (c, body) => jalankan(rute('evaluasi-kirim'), { method: 'POST', cookie: c, body });
  // Siswa tanpa token ditolak; token evaluasi dibuat BK.
  assert.equal((await ev(cSiswa, { instrumen: 'siswa_proses', jawaban: isi(8, 2) })).status, 400);
  const tk = await jalankan(rute('token-buat'), { method: 'POST', cookie: cBk, body: { instrumen: 'siswa_proses', target: 'kelas', kelas_ids: ['K1'] } });
  assert.equal(tk.status, 200, JSON.stringify(tk.json));
  assert.equal(t._data.token_akses[0].jenis, 'evaluasi');
  // Token evaluasi tidak berlaku untuk asesmen, dan sebaliknya.
  assert.equal((await jalankan(rute('asesmen-token-cek'), { method: 'POST', cookie: cSiswa, body: { kode: tk.json.kode_token, instrumen: 'A-02' } })).status, 400);
  assert.equal((await jalankan(rute('asesmen-token-cek'), { method: 'POST', cookie: cSiswa, body: { kode: tk.json.kode_token } })).json.jenis, 'evaluasi');
  assert.equal((await ev(cSiswa, { instrumen: 'siswa_proses', jawaban: isi(8, 1), kode: tk.json.kode_token })).status, 400); // PG belum lengkap
  assert.equal((await ev(cSiswa, { instrumen: 'siswa_proses', jawaban: isi(8, 2), kode: tk.json.kode_token, saran: 'Mantap' })).status, 200);
  assert.equal((await ev(cSiswa, { instrumen: 'siswa_proses', jawaban: isi(8, 2), kode: tk.json.kode_token })).status, 400); // sekali per semester
  // Hasil per sesi.
  const tk2 = await jalankan(rute('token-buat'), { method: 'POST', cookie: cBk, body: { instrumen: 'siswa_hasil', target: 'kelas', kelas_ids: ['K1'] } });
  assert.equal((await ev(cSiswa, { instrumen: 'siswa_hasil', jawaban: isi(6), kode: tk2.json.kode_token, jurnal_id: 'JRN-2' })).status, 400);
  const h = await ev(cSiswa, { instrumen: 'siswa_hasil', jawaban: isi(6), kode: tk2.json.kode_token, jurnal_id: 'JRN-1' });
  assert.equal(h.json.kategori, 'Sangat Baik');
  assert.equal((await ev(cSiswa, { instrumen: 'siswa_hasil', jawaban: isi(6), kode: tk2.json.kode_token, jurnal_id: 'JRN-1' })).status, 400);
  // Orang tua & guru: langsung, sekali per triwulan; peran tidak boleh mengisi instrumen lain.
  assert.equal((await ev(cOrtu, { instrumen: 'guru_kepsek', jawaban: isi(10) })).status, 403);
  assert.equal((await ev(cOrtu, { instrumen: 'ortu', jawaban: isi(9) })).status, 200);
  assert.equal((await ev(cOrtu, { instrumen: 'ortu', jawaban: isi(9) })).status, 400);
  assert.equal((await ev(cWali, { instrumen: 'guru_kepsek', jawaban: { ...isi(10), item_0: '1' } })).status, 200);
  assert.equal(t._data.evaluasi_layanan.find((e) => e.responden_tipe === 'ortu').responden_id, 'ORTU-SIS-1');

  assert.equal((await jalankan(rute('evaluasi-rekap'), { cookie: cWali })).status, 403);
  const rk = await jalankan(rute('evaluasi-rekap'), { cookie: cBk });
  assert.equal(rk.status, 200, JSON.stringify(rk.json));
  const g = rk.json.instrumen.find((m) => m.kode === 'guru_kepsek');
  assert.equal(g.jumlah_responden, 1); assert.equal(g.rata_per_item[0].rata, '1.00'); assert.equal(g.skor_rata, '3.70');
  const sp = rk.json.instrumen.find((m) => m.kode === 'siswa_proses');
  assert.equal(sp.pilihan_ganda[0].opsi[3].jumlah, 1); assert.equal(sp.saran[0].teks, 'Mantap');
  assert.equal(rk.json.instrumen.find((m) => m.kode === 'siswa_hasil').distribusi_kategori['Sangat Baik'], 1);
});
