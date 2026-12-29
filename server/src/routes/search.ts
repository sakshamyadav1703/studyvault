import { Router } from 'express'
import { z } from 'zod'
import jwt from 'jsonwebtoken'
import { pool } from '../db'

const router = Router()

const searchSchema = z.object({
  q: z.string().trim().max(100).default(''),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
})

router.get('/', async (req, res) => {
  const query = searchSchema.safeParse(req.query)
  if (!query.success) return res.status(400).json({ message: 'Invalid query' })
  const { q, page, limit } = query.data
  let viewer: string | null = null
  try {
    viewer = (jwt.verify(req.headers.authorization?.split(' ')[1] ?? '', process.env.JWT_SECRET!) as { userId: string }).userId
  } catch { /* guest */ }
  const pattern = `%${q.replace(/[\\%_]/g, '\\$&')}%` // Match partial words too

  // Matches are collected with UNION: one OR across tables would stop Postgres using the indexes
  const result = await pool.query(
    `WITH RECURSIVE named AS (
       SELECT id FROM folders WHERE visibility = 'public' AND name ILIKE $2
       UNION
       SELECT f.id FROM folders f JOIN named n ON f.parent_id = n.id
     ), hits AS (
       SELECT id FROM items
       WHERE visibility = 'public'
         AND (title ILIKE $2 OR description ILIKE $2 OR content ILIKE $2
              OR search @@ websearch_to_tsquery('english', $1))
       UNION
       SELECT it.item_id FROM tags t JOIN item_tags it ON it.tag_id = t.id WHERE t.name ILIKE $2
       UNION
       SELECT i.id FROM named n JOIN items i ON i.folder_id = n.id
     )
     SELECT i.id, i.type, i.title, i.description, i.content, i.link_url,
            i.star_count, i.created_at, u.name AS owner_name, COALESCE(i.owner_id = $5::uuid, false) AS mine,
            EXISTS (SELECT 1 FROM stars s WHERE s.item_id = i.id AND s.user_id = $5::uuid) AS starred
     FROM items i
     JOIN users u ON u.id = i.owner_id
     WHERE i.visibility = 'public' AND ($1 = '' OR i.id IN (SELECT id FROM hits))
     ORDER BY i.star_count DESC, i.created_at DESC, i.id
     LIMIT $3 OFFSET $4`,
    [q, pattern, limit, (page - 1) * limit, viewer],
  )
  res.json({ items: result.rows, page, limit })
})

export default router