/**
 * Templat email SIMBK — HTML berbasis tabel dengan gaya inline supaya tampil
 * rapi di Gmail, Outlook, dan aplikasi email HP. Selalu disertai versi teks.
 */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function bingkai({ sekolah, judul, isiHtml, catatanKaki }) {
  return `<!doctype html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(judul)}</title></head>
<body style="margin:0;padding:0;background:#EEF2F7;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#15233B">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EEF2F7;padding:24px 12px">
<tr><td align="center">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFFFF;border-radius:16px;overflow:hidden;box-shadow:0 6px 24px rgba(21,35,59,.08)">
    <tr><td style="background:#1A5FA3;padding:22px 28px;border-bottom:5px solid #FBD206">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr>
        <td style="width:44px;height:44px;background:#FFFFFF;border-radius:12px;text-align:center;vertical-align:middle;font-size:22px;font-weight:800;color:#1A5FA3">BK</td>
        <td style="padding-left:12px">
          <div style="font-size:19px;font-weight:800;color:#FFFFFF;letter-spacing:-.01em">SIMBK</div>
          <div style="font-size:12px;color:#DCE7F4">${esc(sekolah)}</div>
        </td>
      </tr></table>
    </td></tr>
    <tr><td style="padding:28px 28px 8px">
      <h1 style="margin:0 0 14px;font-size:20px;line-height:1.3;color:#0F4377">${esc(judul)}</h1>
      ${isiHtml}
    </td></tr>
    <tr><td style="padding:8px 28px 26px">
      <div style="border-top:1px solid #E3E9F2;padding-top:14px;font-size:12px;line-height:1.6;color:#6B7689">${catatanKaki}</div>
    </td></tr>
  </table>
  <div style="max-width:560px;font-size:11px;color:#8A96AA;padding:14px 8px;line-height:1.5">
    Email ini dikirim otomatis oleh SIMBK — Sistem Informasi Manajemen Bimbingan dan Konseling ${esc(sekolah)}. Mohon tidak membalas email ini.
  </div>
</td></tr>
</table>
</body></html>`;
}

export function emailResetSandi({ nama, username, tautan, sekolah, menit = 30, waktu }) {
  const judul = 'Permintaan atur ulang kata sandi';
  const isiHtml = `
      <p style="margin:0 0 12px;font-size:14.5px;line-height:1.6">Yth. <b>${esc(nama)}</b>,</p>
      <p style="margin:0 0 16px;font-size:14.5px;line-height:1.6">Kami menerima permintaan untuk mengatur ulang kata sandi akun SIMBK Anda
        (nama pengguna <b>${esc(username)}</b>). Klik tombol di bawah untuk membuat kata sandi baru.</p>
      <table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 18px"><tr>
        <td style="background:#1A5FA3;border-radius:12px;border-bottom:3px solid #0F4377">
          <a href="${esc(tautan)}" style="display:inline-block;padding:13px 26px;font-size:15px;font-weight:700;color:#FFFFFF;text-decoration:none">Buat kata sandi baru</a>
        </td></tr></table>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FFF7D6;border:1px solid #F3E2A0;border-radius:12px;margin:0 0 16px"><tr>
        <td style="padding:12px 14px;font-size:13px;line-height:1.55;color:#4D4A3A">
          Tautan ini berlaku <b>${menit} menit</b> dan hanya dapat dipakai <b>satu kali</b>.<br>
          Diminta pada ${esc(waktu)} WITA.
        </td></tr></table>
      <p style="margin:0 0 8px;font-size:13px;line-height:1.6;color:#34415A">Jika tombol tidak berfungsi, salin alamat berikut ke peramban Anda:</p>
      <p style="margin:0 0 6px;font-size:12px;line-height:1.5;word-break:break-all"><a href="${esc(tautan)}" style="color:#1A5FA3">${esc(tautan)}</a></p>`;
  const catatanKaki = `<b>Tidak merasa meminta?</b> Abaikan email ini — kata sandi Anda tidak berubah dan tetap aman.
      Demi keamanan, jangan teruskan email ini kepada siapa pun. Bila perlu bantuan, hubungi Koordinator BK sekolah.`;
  const teks = `Yth. ${nama},

Kami menerima permintaan untuk mengatur ulang kata sandi akun SIMBK Anda (nama pengguna ${username}).
Buka tautan berikut untuk membuat kata sandi baru (berlaku ${menit} menit, sekali pakai):

${tautan}

Diminta pada ${waktu} WITA. Jika Anda tidak merasa meminta, abaikan email ini — kata sandi Anda tidak berubah.

SIMBK — ${sekolah}`;
  return { subjek: 'SIMBK — Atur ulang kata sandi Anda', html: bingkai({ sekolah, judul, isiHtml, catatanKaki }), teks };
}

export function emailSandiDiubah({ nama, sekolah, waktu }) {
  const judul = 'Kata sandi Anda telah diubah';
  const isiHtml = `
      <p style="margin:0 0 12px;font-size:14.5px;line-height:1.6">Yth. <b>${esc(nama)}</b>,</p>
      <p style="margin:0 0 16px;font-size:14.5px;line-height:1.6">Kata sandi akun SIMBK Anda berhasil diubah pada <b>${esc(waktu)} WITA</b>.
        Mulai sekarang, gunakan kata sandi baru tersebut untuk masuk.</p>`;
  const catatanKaki = '<b>Bukan Anda yang mengubah?</b> Segera hubungi Koordinator BK sekolah agar akun Anda diamankan.';
  const teks = `Yth. ${nama},\n\nKata sandi akun SIMBK Anda berhasil diubah pada ${waktu} WITA.\nBukan Anda? Segera hubungi Koordinator BK.\n\nSIMBK — ${sekolah}`;
  return { subjek: 'SIMBK — Kata sandi Anda telah diubah', html: bingkai({ sekolah, judul, isiHtml, catatanKaki }), teks };
}
