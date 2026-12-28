import { Pool } from 'pg'
import dotenv from 'dotenv'

dotenv.config()

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
})

// a dropped idle connection must not crash the server
pool.on('error', (err) => console.error('Database connection lost', err.message))
