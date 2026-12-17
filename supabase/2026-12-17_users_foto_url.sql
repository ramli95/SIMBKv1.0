-- Kolom foto profil untuk akun guru/staf (siswa sudah punya siswa.foto_url).
-- Aman: hanya menambah kolom kosong, tidak mengubah atau menghapus data apa pun.
alter table public.users add column if not exists foto_url text;
