// Batas sama dengan validasi template di backend (utils/schemas.js)
export const NAME_MAX = 40
export const ITEM_NAME_MAX = 60
export const CATEGORY_MAX = 30
export const ITEMS_MAX = 100

// kategori dasar yang selalu ditawarkan di lembar barang (mockup)
export const BASE_CATEGORIES = ['Perlengkapan Tidur', 'Memasak & Logistik', 'P3K & Darurat', 'Pakaian', 'Elektronik']

// barang dikelompokkan per kategori sesuai urutan kemunculan pertama: [{ category, rows: [{ item, index }] }]
export function groupByCategory(items) {
  const groups = []
  items.forEach((item, index) => {
    let group = groups.find((g) => g.category === item.category)
    if (!group) {
      group = { category: item.category, rows: [] }
      groups.push(group)
    }
    group.rows.push({ item, index })
  })
  return groups
}

export const countLabel = (itemCount, categoryCount) => `${itemCount} barang · ${categoryCount} kategori`
