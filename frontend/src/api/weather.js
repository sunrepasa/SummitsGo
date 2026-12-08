import client from './client'

// [{ label, icon: 'sun' | 'partly' | 'cloud' | 'rain', temp }]. Backend masih mengirim data contoh.
export async function getMountainWeather(mountainId) {
  const { data } = await client.get(`/mountains/${mountainId}/weather`)
  return data
}
