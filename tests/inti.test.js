import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.SESI_RAHASIA = 'uji-rahasia-yang-panjangnya-lebih-dari-32-karakter';
process.env.SUPABASE_URL = 'http://tiruan';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'tiruan';

const { hashSandi, periksaSandi, buatSalt } = await import('../lib/sandi.js');
const { tglNormal, hariIni, namaHari, stempelDb } = await import('../lib/waktu.js');
const { _setKlien } = await import('../lib/db.js');
const { buatTiruan, jalankan } = await import('./tiruan-db.js');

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
    id_counters: [{ prefix: 'AKT', next_val: '25' }],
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
  const masuk = (await import('../api/masuk.js')).default;
  const sesi = (await import('../api/sesi.js')).default;
  const beranda = (await import('../api/beranda.js')).default;
  const ganti = (await import('../api/ganti-peran.js')).default;
  const keluar = (await import('../api/keluar.js')).default;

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
  const masuk = (await import('../api/masuk.js')).default;
  const r = await jalankan(masuk, { method: 'POST', body: { jalur: 'internal', id: 'ramli', sandi: 'Sandi123' }, header: { 'x-simbk': '' } });
  assert.equal(r.status, 403);
});

test('masuk siswa (NISN + tgl lahir) mengenali peran Ketua Kelas; beranda siswa hanya datanya sendiri', async () => {
  _setKlien(buatTiruan(dataDasar()));
  const masuk = (await import('../api/masuk.js')).default;
  const beranda = (await import('../api/beranda.js')).default;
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
  const masuk = (await import('../api/masuk.js')).default;
  const r = await jalankan(masuk, { method: 'POST', body: { jalur: 'ortu', id: '7371000000000001', sandi: '01/02/1980' } });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.equal(r.json.nama, 'Pak Andi');
  assert.equal(r.json.nama_anak, 'Andi');
  assert.equal(r.json.role, 'ortu');
});

test('beranda tanpa login ditolak', async () => {
  _setKlien(buatTiruan(dataDasar()));
  const beranda = (await import('../api/beranda.js')).default;
  const r = await jalankan(beranda, {});
  assert.equal(r.status, 401);
  assert.equal(r.json.galat, 'SESI_HABIS');
});
