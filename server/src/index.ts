import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import { pool } from './db'

dotenv.config()

const app = express()
app.use(cors())
app.use(express.json())

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', app: 'StudyVault API' })
})

app.get('/health/db', async (_req, res) => {
  try {
    const result = await pool.query('SELECT now() AS time')
    res.json({ status: 'ok', dbTime: result.rows[0].time })
  } catch (err) {
    console.error(err)
    res.status(500).json({ status: 'error', message: 'Database connection failed' })
  }
})

const PORT = process.env.PORT || 4000
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`)
})
