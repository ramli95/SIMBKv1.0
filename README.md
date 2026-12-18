# SIMBK v2

Sistem Informasi Manajemen Bimbingan dan Konseling — UPTD SPF SMPN 19 Makassar.
Mengacu POP BK 2016 dan Permendikbud 111/2014.

| Bagian | Layanan |
|---|---|
| Tampilan & domain | Vercel (`simbk.vercel.app`) |
| Database | Supabase — proyek *SIMBK SMPN 19 MKS* (region Sydney; fungsi Vercel di `syd1`) |
| Berkas unggahan & email | Google Drive + Gmail sekolah lewat SIMBK Relay (`relay-gas/Relay.gs`) |

## Struktur

```
public/     Tampilan (HTML/CSS/JS tanpa framework) + PWA (manifest, service worker, ikon)
api/        Rute dinamis Vercel api/[rute].js → lib/pintu.js → lib/rute/ (satu fungsi untuk semua alamat;
            nama rute SATU segmen dengan tanda hubung, mis. /api/presensi-kelas)
lib/        Kode server: rute/ (per modul), database, sesi, sandi, waktu WITA, peran
public/modul/  Modul tampilan yang dimuat saat menu dibuka (mis. presensi.js)
tests/      Pengujian (node --test) dengan database tiruan
```

Berkas `index.html`, `manifest.json`, dan `sw.js` di akar repositori adalah PWA lama
(GitHub Pages) yang membungkus SIMBK versi Apps Script. Vercel hanya menyajikan folder
`public/`, jadi keduanya berjalan berdampingan sampai semua modul selesai dipindahkan.

## Keamanan

- Kunci rahasia Supabase (`sb_secret_…`) hanya ada di server (`api/`), tidak pernah dikirim ke browser.
- Sesi = token bertanda tangan di cookie `httpOnly; Secure; SameSite=Lax`. Peran dan status akun
  dicek ulang ke database pada setiap permintaan.
- Setiap `POST` wajib membawa header `X-SIMBK: 1` (perlindungan CSRF).
- Hash kata sandi identik dengan versi Apps Script, jadi semua akun lama tetap bisa masuk.
- Service worker tidak pernah menyimpan respons `/api/` di perangkat.

## Variabel lingkungan (Vercel → Settings → Environment Variables)

Lihat `.env.example`: `SUPABASE_URL`, `SUPABASE_SECRET_KEY` (kunci `sb_secret_…`; kunci lama `SUPABASE_SERVICE_ROLE_KEY` juga diterima), `SESI_RAHASIA`.

## SIMBK Relay (email & Google Drive)

Vercel tidak bisa langsung memakai Gmail/Drive sekolah, jadi SIMBK memakai Apps Script kecil
(`relay-gas/Relay.gs`) yang berjalan atas nama akun Google sekolah. Langkah pasang ada di bagian
atas berkas tersebut. Setelah itu isi `RELAY_URL` dan `RELAY_RAHASIA` di Vercel.
Dipakai untuk: email atur ulang kata sandi (HTML), pemberitahuan sandi diubah, unggah foto profil.

## Pengembangan

```
npm install
npm test
```

## Status migrasi dari Apps Script

- [x] Masuk (Konselor/Guru/Manajemen, Siswa, Orang Tua), sesi, alih peran, keluar
- [x] Beranda semua peran dengan data langsung dari Supabase
- [x] Presensi: absensi harian kelas (Koordinator, Wali Kelas, Guru BK, Ketua/Wakil Ketua Kelas), lihat-saja untuk Wakasek/Kepsek, rekap kalender pribadi untuk Siswa & Orang Tua
- [x] Masuk 3 jalur (Guru, Siswa, Orang Tua); lupa kata sandi lewat email
- [x] Profil: kontak, ganti kata sandi, foto profil (Drive)
- [x] Menu samping berkelompok dengan sembunyi otomatis
- [x] Presensi per sesi mapel (jadwal dari penugasan mengajar, isi di luar jadwal)
- [x] Rekap presensi kelas + cetak F4 (kop, tanda tangan Kepala Sekolah & guru)
- [x] Kasus: Lapor Kejadian, Laporan Masuk, Kartu Masalah + Kartu Konseling, Catatan Siswa, Rekap Kasus
- [x] Asesmen A-01–A-06: token 5 karakter per kelas, pengisian siswa, skor (identik dengan versi Apps Script), hasil & kelengkapan, Potensi Saya/Anak
- [x] Profil Kelas: sebaran hasil tiap instrumen per kelas, nama siswa per kecenderungan, cetak F4 (rekap per siswa: NISN, nama, JK)
- [x] Sosiometri A-07: siswa mengisi dengan token, pencatatan lembar kertas oleh BK/Wali Kelas, sosiogram sasaran, status sosial, kelompok akrab, saran tindak lanjut, cetak F4
- [x] Sosiometri Bullying A-08 (rahasia BK): catat pelaku–korban, rekap per siswa, cetak F4
- [x] Evaluasi layanan (4 instrumen POP BK 2016): siswa dengan token jenis evaluasi, orang tua/guru/kepsek per triwulan, hasil per sesi klasikal, rekap & cetak F4
- [x] Kotak token di beranda siswa langsung membuka formulir yang sesuai
- [x] Data: Data Siswa (biodata lengkap, ubah, mutasi, pengurus), Rombel & Penugasan, Kelompok Guru Wali, Pengguna, Pengaturan Sekolah
- [x] Layanan BK: Jurnal Harian (cetak rekap Lampiran 33, F4 lanskap), RPL (draf/final, cetak), Laporan Layanan (cetak)
- [ ] Modul lain (jurnal, laporan layanan, kasus, asesmen, presensi, dst.) — dipindahkan bertahap
