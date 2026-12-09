import client from './client'

// Prakiraan BMKG untuk desa basecamp: { available, source, place, location, updatedAt, days: [{ date, min, max,
// icon, desc, rainMm, hours: [...] }], alerts }. available false = Admin belum mengatur lokasi cuaca.
export async function getMountainWeather(mountainId) {
  const { data } = await client.get(`/mountains/${mountainId}/weather`)
  return data
}
