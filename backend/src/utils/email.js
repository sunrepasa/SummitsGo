import { env } from '../config/env.js'

// Pengirim email lewat API transaksional Brevo (https://developers.brevo.com/reference/sendtransacemail).
// Dipakai fetch bawaan Node, jadi tidak perlu library tambahan. API key hanya ada di env backend.

const BREVO_URL = 'https://api.brevo.com/v3/smtp/email'

export const emailConfigured = () => Boolean(env.email.brevoApiKey && env.email.from)

// Dibungkus objek supaya uji otomatis bisa menggantinya dengan tiruan (tidak pernah mengirim email sungguhan).
export const mailer = {
  async send({ to, toName, subject, html, text }) {
    const res = await fetch(BREVO_URL, {
      method: 'POST',
      headers: { 'api-key': env.email.brevoApiKey, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender: { email: env.email.from, name: env.email.fromName },
        to: [{ email: to, name: toName }],
        subject,
        htmlContent: html,
        textContent: text,
      }),
      signal: AbortSignal.timeout(10_000),
    })
    if (!res.ok) {
      // alasan dari Brevo, misalnya {"code":"invalid_parameter","message":"..."}; tidak berisi API key
      const detail = await res.text().catch(() => '')
      throw new Error(`Brevo menolak email (${res.status}) ${detail.slice(0, 300)}`.trim())
    }
  },
}

// teks dari pengguna (nama, nama gunung, jalur) tidak boleh jadi HTML di email
export const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch])

// Bungkus isi email dengan tampilan sederhana berwarna SummitsGo. `paragraphs` sudah berupa HTML aman.
export function emailLayout({ heading, paragraphs, button }) {
  const body = paragraphs.map((p) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.55;color:#2B2B2B">${p}</p>`).join('')
  const cta = button
    ? `<p style="margin:22px 0 6px"><a href="${escapeHtml(button.href)}" style="display:inline-block;background:#1F3A2E;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px 22px;border-radius:12px">${escapeHtml(button.label)}</a></p>`
    : ''
  return `<!doctype html><html lang="id"><body style="margin:0;background:#F4F1EA;font-family:Segoe UI,Arial,sans-serif">
<div style="max-width:520px;margin:0 auto;padding:28px 18px">
<p style="margin:0 0 16px;font-weight:700;font-size:18px;color:#1F3A2E">SummitsGo</p>
<div style="background:#ffffff;border-radius:18px;padding:26px 24px">
<h1 style="margin:0 0 16px;font-size:20px;color:#1F3A2E">${escapeHtml(heading)}</h1>${body}${cta}
</div>
<p style="margin:16px 4px 0;font-size:12px;line-height:1.5;color:#7A7A72">Kamu menerima email ini karena pengingat email aktif di akun SummitsGo-mu. Matikan kapan saja di Pengaturan &rsaquo; Notifikasi Email.</p>
</div></body></html>`
}
