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
  const pattern = `%${q.replace(/[\\%_]/g, '\\$&')}%` // aadhe shabd se bhi match

  const result = await pool.query(
    `SELECT i.id, i.type, i.title, i.description, i.content, i.link_url,
            i.star_count, i.created_at, u.name AS owner_name,
            EXISTS (SELECT 1 FROM stars s WHERE s.item_id = i.id AND s.user_id = $5::uuid) AS starred
     FROM items i
     JOIN users u ON u.id = i.owner_id
     WHERE i.visibility = 'public'
       AND ($1 = ''
            OR i.title ILIKE $2
            OR i.description ILIKE $2
            OR i.content ILIKE $2
            OR EXISTS (SELECT 1 FROM item_tags it JOIN tags t ON t.id = it.tag_id
                       WHERE it.item_id = i.id AND t.name ILIKE $2)
            OR EXISTS (
              WITH RECURSIVE up AS (
                SELECT id, parent_id, name, visibility FROM folders WHERE id = i.folder_id
                UNION ALL
                SELECT f.id, f.parent_id, f.name, f.visibility FROM folders f JOIN up ON f.id = up.parent_id
              )
              SELECT 1 FROM up WHERE up.name ILIKE $2 AND up.visibility = 'public'
            )
            OR i.search @@ websearch_to_tsquery('english', $1))
     ORDER BY i.star_count DESC, i.created_at DESC, i.id
     LIMIT $3 OFFSET $4`,
    [q, pattern, limit, (page - 1) * limit, viewer],
  )
  res.json({ items: result.rows, page, limit })
})

export default router