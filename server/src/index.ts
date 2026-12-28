import { app } from './app'
import { pool } from './db'

const PORT = process.env.PORT || 4000

// naye profile columns start par khud ban jaate hain
pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS handle TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS headline TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS bio TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS topics TEXT[] NOT NULL DEFAULT '{}'`)
  .catch((err) => console.error('Profile columns failed', err))

pool.query(`CREATE TABLE IF NOT EXISTS feedback (
  id SERIAL PRIMARY KEY, message TEXT NOT NULL, email TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now())`)
  .catch((err) => console.error('Feedback table failed', err))

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`)
})
