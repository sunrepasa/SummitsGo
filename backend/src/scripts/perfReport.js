// Laporan performa API: mengukur waktu respons endpoint utama dan menulisnya ke perf/laporan-performa.md.
//   npm run perf                                  → mengukur API online (https://summitsgo-api.vercel.app/api/v1)
//   npm run perf -- --base http://localhost:3000/api/v1 --runs 30
//   PERF_TOKEN=<token JWT> npm run perf           → ikut mengukur endpoint yang butuh login
// Hanya memakai GET, jadi aman dijalankan ke database online: tidak ada data yang ditulis.
// Dua request pemanasan per endpoint tidak dihitung, supaya cold start serverless tidak ikut terukur.
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const args = process.argv.slice(2)
const arg = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback)
const BASE = arg('--base', 'https://summitsgo-api.vercel.app/api/v1').replace(/\/$/, '')
const RUNS = Number(arg('--runs', 20))
const TARGET_MS = 500
const token = process.env.PERF_TOKEN

async function timeRequest(url, headers) {
  const start = performance.now()
  const res = await fetch(url, { headers })
  await res.arrayBuffer()
  return { ms: performance.now() - start, status: res.status }
}

const percentile = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)]

async function measure({ name, path: urlPath, auth }) {
  const headers = auth ? { Authorization: `Bearer ${token}` } : {}
  const url = BASE + urlPath
  for (let i = 0; i < 2; i++) await timeRequest(url, headers)
  const samples = []
  const statuses = new Set()
  for (let i = 0; i < RUNS; i++) {
    const { ms, status } = await timeRequest(url, headers)
    samples.push(ms)
    statuses.add(status)
  }
  const sorted = [...samples].sort((a, b) => a - b)
  return {
    name,
    method: 'GET',
    path: urlPath,
    status: [...statuses].join(', '),
    min: sorted[0],
    avg: samples.reduce((a, b) => a + b, 0) / samples.length,
    p95: percentile(sorted, 95),
    max: sorted[sorted.length - 1],
  }
}

async function main() {
  const first = await fetch(`${BASE}/mountains?limit=1`).then((r) => r.json())
  const mountainId = first[0]?.id
  if (!mountainId) throw new Error('Tidak ada data gunung untuk diukur')
  const plan = [
    { name: 'Cek kesehatan server + ping database', path: '/health' },
    { name: 'Daftar gunung', path: '/mountains' },
    { name: 'Cari gunung (search)', path: '/mountains?q=batur' },
    { name: 'Filter gunung (kesulitan + ketinggian)', path: '/mountains?difficulty=medium&minElevation=2000' },
    { name: 'Gunung rekomendasi', path: '/mountains/recommended' },
    { name: 'Daftar provinsi', path: '/mountains/provinces' },
    { name: 'Detail gunung', path: `/mountains/${mountainId}` },
    { name: 'Jalur sebuah gunung', path: `/mountains/${mountainId}/routes` },
    { name: 'Ulasan sebuah gunung', path: `/mountains/${mountainId}/reviews` },
    { name: 'Slide promosi beranda', path: '/promotions' },
    { name: 'Daftar paket Pro', path: '/billing/plans' },
  ]
  if (token) {
    plan.push(
      { name: 'Profil saya (login)', path: '/users/me', auth: true },
      { name: 'Checklist saya (login)', path: '/checklists', auth: true },
      { name: 'Logbook saya (login)', path: '/logbooks', auth: true },
      { name: 'Notifikasi (login)', path: '/notifications', auth: true },
    )
  }

  console.log(`Mengukur ${plan.length} endpoint di ${BASE}, ${RUNS} request per endpoint...`)
  const rows = []
  for (const item of plan) {
    const row = await measure(item)
    rows.push(row)
    console.log(`  ${row.p95 < TARGET_MS ? 'LULUS' : 'GAGAL'}  p95 ${row.p95.toFixed(0).padStart(4)} ms  ${row.path}`)
  }

  const ms = (n) => n.toFixed(0)
  const passed = rows.filter((r) => r.p95 < TARGET_MS).length
  const now = new Date()
  const report = [
    '# Laporan Pengujian Performa API SummitsGo',
    '',
    `- Waktu pengujian: ${now.toLocaleString('id-ID', { timeZone: 'Asia/Makassar' })} WITA`,
    `- Alamat API: \`${BASE}\``,
    `- Metode: ${RUNS} request berurutan per endpoint setelah 2 request pemanasan (tidak dihitung), diukur dari laptop penguji lewat internet, jadi angka sudah termasuk waktu perjalanan jaringan.`,
    `- Target: waktu respons di bawah ${TARGET_MS} ms. Penilaian memakai p95, artinya 95% request selesai di bawah angka itu.`,
    `- Alat: skrip \`backend/src/scripts/perfReport.js\` (\`npm run perf\`).`,
    '',
    `**Hasil: ${passed} dari ${rows.length} endpoint memenuhi target.**`,
    '',
    '| Endpoint | Path | Status | Min (ms) | Rata-rata (ms) | p95 (ms) | Maks (ms) | < 500 ms |',
    '|---|---|---|---|---|---|---|---|',
    ...rows.map(
      (r) => `| ${r.name} | \`${r.method} ${r.path}\` | ${r.status} | ${ms(r.min)} | ${ms(r.avg)} | ${ms(r.p95)} | ${ms(r.max)} | ${r.p95 < TARGET_MS ? 'Ya' : 'Tidak'} |`,
    ),
    '',
    '## Catatan',
    '',
    '- Backend berjalan di Vercel serverless. Request pertama setelah server lama tidak dipakai bisa lebih lambat (cold start), karena itu ada request pemanasan.',
    '- Pencarian dan filter gunung memakai index MongoDB (`Mountain.js`: index teks pada nama, provinsi, dan lokasi; index `archivedAt`).',
    '- Pengujian fungsional (benar atau salahnya hasil) ada di uji otomatis Jest: `npm test`.',
    '',
  ].join('\n')

  const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../perf')
  await mkdir(dir, { recursive: true })
  await writeFile(path.join(dir, 'laporan-performa.md'), report)
  console.log(`\n${passed}/${rows.length} lulus. Laporan: backend/perf/laporan-performa.md`)
}

main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
