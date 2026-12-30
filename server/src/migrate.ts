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
  await pool.query('DROP TABLE IF EXISTS item_embeddings')
  // items can live outside any folder
  await pool.query('ALTER TABLE items ALTER COLUMN folder_id DROP NOT NULL')
  // bytes per file, for storage quotas (files uploaded before this count as 0)
  await pool.query('ALTER TABLE items ADD COLUMN IF NOT EXISTS file_size INTEGER NOT NULL DEFAULT 0')
  // trigram indexes, so partial-word search (ILIKE) does not scan every row
  await pool.query('CREATE EXTENSION IF NOT EXISTS pg_trgm')
  for (const column of ['title', 'description', 'content']) {
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_items_${column}_trgm ON items
      USING GIN (${column} gin_trgm_ops) WHERE visibility = 'public'`)
  }
  await pool.query('CREATE INDEX IF NOT EXISTS idx_tags_name_trgm ON tags USING GIN (name gin_trgm_ops)')
  await pool.query('CREATE INDEX IF NOT EXISTS idx_folders_name_trgm ON folders USING GIN (name gin_trgm_ops)')
  await pool.query('CREATE INDEX IF NOT EXISTS idx_item_tags_tag ON item_tags(tag_id)')
  // remembers that a user has uploaded something, even if they delete it later
  await pool.query('ALTER TABLE users ADD COLUMN IF NOT EXISTS has_uploaded BOOLEAN NOT NULL DEFAULT false')
  await pool.query(`CREATE OR REPLACE FUNCTION mark_has_uploaded() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      UPDATE users SET has_uploaded = true WHERE id = NEW.owner_id AND NOT has_uploaded;
      RETURN NEW;
    END $$`)
  await pool.query(`CREATE OR REPLACE TRIGGER items_mark_has_uploaded AFTER INSERT ON items
    FOR EACH ROW EXECUTE FUNCTION mark_has_uploaded()`)
  await pool.query('UPDATE users SET has_uploaded = true WHERE NOT has_uploaded AND id IN (SELECT owner_id FROM items)')
}
