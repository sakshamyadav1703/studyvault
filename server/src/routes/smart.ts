import { Router } from 'express'
import { z } from 'zod'
import { pool } from '../db'
import { requireAuth } from '../middleware/auth'
import { smartLimiter } from '../middleware/limits'
import { embed } from '../lib/embed'

const router = Router()
router.use(requireAuth, smartLimiter)

// Include each item's full folder path, e.g. "sem 5 / dbms / unit 1"
const DOCS = `WITH RECURSIVE paths AS (
    SELECT id, name::text AS path FROM folders WHERE owner_id = $1 AND parent_id IS NULL
    UNION ALL
    SELECT f.id, p.path || ' / ' || f.name FROM folders f JOIN paths p ON f.parent_id = p.id
  ), docs AS (
    SELECT i.id, i.type, i.title, i.content, i.link_url, i.visibility, i.folder_id,
           p.path AS folder_name, i.created_at,
           ARRAY(SELECT t.name FROM item_tags it JOIN tags t ON t.id = it.tag_id WHERE it.item_id = i.id ORDER BY t.name) AS tags,
           CASE WHEN i.type <> 'file' THEN i.type
                WHEN i.file_url LIKE '%.pdf' THEN 'pdf' ELSE 'image' END AS kind,
           'title: ' || i.title || ' | text: ' ||
           left(concat_ws(' ', (SELECT string_agg(t.name, ' ' ORDER BY t.name) FROM item_tags it JOIN tags t ON t.id = it.tag_id WHERE it.item_id = i.id), p.path, i.description, i.content), 6000) AS doc
    FROM items i JOIN paths p ON p.id = i.folder_id
    WHERE i.owner_id = $1
  )`
const COLS = 'd.id, d.type, d.kind, d.title, d.content, d.link_url, d.visibility, d.folder_id, d.folder_name, d.tags'

router.get('/', async (req, res) => {
  const query = z
    .object({ q: z.string().trim().max(100).default(''), mode: z.enum(['text', 'ai']).default('text') })
    .safeParse(req.query)
  if (!query.success) return res.status(400).json({ message: 'Invalid query' })
  const { q, mode } = query.data
  const userId = res.locals.userId

  if (mode === 'text' || !q) {
    const pattern = `%${q.replace(/[\\%_]/g, '\\$&')}%`
    const result = await pool.query(
      `${DOCS} SELECT ${COLS} FROM docs d
       WHERE d.doc ILIKE $2 OR concat(d.kind, 's ', d.type, 's ', d.visibility) ILIKE $2
       ORDER BY d.created_at DESC, d.id LIMIT 500`,
      [userId, pattern],
    )
    return res.json({ items: result.rows })
  }

  if (!process.env.GEMINI_API_KEY)
    return res.status(503).json({ message: 'AI search is not set up' })

  try {
    res.json({ items: await closest(userId, q, 10) })
  } catch (err) {
    console.error(err)
    res.status(502).json({ message: 'AI search is not working right now' })
  }
})

// the user's own items that are closest in meaning to q
export async function closest(userId: string, q: string, limit: number) {
  // Only generate embeddings for new or modified items
    const stale = await pool.query(
      `${DOCS} SELECT d.id, d.doc, md5(d.doc) AS hash FROM docs d
       LEFT JOIN item_embeddings e ON e.item_id = d.id
       WHERE e.hash IS DISTINCT FROM md5(d.doc) LIMIT 100`,
      [userId],
    )
    if (stale.rows.length) {
      const vectors = await embed(stale.rows.map((r) => r.doc))
      for (const [n, row] of stale.rows.entries()) {
        await pool.query(
          `INSERT INTO item_embeddings (item_id, hash, embedding) VALUES ($1, $2, $3)
           ON CONFLICT (item_id) DO UPDATE SET hash = $2, embedding = $3`,
          [row.id, row.hash, vectors[n]],
        )
      }
    }

    const [vector] = await embed([`task: search result | query: ${q}`])
    const result = await pool.query(
      `${DOCS} SELECT ${COLS} FROM docs d JOIN item_embeddings e ON e.item_id = d.id
       ORDER BY e.embedding <=> $2::vector LIMIT $3`,
      [userId, vector, limit],
    )
  return result.rows
}

export default router
