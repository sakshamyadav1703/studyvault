import { USER_LIMIT } from '../lib/quota'
import { Router } from 'express'
import { z } from 'zod'
import { pool } from '../db'
import { requireAuth } from '../middleware/auth'
import { deleteUser } from '../lib/deleteUser'

const router = Router()

const ITEMS = `SELECT i.id, i.title, i.type, i.visibility, i.star_count, i.created_at, i.content, i.link_url, i.description,
  f.name AS folder, ARRAY(SELECT t.name FROM item_tags it JOIN tags t ON t.id = it.tag_id WHERE it.item_id = i.id ORDER BY t.name) AS tags
  FROM items i LEFT JOIN folders f ON f.id = i.folder_id`

// Public share link: no login required, public items only (never exposes email)
router.get('/u/:handle', async (req, res) => {
  const user = await pool.query('SELECT id, name, handle, headline, bio, topics FROM users WHERE handle = $1', [req.params.handle])
  if (!user.rows[0]) return res.status(404).json({ message: 'Profile not found' })
  const { id, ...profile } = user.rows[0]
  const items = await pool.query(`${ITEMS} WHERE i.owner_id = $1 AND i.visibility = 'public' ORDER BY i.star_count DESC, i.created_at DESC LIMIT 50`, [id])
  res.json({ profile, items: items.rows.map((i) => ({ ...i, folder: null })) })
})

router.get('/', requireAuth, async (_req, res) => {
  const id = res.locals.userId
  await pool.query(
    `UPDATE users SET handle = 'user_' || left(replace(id::text, '-', ''), 10)
     WHERE id = $1 AND handle IS NULL`, [id])
  const [user, items, starred, activity] = await Promise.all([
    pool.query('SELECT name, handle, headline, bio, topics, email, email_verified FROM users WHERE id = $1', [id]),
    pool.query(`${ITEMS} WHERE i.owner_id = $1 ORDER BY i.created_at DESC LIMIT 5000`, [id]),
    pool.query(`${ITEMS} JOIN stars s ON s.item_id = i.id WHERE s.user_id = $1 AND (i.visibility = 'public' OR i.owner_id = $1) ORDER BY s.created_at DESC LIMIT 50`, [id]),
    pool.query(`SELECT to_char(created_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') AS day, count(*)::int AS count
                FROM items WHERE owner_id = $1 AND created_at > now() - interval '120 days' GROUP BY 1`, [id]),
  ])
  if (!user.rows[0]) return res.status(404).json({ message: 'User not found' })
  // Hide other users' folder names
  const { email, email_verified, ...profile } = user.rows[0]
  const isAdmin = Boolean(email_verified && email === process.env.ADMIN_EMAIL?.trim().toLowerCase())
  const used = await pool.query('SELECT coalesce(sum(file_size), 0)::float8 AS used FROM items WHERE owner_id = $1', [id])
  const storage = { used: used.rows[0].used, limit: isAdmin ? null : USER_LIMIT }
  res.json({ profile, isAdmin, storage, items: items.rows, starred: starred.rows.map((i) => ({ ...i, folder: 'Community Library' })), activity: activity.rows })
})

// the user types their email to confirm
router.delete('/', requireAuth, async (req, res) => {
  const id = res.locals.userId
  const user = await pool.query('SELECT email, email_verified FROM users WHERE id = $1', [id])
  const { email, email_verified } = user.rows[0]
  if (String(req.body?.email ?? '').trim().toLowerCase() !== email) {
    return res.status(400).json({ message: 'The email does not match your account' })
  }
  if (email_verified && email === process.env.ADMIN_EMAIL?.trim().toLowerCase()) {
    return res.status(400).json({ message: 'The admin account cannot be deleted' })
  }
  await deleteUser(id)
  res.status(204).end()
})

const schema = z.object({
  name: z.string().trim().min(2).max(60),
  headline: z.string().trim().max(80),
  bio: z.string().trim().max(300),
  topics: z.array(z.string().trim().min(1).max(30)).max(10),
})

router.patch('/', requireAuth, async (req, res) => {
  const body = schema.safeParse(req.body)
  if (!body.success) return res.status(400).json({ message: 'Invalid profile details' })
  const { name, headline, bio, topics } = body.data
  await pool.query('UPDATE users SET name = $1, headline = $2, bio = $3, topics = $4 WHERE id = $5',
    [name, headline, bio, topics, res.locals.userId])
  res.json({ ok: true })
})

export default router
