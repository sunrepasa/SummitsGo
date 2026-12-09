// Daftar Admin: hitung total dan ambil satu halaman sekaligus. Controller lalu membalas { items, total }.
// buildQuery dipakai untuk memasang sort/populate/select pada query sebelum dipotong per halaman.
export async function paginate(model, filter, { page, limit }, buildQuery = (q) => q) {
  const [total, docs] = await Promise.all([
    model.countDocuments(filter),
    buildQuery(model.find(filter))
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ])
  return { docs, total }
}

// teks bebas dari pengguna dipakai di regex: karakter khusus diloloskan supaya "a.b" tidak cocok dengan "axb"
export const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// awal periode "N hari terakhir"
export const daysAgo = (days) => new Date(Date.now() - days * 24 * 60 * 60 * 1000)
