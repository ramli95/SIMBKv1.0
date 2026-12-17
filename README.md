# SIMBK v2

Sistem Informasi Manajemen Bimbingan dan Konseling — UPTD SPF SMPN 19 Makassar.
Mengacu POP BK 2016 dan Permendikbud 111/2014.

| Bagian | Layanan |
|---|---|
| Tampilan & domain | Vercel (`simbk.vercel.app`) |
| Database | Supabase — proyek *SIMBK SMPN 19 MKS* (region Sydney; fungsi Vercel di `syd1`) |
| Berkas unggahan | Google Drive (menyusul) |

## Struktur

```
public/     Tampilan (HTML/CSS/JS tanpa framework) + PWA (manifest, service worker, ikon)
api/        Fungsi server Vercel — satu berkas = satu alamat /api/...
lib/        Kode bersama server: database, sesi, sandi, waktu WITA, peran
tests/      Pengujian (node --test) dengan database tiruan
legacy/     PWA lama yang membungkus SIMBK versi Apps Script
```

## Keamanan

- Kunci rahasia Supabase (`sb_secret_…`) hanya ada di server (`api/`), tidak pernah dikirim ke browser.
- Sesi = token bertanda tangan di cookie `httpOnly; Secure; SameSite=Lax`. Peran dan status akun
  dicek ulang ke database pada setiap permintaan.
- Setiap `POST` wajib membawa header `X-SIMBK: 1` (perlindungan CSRF).
- Hash kata sandi identik dengan versi Apps Script, jadi semua akun lama tetap bisa masuk.
- Service worker tidak pernah menyimpan respons `/api/` di perangkat.

## Variabel lingkungan (Vercel → Settings → Environment Variables)

Lihat `.env.example`: `SUPABASE_URL`, `SUPABASE_SECRET_KEY` (kunci `sb_secret_…`; kunci lama `SUPABASE_SERVICE_ROLE_KEY` juga diterima), `SESI_RAHASIA`.

## Pengembangan

```
npm install
npm test
```

## Status migrasi dari Apps Script

- [x] Masuk (Konselor/Guru/Manajemen, Siswa, Orang Tua), sesi, alih peran, keluar
- [x] Beranda semua peran dengan data langsung dari Supabase
- [ ] Modul lain (jurnal, laporan layanan, kasus, asesmen, presensi, dst.) — dipindahkan bertahap
