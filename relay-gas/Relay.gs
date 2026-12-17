/**
 * SIMBK Relay — jembatan kecil antara SIMBK (Vercel) dan layanan Google
 * milik sekolah:
 *   - aksi "email"  : kirim email HTML lewat MailApp (akun Google sekolah)
 *   - aksi "unggah" : simpan berkas (mis. foto profil) ke Google Drive
 *   - aksi "hapus"  : pindahkan berkas Drive ke tempat sampah
 *   - aksi "ambil"  : baca gambar dari Drive (foto profil ditampilkan lewat SIMBK,
 *                     karena akun belajar.id melarang tautan publik)
 *   - aksi "ping"   : cek relay hidup + sisa kuota email hari ini
 *
 * DISATUKAN KE PROYEK APPS SCRIPT SIMBK LAMA (cukup satu tautan):
 *   1. Buka proyek Apps Script SIMBK yang lama di script.google.com.
 *   2. Tambah berkas (+ → Script) bernama "Relay", tempel seluruh isi
 *      berkas ini, simpan. Nama fungsinya tidak bentrok dengan kode lama
 *      (kode lama hanya punya doGet; berkas ini menambah doPost).
 *   3. Project Settings → Script Properties → Add:
 *        RELAY_RAHASIA = (nilai yang sama dengan RELAY_RAHASIA di Vercel)
 *   4. Deploy → Manage deployments → ikon pensil → Version: New version
 *      → Deploy. Tautan /exec TETAP SAMA dengan aplikasi lama.
 *      Pastikan: Execute as = Me, Who has access = Anyone.
 *   5. Di Vercel isi RELAY_URL = tautan /exec itu, lalu Redeploy.
 *
 * Berkas ini juga bisa berdiri sendiri sebagai proyek terpisah bila perlu.
 *
 * Keamanan: setiap permintaan wajib membawa RELAY_RAHASIA. Tanpa itu,
 * relay menolak — walau alamatnya diketahui orang lain.
 */

function doPost(e) {
  try {
    const rahasia = PropertiesService.getScriptProperties().getProperty('RELAY_RAHASIA');
    const d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!rahasia || d.rahasia !== rahasia) return relayBalas_({ ok: false, galat: 'Permintaan ditolak.' });

    if (d.aksi === 'ping') {
      return relayBalas_({ ok: true, akun: Session.getEffectiveUser().getEmail(), kuota_email: MailApp.getRemainingDailyQuota() });
    }

    if (d.aksi === 'email') {
      if (!d.ke || !d.subjek) return relayBalas_({ ok: false, galat: 'Penerima dan subjek wajib diisi.' });
      MailApp.sendEmail({
        to: d.ke,
        subject: d.subjek,
        htmlBody: d.html || '',
        body: d.teks || '',
        name: d.nama_pengirim || 'SIMBK',
        noReply: false
      });
      return relayBalas_({ ok: true });
    }

    if (d.aksi === 'unggah') {
      const induk = DriveApp.getFolderById(d.folder_id);
      const folder = d.subfolder ? relaySubfolder_(induk, d.subfolder) : induk;
      const blob = Utilities.newBlob(Utilities.base64Decode(d.base64), d.mime || 'application/octet-stream', d.nama || 'berkas');
      const berkas = folder.createFile(blob);
      // Beberapa akun Workspace sekolah melarang berbagi ke luar domain:
      // kalau gagal, berkas tetap tersimpan, hanya tautannya yang terbatas.
      try { berkas.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (err) { /* abaikan */ }
      return relayBalas_({ ok: true, id: berkas.getId() });
    }

    if (d.aksi === 'ambil') {
      // Hanya untuk menampilkan foto di SIMBK: berkas gambar, maks ~1 MB.
      const berkas = DriveApp.getFileById(d.id);
      const blob = berkas.getBlob();
      if (String(blob.getContentType()).indexOf('image/') !== 0) return relayBalas_({ ok: false, galat: 'Bukan berkas gambar.' });
      if (berkas.getSize() > 1048576) return relayBalas_({ ok: false, galat: 'Berkas terlalu besar.' });
      return relayBalas_({ ok: true, mime: blob.getContentType(), base64: Utilities.base64Encode(blob.getBytes()) });
    }

    if (d.aksi === 'hapus') {
      DriveApp.getFileById(d.id).setTrashed(true);
      return relayBalas_({ ok: true });
    }

    return relayBalas_({ ok: false, galat: 'Aksi tidak dikenal.' });
  } catch (err) {
    return relayBalas_({ ok: false, galat: String(err && err.message || err) });
  }
}

function relaySubfolder_(induk, nama) {
  const it = induk.getFoldersByName(nama);
  return it.hasNext() ? it.next() : induk.createFolder(nama);
}

function relayBalas_(isi) {
  return ContentService.createTextOutput(JSON.stringify(isi)).setMimeType(ContentService.MimeType.JSON);
}
