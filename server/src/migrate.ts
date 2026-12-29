import { pool } from './db'

// columns and tables added after db/schema.sql; safe to run on every start
export async function migrate() {
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS handle TEXT UNIQUE,
    ADD COLUMN IF NOT EXISTS headline TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS bio TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS topics TEXT[] NOT NULL DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS verify_token_hash TEXT,
    ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT true`)
  // accounts that already existed stay verified; new ones must verify
  await pool.query('ALTER TABLE users ALTER COLUMN email_verified SET DEFAULT false')
  await pool.query(`CREATE TABLE IF NOT EXISTS feedback (
    id SERIAL PRIMARY KEY, message TEXT NOT NULL, email TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now())`)
  await pool.query(`CREATE TABLE IF NOT EXISTS admin_logs (
    id SERIAL PRIMARY KEY, admin_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action TEXT NOT NULL, target TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now())`)
  // text read from PDFs, and the embedded pieces of every item (replaces item_embeddings)
  await pool.query('ALTER TABLE items ADD COLUMN IF NOT EXISTS file_text TEXT')
  await pool.query(`CREATE TABLE IF NOT EXISTS item_chunks (
    item_id UUID NOT NULL REFERENCES items(id) ON DELETE CASCADE,
    n INTEGER NOT NULL, hash TEXT NOT NULL, chunk TEXT NOT NULL,
    embedding vector(768) NOT NULL, PRIMARY KEY (item_id, n))`)
}
