import { z } from 'zod'
import { ownPhotoPath } from './photos.js'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// username yang dicadangkan, sama dengan yang dianggap terpakai di mock frontend
export const RESERVED_USERNAMES = new Set(['admin', 'summitsgo', 'admin_summitsgo'])

// aturan sama dengan validateUsername di frontend (utils/username.js)
export const usernameSchema = z
  .string('Username wajib diisi')
  .trim()
  .toLowerCase()
  .min(3, 'Username minimal 3 karakter')
  .max(20, 'Username maksimal 20 karakter')
  .regex(/^[a-z0-9._-]+$/, 'Username hanya boleh huruf, angka, titik, garis bawah, dan strip')
  .refine((value) => !value.startsWith('.') && !value.endsWith('.') && !value.includes('..'), {
    message: 'Titik tidak boleh di awal, di akhir, atau berturut-turut',
  })

const emailSchema = z
  .string('Email wajib diisi')
  .trim()
  .toLowerCase()
  .max(254, 'Email terlalu panjang')
  .regex(EMAIL_PATTERN, 'Format email tidak valid')

// bcrypt hanya membaca 72 byte pertama; batas ini mencegah sisa password diam-diam diabaikan
const newPasswordSchema = z
  .string('Kata sandi wajib diisi')
  .min(8, 'Kata sandi minimal 8 karakter')
  .refine((value) => Buffer.byteLength(value) <= 72, { message: 'Kata sandi terlalu panjang (maksimal 72 byte)' })

const nameSchema = z.string('Nama lengkap wajib diisi').trim().min(1, 'Nama lengkap wajib diisi').max(50, 'Nama maksimal 50 karakter')

// strictObject menolak field yang tidak dikenal, termasuk "role" yang tidak boleh datang dari klien
export const registerSchema = z.strictObject({
  name: nameSchema,
  username: usernameSchema,
  email: emailSchema,
  password: newPasswordSchema,
})

export const loginSchema = z.strictObject({
  identifier: z.string('Isi username atau email').trim().toLowerCase().min(1, 'Isi username atau email').max(254),
  password: z.string('Isi kata sandi').min(1, 'Isi kata sandi').max(200),
})

export const usernameQuerySchema = z.strictObject({ username: usernameSchema })

// ---- profil (PATCH /users/me) ----
// username media sosial: aturan sama dengan validateHandle di frontend (utils/profile.js); kosong = tidak diisi
const socialHandleSchema = (max) =>
  z
    .string('Username media sosial tidak valid')
    .trim()
    .toLowerCase()
    .refine(
      (v) => v === '' || (/^[a-z0-9._]{2,}$/.test(v) && v.length <= max && !v.startsWith('.') && !v.endsWith('.') && !v.includes('..')),
      { message: `Username media sosial tidak valid (2-${max} karakter: huruf, angka, titik, garis bawah)` },
    )

// tautan bebas: hanya http/https, tanpa user:password, dan host bertitik (sama dengan parseWebsite di frontend).
// Diperiksa ulang di server karena tautan ini nanti tampil di profil publik dan bisa diklik orang lain.
function isSafeWebsite(value) {
  if (value === '') return true
  let url
  try {
    url = new URL(value)
  } catch {
    return false
  }
  const okProtocol = url.protocol === 'http:' || url.protocol === 'https:'
  return okProtocol && !url.username && !url.password && url.hostname.includes('.') && !url.hostname.endsWith('.')
}

const displaySchema = z.strictObject({
  joinedSince: z.boolean('Pengaturan tampilan harus true/false').optional(),
  extraStats: z.boolean('Pengaturan tampilan harus true/false').optional(),
  tiktok: z.boolean('Pengaturan tampilan harus true/false').optional(),
  instagram: z.boolean('Pengaturan tampilan harus true/false').optional(),
  website: z.boolean('Pengaturan tampilan harus true/false').optional(),
  // null = otomatis; maksimal 5 lencana di profil (FR-011)
  shownBadges: z
    .array(z.string().regex(/^[a-z0-9_-]{1,40}$/, 'Id lencana tidak valid'), 'shownBadges harus berupa daftar')
    .max(5, 'Maksimal 5 lencana ditampilkan')
    .nullable()
    .optional(),
})

// semua field opsional: frontend mengirim seluruh profil (Edit Profil) atau hanya isProfilePublic (Privasi)
export const profileUpdateSchema = z
  .strictObject({
    name: nameSchema.optional(),
    username: usernameSchema.optional(),
    bio: z.string('Bio harus berupa teks').trim().max(160, 'Bio maksimal 160 karakter').optional(),
    socials: z
      .strictObject({
        tiktok: socialHandleSchema(24).optional(),
        instagram: socialHandleSchema(30).optional(),
        website: z.string('Link tidak valid').trim().max(200, 'Link maksimal 200 karakter').refine(isSafeWebsite, 'Link harus diawali http:// atau https:// dan valid').optional(),
      })
      .optional(),
    display: displaySchema.optional(),
    isProfilePublic: z.boolean('isProfilePublic harus true/false').optional(),
    emailReminders: z.boolean('emailReminders harus true/false').optional(),
  })
  .refine((body) => Object.keys(body).length > 0, { message: 'Tidak ada data yang diubah' })

export const passwordChangeSchema = z.strictObject({
  currentPassword: z.string('Isi kata sandi saat ini').min(1, 'Isi kata sandi saat ini').max(200),
  newPassword: newPasswordSchema,
})

// ---- gunung ----
const toArray = (value) => (value === undefined || value === '' ? [] : Array.isArray(value) ? value : [value])
const blankToUndefined = (value) => (value === '' ? undefined : value)

export const mountainListQuerySchema = z.object({
  sort: z.enum(['popular', 'newest', 'name', 'nearest'], 'Urutan tidak valid').default('popular'),
  limit: z.preprocess(blankToUndefined, z.coerce.number('limit harus angka').int().min(1).max(100).optional()),
  q: z.string().trim().max(100, 'Kata kunci terlalu panjang').optional(),
  location: z.string().trim().max(100).optional(),
  difficulty: z.preprocess(toArray, z.array(z.enum(['beginner', 'medium', 'hard'], 'Tingkat kesulitan tidak valid'))),
  status: z.preprocess(toArray, z.array(z.enum(['open', 'quota_full', 'closed'], 'Status tidak valid'))),
  minElevation: z.preprocess(blankToUndefined, z.coerce.number('minElevation harus angka').min(0).optional()),
  maxElevation: z.preprocess(blankToUndefined, z.coerce.number('maxElevation harus angka').min(0).optional()),
})

// ---- umum ----
export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'ID tidak valid')

// ---- ulasan ----
// id tag sama dengan REVIEW_TAGS di frontend (utils/reviewTags.js)
export const REVIEW_TAGS = ['crowded', 'slippery', 'scenic', 'dry-water', 'beginner-friendly']

// batas panjang teks sama dengan ReviewModal di frontend (10-500 karakter)
export const reviewCreateSchema = z.strictObject({
  rating: z.number('Pilih jumlah bintang').int('Rating harus bilangan bulat').min(1, 'Rating minimal 1').max(5, 'Rating maksimal 5'),
  text: z.string('Cerita wajib diisi').trim().min(10, 'Tulis minimal 10 karakter').max(500, 'Cerita maksimal 500 karakter'),
  tags: z
    .array(z.enum(REVIEW_TAGS, 'Tag tidak dikenal'), 'Tag harus berupa daftar')
    .max(REVIEW_TAGS.length, 'Terlalu banyak tag')
    .default([])
    .transform((tags) => [...new Set(tags)]),
  // frontend mengirim null bila ulasan tidak ditulis dari logbook
  route: z.string('Jalur tidak valid').trim().max(100, 'Nama jalur terlalu panjang').nullish().transform((v) => v || null),
  logbookId: objectIdSchema.nullish().transform((v) => v ?? null),
})

// ---- logbook ----
// Body POST /logbooks datang dari multipart/form-data, jadi semua nilainya berupa teks.
// Batas sama dengan AddLogbookModal di frontend: lama 1-30 hari, catatan maksimal 1000 karakter.
const noteSchema = z.string('Catatan harus berupa teks').trim().max(1000, 'Catatan maksimal 1000 karakter')

export const logbookCreateSchema = z.strictObject({
  mountainId: z.string('Pilih gunung').trim().toLowerCase().min(1, 'Pilih gunung').max(60),
  route: z.string('Pilih jalur').trim().min(1, 'Pilih jalur').max(100, 'Nama jalur terlalu panjang'),
  // diperiksa lebih lanjut di controller (tanggal sungguhan, tidak di masa depan)
  startDate: z.string('Tanggal wajib diisi').regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD'),
  days: z.preprocess(
    blankToUndefined,
    z.coerce.number('Lama pendakian harus angka').int('Isi 1 sampai 30 hari').min(1, 'Isi 1 sampai 30 hari').max(30, 'Isi 1 sampai 30 hari').optional(),
  ),
  note: noteSchema.optional().default(''),
})

// pendakian yang terekam di halaman peta (tombol Mulai/Selesai) dan sudah sampai puncak menurut GPS
export const logbookTripSchema = z.strictObject({
  mountainId: z.string('Pilih gunung').trim().toLowerCase().min(1, 'Pilih gunung').max(60),
  route: z.string('Pilih jalur').trim().min(1, 'Pilih jalur').max(100, 'Nama jalur terlalu panjang'),
  startDate: z.string('Tanggal wajib diisi').regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD'),
  endDate: z.string('Tanggal wajib diisi').regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD'),
})

export const logbookNoteSchema = z.strictObject({ note: noteSchema })

export const logbookVisibilitySchema = z.strictObject({
  isPublic: z.boolean('isPublic wajib diisi true/false'),
})

// ---- checklist ----
// Batas panjang sama dengan form di frontend: nama barang 60, kategori 30, nama template 40.
const dayOrEmpty = z.preprocess(
  blankToUndefined,
  z.string('Tanggal tidak valid').regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD').optional(),
)

export const checklistCreateSchema = z.strictObject({
  mountainId: z.string('Pilih gunung').trim().toLowerCase().min(1, 'Pilih gunung').max(60),
  route: z.string('Pilih jalur').trim().min(1, 'Pilih jalur').max(100, 'Nama jalur terlalu panjang'),
  plannedDate: dayOrEmpty,
  templateId: z.preprocess(blankToUndefined, objectIdSchema.optional()),
})

export const checklistItemSchema = z.strictObject({
  name: z.string('Nama barang wajib diisi').trim().min(1, 'Nama barang wajib diisi').max(60, 'Nama barang maksimal 60 karakter'),
  category: z.string('Kategori wajib diisi').trim().min(1, 'Kategori wajib diisi').max(30, 'Kategori maksimal 30 karakter'),
})

export const itemDoneSchema = z.strictObject({ done: z.boolean('done wajib diisi true/false') })

export const templateNameSchema = z.strictObject({
  name: z.string('Nama template wajib diisi').trim().min(1, 'Nama template wajib diisi').max(40, 'Nama template maksimal 40 karakter'),
})

export const inviteUsernameSchema = z.strictObject({
  // "@rani.n" juga diterima; tanda @ dibuang
  username: z
    .string('Username wajib diisi')
    .trim()
    .toLowerCase()
    .transform((v) => v.replace(/^@/, ''))
    .pipe(z.string().min(1, 'Username wajib diisi').max(20, 'Username tidak valid')),
})

export const userSearchQuerySchema = z.strictObject({
  q: z.preprocess((v) => (v === undefined ? '' : v), z.string('Kata kunci tidak valid').max(50, 'Kata kunci terlalu panjang')),
  checklistId: z.preprocess(blankToUndefined, objectIdSchema.optional()),
  limit: z.preprocess(blankToUndefined, z.coerce.number('limit harus angka').int().min(1).max(5, 'limit maksimal 5').optional()),
})

// DELETE /notifications?status=read — tanpa status berarti hapus semua
export const notificationDeleteQuerySchema = z.strictObject({
  status: z.enum(['read'], 'status hanya boleh "read"').optional(),
})

// ---- Admin (Fase 8) ----

// Semua daftar Admin memakai page + limit dan membalas { items, total } (Revisi SRS 3.3-H)
export const paginationFields = {
  page: z.preprocess(blankToUndefined, z.coerce.number('page harus angka').int('page harus bilangan bulat').min(1, 'page minimal 1').default(1)),
  limit: z.preprocess(
    blankToUndefined,
    z.coerce.number('limit harus angka').int('limit harus bilangan bulat').min(1, 'limit minimal 1').max(100, 'limit maksimal 100').default(20),
  ),
}

// alasan penolakan ulasan; label Bahasa Indonesia ada di REJECT_REASON_LABELS (utils/moderation.js)
export const REJECT_REASONS = ['spam', 'irrelevant', 'offensive', 'misleading', 'other']

const adminNoteSchema = z.string('Catatan harus berupa teks').trim().max(300, 'Catatan maksimal 300 karakter')

// GET /admin/reviews — status pending = antrean, decided = riwayat (approved + rejected)
export const adminReviewListQuerySchema = z.strictObject({
  ...paginationFields,
  status: z.enum(['pending', 'decided'], 'status hanya boleh "pending" atau "decided"').default('pending'),
  // khusus riwayat: saring keputusan tertentu (chip Disetujui/Ditolak di mockup)
  decision: z.enum(['approved', 'rejected'], 'decision hanya boleh "approved" atau "rejected"').optional(),
  q: z.string('Kata kunci tidak valid').trim().max(100, 'Kata kunci terlalu panjang').optional(),
  mountainId: z.string('mountainId tidak valid').trim().toLowerCase().max(60).optional(),
  days: z.preprocess(blankToUndefined, z.coerce.number('days harus angka').int().min(1, 'days minimal 1').max(365, 'days maksimal 365').optional()),
})

// PATCH /admin/reviews/:id — approved, rejected (wajib alasan), atau pending (urungkan)
export const reviewModerationSchema = z
  .strictObject({
    status: z.enum(['approved', 'rejected', 'pending'], 'status hanya boleh approved, rejected, atau pending'),
    reason: z.enum(REJECT_REASONS, 'Alasan penolakan tidak dikenal').optional(),
    note: adminNoteSchema.optional().default(''),
  })
  .superRefine((body, ctx) => {
    if (body.status === 'rejected' && !body.reason) {
      ctx.addIssue({ code: 'custom', message: 'Pilih alasan penolakan' })
    } else if (body.status === 'rejected' && body.reason === 'other' && !body.note) {
      ctx.addIssue({ code: 'custom', message: 'Tulis catatan untuk alasan "Lainnya"' })
    } else if (body.status !== 'rejected' && body.reason) {
      ctx.addIssue({ code: 'custom', message: 'Alasan hanya diisi saat menolak ulasan' })
    }
  })

// alasan peringatan dan penonaktifan akun (mockup Kelola User); label ada di ACCOUNT_REASON_LABELS
export const ACCOUNT_REASONS = ['spam', 'offensive', 'inappropriate', 'misleading', 'other']

// GET /admin/users — filter dan urutan mengikuti mockup Kelola User
export const adminUserListQuerySchema = z.strictObject({
  ...paginationFields,
  q: z.string('Kata kunci tidak valid').trim().max(100, 'Kata kunci terlalu panjang').optional(),
  filter: z.enum(['all', 'active', 'warned', 'disabled'], 'filter hanya boleh all, active, warned, atau disabled').default('all'),
  sort: z.enum(['new', 'warnings', 'name'], 'sort hanya boleh new, warnings, atau name').default('new'),
})

const accountActionFields = {
  reason: z.enum(ACCOUNT_REASONS, 'Pilih alasan'),
  note: adminNoteSchema.optional().default(''),
}

// alasan "Lainnya" tidak bermakna tanpa catatan, sama seperti penolakan ulasan
const requireNoteForOther = (body, ctx) => {
  if (body.reason === 'other' && !body.note) ctx.addIssue({ code: 'custom', message: 'Tulis catatan untuk alasan "Lainnya"' })
}

// POST /admin/users/:id/warnings
export const accountWarningSchema = z.strictObject(accountActionFields).superRefine(requireNoteForOther)

// DELETE /admin/users/:id/warnings?at=<createdAt> — peringatan dikenali dari waktu dibuatnya
export const warningRevokeQuerySchema = z.strictObject({
  at: z.iso.datetime({ message: 'Waktu peringatan tidak valid', offset: true }),
})

// POST /admin/users/:id/disable
export const accountDisableSchema = z
  .strictObject({ ...accountActionFields, hideReviews: z.boolean('hideReviews harus true/false').optional().default(false) })
  .superRefine(requireNoteForOther)

// GET /admin/public/entries dan /admin/public/profiles — flag = "Perlu dicek", hidden = tidak tampil
export const adminPublicListQuerySchema = z.strictObject({
  ...paginationFields,
  q: z.string('Kata kunci tidak valid').trim().max(100, 'Kata kunci terlalu panjang').optional(),
  filter: z.enum(['all', 'flag', 'hidden'], 'filter hanya boleh all, flag, atau hidden').default('all'),
})

// POST /admin/public/.../hide — alasan sama dengan Kelola User (mockup Entri Publik)
export const contentHideSchema = z.strictObject(accountActionFields).superRefine(requireNoteForOther)

// ---- H1. Gunung dan Jalur (Admin) ----
// Bentuk body sama dengan bentuk data gunung di halaman publik (GET /mountains/:id), supaya
// frontend Admin dan pengunjung memakai satu bentuk. Isian yang belum diverifikasi dikirim null/kosong.

export const MOUNTAIN_STATUSES = ['open', 'quota_full', 'closed']
const DIFFICULTIES = ['beginner', 'medium', 'hard']
// fasilitas pos sama dengan frontend (data/mountainDetails.js)
export const POST_FACILITIES = ['water', 'camp', 'blankspot', 'danger']

// teks opsional: kosong/null disimpan null supaya bagian itu disembunyikan di situs
const optionalText = (max, label) =>
  z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? null : v),
    z.string(`${label} harus berupa teks`).trim().max(max, `${label} maksimal ${max} karakter`).nullable().optional().default(null),
  )

// tautan resmi wajib https:// supaya pengunjung tidak diarahkan ke situs tanpa enkripsi
const httpsUrl = (label) =>
  z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? null : v),
    z
      .string(`${label} harus berupa teks`)
      .trim()
      .max(500, `${label} terlalu panjang`)
      .regex(/^https:\/\/\S+\.\S+$/, `${label} harus diawali https://`)
      .nullable()
      .optional()
      .default(null),
  )

// Foto sampul gunung: tautan https dari situs lain, atau foto yang diunggah Admin (POST /admin/mountains/cover).
// Foto unggahan disimpan sebagai path relatif supaya tidak terikat pada alamat server.
const coverUrl = z.preprocess(
  (v) => {
    if (typeof v !== 'string') return v
    const text = v.trim()
    if (!text) return null
    return ownPhotoPath(text) ?? text
  },
  z
    .string('Foto sampul harus berupa teks')
    .max(500, 'Foto sampul terlalu panjang')
    .refine(
      (s) => ownPhotoPath(s) !== null || /^https:\/\/\S+\.\S+$/.test(s),
      'Foto sampul harus diunggah atau berupa tautan gambar yang diawali https://',
    )
    .nullable()
    .optional()
    .default(null),
)

const linkSchema = z.strictObject({ label: optionalText(80, 'Label tautan'), url: httpsUrl('Tautan') }).nullable().optional().default(null)

const latitude = z.number('Latitude harus angka').min(-90, 'Latitude antara -90 dan 90').max(90, 'Latitude antara -90 dan 90')
const longitude = z.number('Longitude harus angka').min(-180, 'Longitude antara -180 dan 180').max(180, 'Longitude antara -180 dan 180')
// koordinat opsional tetapi harus berpasangan (mockup: "Isi latitude dan longitude bersamaan")
const coordFields = { lat: latitude.nullable().optional().default(null), lng: longitude.nullable().optional().default(null) }
const pairedCoords = (value, ctx) => {
  if ((value.lat == null) !== (value.lng == null)) ctx.addIssue({ code: 'custom', message: 'Isi latitude dan longitude bersamaan' })
}

// label level aktivitas gunung api mengikuti PVMBG (Level I-IV)
export const VOLCANO_LABELS = { 1: 'Normal', 2: 'Waspada', 3: 'Siaga', 4: 'Awas' }

export const mountainBodySchema = z.strictObject({
  name: z.string('Nama gunung wajib diisi').trim().min(1, 'Nama gunung wajib diisi').max(60, 'Nama gunung maksimal 60 karakter'),
  location: z.string('Lokasi/kabupaten wajib diisi').trim().min(1, 'Lokasi/kabupaten wajib diisi').max(60, 'Lokasi maksimal 60 karakter'),
  province: z.string('Provinsi wajib diisi').trim().min(1, 'Provinsi wajib diisi').max(60, 'Provinsi maksimal 60 karakter'),
  elevation: z.number('Isi ketinggian dengan angka').int('Ketinggian harus bilangan bulat').min(1, 'Isi ketinggian dengan angka').max(9000, 'Ketinggian tidak masuk akal'),
  difficulty: z.enum(DIFFICULTIES, 'Pilih tingkat kesulitan'),
  status: z.enum(MOUNTAIN_STATUSES, 'Status hanya boleh open, quota_full, atau closed').optional().default('open'),
  description: z.string('Deskripsi harus berupa teks').trim().max(2000, 'Deskripsi maksimal 2000 karakter').optional().default(''),
  estimate: optionalText(60, 'Estimasi'),
  cover: coverUrl,
  volcano: z
    .strictObject({
      level: z.number('Pilih level aktivitas').int().min(1, 'Level antara 1 dan 4').max(4, 'Level antara 1 dan 4'),
      verifiedAt: optionalText(40, 'Waktu verifikasi'),
      source: linkSchema,
    })
    .nullable()
    .optional()
    .default(null),
  hikingInfo: z
    .strictObject({
      registration: optionalText(500, 'Cara daftar'),
      officialLink: linkSchema,
      guide: optionalText(200, 'Pemandu'),
      rules: optionalText(1000, 'Aturan'),
      bestTime: optionalText(200, 'Waktu terbaik'),
    })
    .nullable()
    .optional()
    .default(null),
  weather: z
    .strictObject({
      adm4: z.string('Pilih desa lokasi cuaca').regex(/^\d{2}\.\d{2}\.\d{2}\.\d{4}$/, 'Kode desa BMKG tidak valid (contoh 52.03.10.2001)'),
      place: optionalText(160, 'Nama lokasi cuaca'),
    })
    .nullable()
    .optional()
    .default(null),
  emergency: z
    .array(
      z.strictObject({
        type: z.enum(['sar', 'clinic'], 'Jenis kontak hanya sar atau clinic'),
        name: optionalText(80, 'Nama kontak'),
        phone: optionalText(30, 'Nomor kontak'),
      }),
      'emergency harus berupa daftar',
    )
    .max(2, 'Maksimal 2 kontak darurat')
    .optional()
    .default([]),
})

export const mountainStatusSchema = z.strictObject({ status: z.enum(MOUNTAIN_STATUSES, 'Status hanya boleh open, quota_full, atau closed') })

const MAX_PATH_POINTS = 20000

export const routeBodySchema = z.strictObject({
  name: z.string('Nama jalur wajib diisi').trim().min(1, 'Nama jalur wajib diisi').max(60, 'Nama jalur maksimal 60 karakter'),
  difficulty: z.enum(DIFFICULTIES, 'Pilih tingkat kesulitan'),
  duration: optionalText(60, 'Estimasi'),
  description: z.string('Deskripsi harus berupa teks').trim().max(1000, 'Deskripsi maksimal 1000 karakter').optional().default(''),
  basecamp: z
    .strictObject({
      name: optionalText(80, 'Nama basecamp'),
      price: z.number('Harga harus angka').int('Harga harus bilangan bulat').min(0, 'Harga tidak boleh negatif').nullable().optional().default(null),
      address: optionalText(300, 'Akses/alamat'),
      mapsUrl: httpsUrl('Tautan peta'),
      whatsapp: optionalText(20, 'Nomor WhatsApp'),
      phone: optionalText(20, 'Nomor telepon'),
      ...coordFields,
    })
    .superRefine(pairedCoords)
    .nullable()
    .optional()
    .default(null),
  summit: z
    .strictObject({
      name: z.string('Nama puncak wajib diisi').trim().min(1, 'Nama puncak wajib diisi').max(60, 'Nama puncak maksimal 60 karakter'),
      ...coordFields,
    })
    .superRefine(pairedCoords)
    .optional()
    .default({ name: 'Puncak', lat: null, lng: null }),
  posts: z
    .array(
      z
        .strictObject({
          name: z.string('Nama pos wajib diisi').trim().min(1, 'Nama pos wajib diisi').max(60, 'Nama pos maksimal 60 karakter'),
          distance: optionalText(20, 'Jarak'),
          duration: optionalText(30, 'Waktu tempuh'),
          facilities: z.array(z.enum(POST_FACILITIES, 'Fasilitas tidak dikenal')).max(4).optional().default([]),
          dangerNote: optionalText(120, 'Keterangan bahaya'),
          ...coordFields,
        })
        .superRefine(pairedCoords),
      'posts harus berupa daftar',
    )
    .max(30, 'Maksimal 30 pos per jalur')
    .optional()
    .default([]),
  // garis jalur dari pratinjau GPX. Tidak dikirim = garis lama dipertahankan; null atau [] = hapus peta
  path: z
    .array(z.tuple([latitude, longitude], 'Titik jalur harus [lat, lng]'), 'path harus berupa daftar titik')
    .max(MAX_PATH_POINTS, `Maksimal ${MAX_PATH_POINTS} titik jalur`)
    .nullable()
    .optional(),
})

// GET /admin/mountains
export const adminMountainListQuerySchema = z.strictObject({
  ...paginationFields,
  q: z.string('Kata kunci tidak valid').trim().max(100, 'Kata kunci terlalu panjang').optional(),
  status: z.enum(MOUNTAIN_STATUSES, 'Status hanya boleh open, quota_full, atau closed').optional(),
  archived: z.enum(['true', 'false'], 'archived hanya boleh true atau false').default('false'),
})

// ---- admin: template checklist bawaan (H5) ----
// Batas panjang sama dengan checklist: nama template 40, nama barang 60, kategori 30.
export const adminTemplateBodySchema = z.strictObject({
  name: templateNameSchema.shape.name,
  items: z
    .array(checklistItemSchema, 'Barang template wajib diisi')
    .min(1, 'Template minimal berisi 1 barang')
    .max(100, 'Template maksimal 100 barang'),
})

export const templateVisibilitySchema = z.strictObject({
  isVisible: z.boolean('isVisible wajib diisi true/false'),
})

// ---- admin: promosi beranda (H6) ----
// Body bisa datang sebagai multipart (ada gambar) sehingga semua nilainya teks:
// "0" dibaca sebagai angka dan "true"/"false" sebagai boolean.
export const PROMOTION_MODES = ['text', 'image']
export const PROMOTION_TYPES = ['info', 'trail', 'sponsor']
export const PROMOTION_FOCUS = ['left', 'center', 'right']

const boolish = (message) =>
  z.preprocess((v) => (v === 'true' ? true : v === 'false' ? false : v), z.boolean(message))
const promoText = (max, message) => z.preprocess(blankToUndefined, z.string().trim().max(max, message).optional())
const SPONSOR_URL = /^https:\/\/[^\s/]+\.[^\s]+$/
const INTERNAL_ROUTE = /^\/(?!\/)\S*$/

export const promotionBodySchema = z
  .strictObject({
    mode: z.enum(PROMOTION_MODES, 'Mode slide hanya boleh text atau image'),
    type: z.preprocess(blankToUndefined, z.enum(PROMOTION_TYPES, 'Jenis slide hanya boleh info, trail, atau sponsor').default('info')),
    eyebrow: promoText(40, 'Teks kecil maksimal 40 karakter'),
    title: promoText(70, 'Judul maksimal 70 karakter'),
    cta: promoText(20, 'Teks tombol maksimal 20 karakter'),
    bg: z.preprocess(
      (v) => (v === '' || v === undefined ? undefined : Number(v)),
      z.number('Warna latar tidak valid').int('Warna latar tidak valid').min(0, 'Warna latar hanya 0-4').max(4, 'Warna latar hanya 0-4').optional(),
    ),
    focus: z.preprocess(blankToUndefined, z.enum(PROMOTION_FOCUS, 'Fokus gambar hanya boleh left, center, atau right').default('center')),
    alt: promoText(100, 'Teks alternatif maksimal 100 karakter'),
    to: z.string('Tautan slide wajib diisi').trim().min(1, 'Tautan slide wajib diisi').max(300, 'Tautan terlalu panjang'),
    published: z.preprocess(blankToUndefined, boolish('published hanya boleh true atau false').default(false)),
    startAt: dayOrEmpty,
    endAt: dayOrEmpty,
    // mode text: hapus gambar latar yang sudah ada (saat ubah slide)
    removeImage: z.preprocess(blankToUndefined, boolish('removeImage hanya boleh true atau false').default(false)),
  })
  .superRefine((body, ctx) => {
    const fail = (message, path) => ctx.addIssue({ code: 'custom', message, path: [path] })
    if (body.mode === 'text') {
      if (!body.title) fail('Judul slide wajib diisi', 'title')
      else if (!body.cta) fail('Teks tombol wajib diisi', 'cta')
      else if (body.bg === undefined) fail('Pilih warna latar (0-4)', 'bg')
    } else if (!body.alt) {
      fail('Teks alternatif gambar wajib diisi', 'alt')
    }
    if (body.type === 'sponsor') {
      if (!SPONSOR_URL.test(body.to)) fail('Tautan slide sponsor harus diawali https://', 'to')
    } else if (!INTERNAL_ROUTE.test(body.to)) {
      fail('Tautan harus rute di dalam aplikasi, misalnya /search', 'to')
    }
    if (body.startAt && body.endAt && body.endAt < body.startAt) fail('Tanggal selesai tidak boleh sebelum tanggal mulai', 'endAt')
  })

export const promotionPublishSchema = z.strictObject({
  published: z.boolean('published wajib diisi true/false'),
})

export const promotionOrderSchema = z.strictObject({
  ids: z.array(objectIdSchema, 'ids wajib berupa daftar id slide').min(1, 'ids wajib berisi id slide'),
})

// ---- admin: pengumuman (H7) ----
export const ANNOUNCEMENT_TARGETS = ['all', 'mountain']

const announcementTarget = {
  target: z.enum(ANNOUNCEMENT_TARGETS, 'Target hanya boleh all atau mountain'),
  // slug gunung, sama seperti mountainId di endpoint lain
  mountainId: z.preprocess(blankToUndefined, z.string('Pilih gunung').trim().toLowerCase().max(60).optional()),
}
const requireMountainForTarget = (body, ctx) => {
  if (body.target === 'mountain' && !body.mountainId) ctx.addIssue({ code: 'custom', message: 'Pilih gunung untuk target pengumuman', path: ['mountainId'] })
}

export const announcementBodySchema = z
  .strictObject({
    message: z.string('Isi pengumuman wajib diisi').trim().min(1, 'Isi pengumuman wajib diisi').max(200, 'Isi pengumuman maksimal 200 karakter'),
    to: z.preprocess(
      (v) => (v === '' ? null : v),
      z.string('Tautan tidak valid').trim().max(300, 'Tautan terlalu panjang').regex(/^\/(?!\/)\S*$/, 'Tautan harus rute di dalam aplikasi, misalnya /search').nullable().default(null),
    ),
    ...announcementTarget,
  })
  .superRefine(requireMountainForTarget)

export const announcementRecipientsQuerySchema = z.strictObject(announcementTarget).superRefine(requireMountainForTarget)

export const adminAnnouncementListQuerySchema = z.strictObject({ ...paginationFields })

// ---- admin: dashboard dan laporan (H8) ----
const statsDays = z.preprocess(
  blankToUndefined,
  z.enum(['7', '30', '90'], 'Periode hanya boleh 7, 30, atau 90 hari').default('7').transform(Number),
)

export const adminStatsQuerySchema = z.strictObject({ days: statsDays })

export const adminReportQuerySchema = z.strictObject({
  days: z.preprocess(blankToUndefined, z.enum(['7', '30', '90'], 'Periode hanya boleh 7, 30, atau 90 hari').default('30').transform(Number)),
  format: z.preprocess(blankToUndefined, z.enum(['json', 'csv'], 'Format hanya boleh json atau csv').default('json')),
})

// ---- langganan (Fase 9) ----
// Bukan strictObject: field lain dari klien (misalnya amount) diabaikan, harga selalu dari server.
export const checkoutSchema = z.object({
  plan: z.enum(['pro_30', 'pro_365'], 'Paket hanya boleh pro_30 atau pro_365'),
  // tanpa method = halaman Snap Midtrans; dengan method = QRIS/VA di halaman bayar SummitsGo
  method: z
    .enum(['qris', 'bca_va', 'bni_va', 'bri_va', 'permata_va', 'mandiri_bill'], 'Metode bayar tidak dikenal')
    .optional(),
})

// ---- admin: pembayaran (H9) ----
// GET /admin/payments — periode 7/30/90 hari sama dengan dashboard, bawaan 30 hari
export const adminPaymentListQuerySchema = z.strictObject({
  ...paginationFields,
  status: z.preprocess(
    blankToUndefined,
    z
      .enum(['all', 'pending', 'paid', 'failed', 'expired', 'revoked'], 'status hanya boleh all, pending, paid, failed, expired, atau revoked')
      .default('all'),
  ),
  q: z.string('Kata kunci tidak valid').trim().max(100, 'Kata kunci terlalu panjang').optional(),
  days: z.preprocess(blankToUndefined, z.enum(['7', '30', '90'], 'Periode hanya boleh 7, 30, atau 90 hari').default('30').transform(Number)),
})

// POST /admin/users/:id/pro — beri: { plan, reason }; cabut: { revoke: true, reason }. reason selalu wajib.
const proReason = z.string('Alasan wajib diisi').trim().min(1, 'Alasan wajib diisi').max(300, 'Alasan maksimal 300 karakter')
export const adminProSchema = z
  .strictObject({
    plan: z.enum(['pro_30', 'pro_365'], 'Paket hanya boleh pro_30 atau pro_365').optional(),
    revoke: z.literal(true, 'revoke hanya boleh true').optional(),
    reason: proReason,
  })
  .superRefine((body, ctx) => {
    if (body.plan && body.revoke) ctx.addIssue({ code: 'custom', message: 'Pilih salah satu: beri Pro (plan) atau cabut Pro (revoke)' })
    else if (!body.plan && !body.revoke) ctx.addIssue({ code: 'custom', message: 'Pilih paket (plan) atau kirim revoke: true' })
  })

// GET /admin/regions?parent= — kosong = provinsi; 31 / 31.71 / 31.71.03 = tingkat di bawahnya
export const regionQuerySchema = z.strictObject({
  parent: z
    .string()
    .regex(/^\d{2}(\.\d{2}(\.\d{2})?)?$/, 'Kode wilayah tidak valid')
    .optional()
    .default(''),
})

// GET /admin/weather/preview?adm4=
export const weatherPreviewQuerySchema = z.strictObject({
  adm4: z.string('Isi kode desa').regex(/^\d{2}\.\d{2}\.\d{2}\.\d{4}$/, 'Kode desa BMKG tidak valid (contoh 52.03.10.2001)'),
})
