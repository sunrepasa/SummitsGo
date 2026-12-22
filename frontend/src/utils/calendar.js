// Pengingat lewat kalender HP: file .ics (standar iCalendar, dibuka aplikasi Kalender di Android, iPhone,
// Outlook) dan tautan Google Calendar. Alarm disimpan di kalender pengguna sendiri, jadi tetap berbunyi
// walau SummitsGo tidak dibuka dan HP sedang tanpa sinyal di gunung.

const compact = (iso) => iso.replaceAll('-', '')

// 'YYYY-MM-DD' + n hari, dihitung di UTC supaya tidak bergeser karena zona waktu
function addDaysIso(iso, days) {
  const date = new Date(`${iso}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

// teks di .ics: koma, titik koma, backslash, dan baris baru harus di-escape (RFC 5545 3.3.11)
const escapeText = (text) => String(text).replace(/[\\;,]/g, (ch) => `\\${ch}`).replace(/\r?\n/g, '\\n')

// baris .ics maksimal 75 oktet; sisanya dilanjutkan di baris baru yang diawali spasi
function fold(line) {
  const bytes = new TextEncoder().encode(line)
  if (bytes.length <= 75) return line
  const parts = []
  let current = ''
  for (const ch of line) {
    if (new TextEncoder().encode(current + ch).length > (parts.length ? 74 : 75)) {
      parts.push(current)
      current = ''
    }
    current += ch
  }
  parts.push(current)
  return parts.join('\r\n ')
}

const stamp = () => new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')

// Acara sehari penuh pada tanggal pendakian dengan dua alarm: H-3 dan H-1 pukul 09.00 waktu HP.
export function buildIcs({ uid, title, date, description, url }) {
  const alarm = (trigger, text) => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapeText(text)}`, `TRIGGER:${trigger}`, 'END:VALARM']
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SummitsGo//Checklist//ID',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}@summitsgo`,
    `DTSTAMP:${stamp()}`,
    `DTSTART;VALUE=DATE:${compact(date)}`,
    `DTEND;VALUE=DATE:${compact(addDaysIso(date, 1))}`,
    `SUMMARY:${escapeText(title)}`,
    `DESCRIPTION:${escapeText(description)}`,
    `URL:${url}`,
    // acara sehari penuh mulai pukul 00.00, jadi -P2DT15H = pukul 09.00 tiga hari sebelumnya
    ...alarm('-P2DT15H', `${title} tinggal 3 hari lagi. Cek checklist barangmu.`),
    ...alarm('-PT15H', `${title} besok. Pastikan semua barang sudah siap.`),
    'END:VEVENT',
    'END:VCALENDAR',
  ]
  return `${lines.map(fold).join('\r\n')}\r\n`
}

export function downloadIcs(filename, content) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/calendar;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function googleCalendarUrl({ title, date, description }) {
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${compact(date)}/${compact(addDaysIso(date, 1))}`,
    details: description,
  })
  return `https://calendar.google.com/calendar/render?${params}`
}

// isi acara kalender untuk sebuah checklist yang punya tanggal rencana
export function checklistEvent(checklist, origin = window.location.origin) {
  const url = `${origin}/checklist/${checklist.id}`
  return {
    uid: `checklist-${checklist.id}`,
    title: `Mendaki ${checklist.mountain.name} via ${checklist.route}`,
    date: checklist.plannedDate,
    description: `Rencana pendakian bersama rombongan. Cek checklist barang di SummitsGo: ${url}`,
    url,
  }
}
