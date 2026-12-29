import { Router } from 'express'
import { z } from 'zod'
import { pool } from '../db'
import { requireAuth } from '../middleware/auth'
import { smartLimiter } from '../middleware/limits'
import { embed } from '../lib/embed'
import { downloadUrl } from '../lib/cloudinary'
import { pdfText } from '../lib/pdf'
import { chunk } from '../lib/chunk'

const router = Router()
router.use(requireAuth, smartLimiter)

// Include each item's full folder path, e.g. "sem 5 / dbms / unit 1"
const DOCS = `WITH RECURSIVE paths AS (
    SELECT id, name::text AS path FROM folders WHERE owner_id = $1 AND parent_id IS NULL
    UNION ALL
    SELECT f.id, p.path || ' / ' || f.name FROM folders f JOIN paths p ON f.parent_id = p.id
  ), docs AS (
    SELECT i.id, i.type, i.title, i.description, i.content, i.link_url, i.visibility, i.folder_id, i.star_count,
           coalesce(p.path, '') AS folder_name, i.created_at,
           ARRAY(SELECT t.name FROM item_tags it JOIN tags t ON t.id = it.tag_id WHERE it.item_id = i.id ORDER BY t.name) AS tags,
           CASE WHEN i.type <> 'file' THEN i.type
                WHEN i.file_url LIKE '%.pdf' THEN 'pdf'
                WHEN i.file_url ~ '\\.(png|jpg)$' THEN 'image' ELSE 'file' END AS kind,
           'title: ' || i.title || ' | text: ' ||
           concat_ws(' ', (SELECT string_agg(t.name, ' ' ORDER BY t.name) FROM item_tags it JOIN tags t ON t.id = it.tag_id WHERE it.item_id = i.id), p.path, i.description, i.content) AS doc,
           i.file_text
    FROM items i LEFT JOIN paths p ON p.id = i.folder_id
    WHERE i.owner_id = $1
  )`
const COLS = 'd.id, d.type, d.kind, d.title, d.description, d.content, d.link_url, d.visibility, d.folder_id, d.folder_name, d.tags, d.star_count'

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
    // passages are only for Ask my notes
    res.json({ items: (await closest(userId, q, 10)).map(({ passages, ...item }) => item) })
  } catch (err) {
    console.error(err)
    res.status(502).json({ message: 'AI search is not working right now' })
  }
})

// read the text of PDFs not read yet, a few per request
async function readPdfs(userId: string) {
  const unread = await pool.query(
    `SELECT id, file_url FROM items
     WHERE owner_id = $1 AND type = 'file' AND file_url LIKE '%.pdf' AND file_text IS NULL
     ORDER BY created_at DESC LIMIT 3`,
    [userId],
  )
  for (const { id, file_url } of unread.rows) {
    try {
      const file = await fetch(downloadUrl(file_url))
      if (!file.ok) throw new Error(`Download failed: ${file.status}`)
      const data = await file.arrayBuffer()
      // a damaged or locked PDF is saved as empty, so it is not retried every time
      const text = await pdfText(data).catch((err) => { console.error('Unreadable PDF', id, err); return '' })
      await pool.query('UPDATE items SET file_text = $1 WHERE id = $2', [text, id])
    } catch (err) {
      console.error('Could not fetch PDF', id, err) // tried again next time
    }
  }
}

// embed new or changed items, up to about 200 pieces per request
async function indexItems(userId: string) {
  const full = `concat_ws(' ', d.doc, d.file_text)`
  const stale = await pool.query(
    `${DOCS} SELECT d.id, d.title, ${full} AS full, md5(${full}) AS hash FROM docs d
     LEFT JOIN item_chunks c ON c.item_id = d.id AND c.n = 0
     WHERE c.hash IS DISTINCT FROM md5(${full}) LIMIT 100`,
    [userId],
  )
  let done = 0
  for (const item of stale.rows) {
    if (done >= 200) break
    const pieces = chunk(item.title, item.full)
    const vectors: string[] = []
    for (let at = 0; at < pieces.length; at += 100) vectors.push(...(await embed(pieces.slice(at, at + 100))))
    await pool.query(
      `INSERT INTO item_chunks (item_id, n, hash, chunk, embedding)
       SELECT $1, x.n - 1, $2, x.chunk, x.embedding::vector
       FROM unnest($3::text[], $4::text[]) WITH ORDINALITY AS x(chunk, embedding, n)
       ON CONFLICT (item_id, n) DO UPDATE SET hash = excluded.hash, chunk = excluded.chunk, embedding = excluded.embedding`,
      [item.id, item.hash, pieces, vectors],
    )
    await pool.query('DELETE FROM item_chunks WHERE item_id = $1 AND n >= $2', [item.id, pieces.length])
    done += pieces.length
  }
}

// the user's own items that are closest in meaning to q, each with its best matching passages
export async function closest(userId: string, q: string, limit: number) {
  await readPdfs(userId)
  await indexItems(userId)

  const [vector] = await embed([`task: search result | query: ${q}`])
  const result = await pool.query(
    `${DOCS}, scored AS (
       SELECT c.item_id, c.chunk, c.embedding <=> $2::vector AS distance,
              row_number() OVER (PARTITION BY c.item_id ORDER BY c.embedding <=> $2::vector) AS rank
       FROM item_chunks c JOIN docs d ON d.id = c.item_id
     ), best AS (
       SELECT item_id, min(distance) AS distance, string_agg(chunk, E'\\n...\\n' ORDER BY distance) AS passages
       FROM scored WHERE rank <= 3 GROUP BY item_id
     )
     SELECT ${COLS}, b.passages FROM docs d JOIN best b ON b.item_id = d.id
     ORDER BY b.distance, d.id LIMIT $3`,
    [userId, vector, limit],
  )
  return result.rows
}

export default router
