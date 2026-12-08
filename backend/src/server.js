import app from './app.js'
import { env } from './config/env.js'
import { connectDB } from './config/db.js'

async function start() {
  try {
    await connectDB()
  } catch (err) {
    console.error('Gagal terhubung ke MongoDB:', err.message)
    process.exit(1)
  }

  // Express 5 mengirim error listen (misalnya port sudah dipakai) ke callback ini, bukan melemparnya
  app.listen(env.port, (err) => {
    if (err) {
      const hint = err.code === 'EADDRINUSE' ? ` Port ${env.port} sudah dipakai, mungkin server lain masih berjalan.` : ''
      console.error(`Gagal menyalakan server: ${err.message}.${hint}`)
      process.exit(1)
    }
    console.log(`Server berjalan di http://localhost:${env.port}/api/v1`)
  })
}

start()
