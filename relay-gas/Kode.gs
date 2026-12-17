/**
 * SIMBK Relay — jembatan kecil antara SIMBK (Vercel) dan layanan Google
 * milik sekolah:
 *   - aksi "email"  : kirim email HTML lewat MailApp (akun Google sekolah)
 *   - aksi "unggah" : simpan berkas (mis. foto profil) ke Google Drive
 *   - aksi "hapus"  : pindahkan berkas Drive ke tempat sampah
 *   - aksi "ping"   : cek relay hidup + sisa kuota email hari ini
 *
 * CARA PASANG (sekali saja, pakai akun Google pemilik folder Drive SIMBK):
 *   1. Buka script.google.com → Proyek baru → beri nama "SIMBK Relay".
 *   2. Hapus isi Code.gs, tempel seluruh isi berkas ini, simpan.
 *   3. Project Settings (ikon roda gigi) → Script Properties → Add:
 *        RELAY_RAHASIA = (nilai yang sama dengan RELAY_RAHASIA di Vercel)
 *   4. Deploy → New deployment → Select type: Web app
 *        Execute as: Me    ·    Who has access: Anyone
 *      Klik Deploy, izinkan akses (Gmail & Drive), salin "Web app URL".
 *   5. Di Vercel isi RELAY_URL = Web app URL tadi, lalu Redeploy.
 *
 * Keamanan: setiap permintaan wajib membawa RELAY_RAHASIA. Tanpa itu,
 * relay menolak — walau alamatnya diketahui orang lain.
 */

function doPost(e) {
  try {
    const rahasia = PropertiesService.getScriptProperties().getProperty('RELAY_RAHASIA');
    const d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!rahasia || d.rahasia !== rahasia) return balas_({ ok: false, galat: 'Permintaan ditolak.' });

    if (d.aksi === 'ping') {
      return balas_({ ok: true, akun: Session.getEffectiveUser().getEmail(), kuota_email: MailApp.getRemainingDailyQuota() });
    }

    if (d.aksi === 'email') {
      if (!d.ke || !d.subjek) return balas_({ ok: false, galat: 'Penerima dan subjek wajib diisi.' });
      MailApp.sendEmail({
        to: d.ke,
        subject: d.subjek,
        htmlBody: d.html || '',
        body: d.teks || '',
        name: d.nama_pengirim || 'SIMBK',
        noReply: false
      });
      return balas_({ ok: true });
    }

    if (d.aksi === 'unggah') {
      const induk = DriveApp.getFolderById(d.folder_id);
      const folder = d.subfolder ? ambilSubfolder_(induk, d.subfolder) : induk;
      const blob = Utilities.newBlob(Utilities.base64Decode(d.base64), d.mime || 'application/octet-stream', d.nama || 'berkas');
      const berkas = folder.createFile(blob);
      // Beberapa akun Workspace sekolah melarang berbagi ke luar domain:
      // kalau gagal, berkas tetap tersimpan, hanya tautannya yang terbatas.
      try { berkas.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (err) { /* abaikan */ }
      return balas_({ ok: true, id: berkas.getId() });
    }

    if (d.aksi === 'hapus') {
      DriveApp.getFileById(d.id).setTrashed(true);
      return balas_({ ok: true });
    }

    return balas_({ ok: false, galat: 'Aksi tidak dikenal.' });
  } catch (err) {
    return balas_({ ok: false, galat: String(err && err.message || err) });
  }
}

function ambilSubfolder_(induk, nama) {
  const it = induk.getFoldersByName(nama);
  return it.hasNext() ? it.next() : induk.createFolder(nama);
}

function balas_(isi) {
  return ContentService.createTextOutput(JSON.stringify(isi)).setMimeType(ContentService.MimeType.JSON);
}
