import { Router } from 'express'
import { pool } from '../db'
import { requireAuth } from '../middleware/auth'
import { z } from 'zod'
import { deleteFile } from '../lib/cloudinary'

const router = Router()
router.use(requireAuth, async (_req, res, next) => {
  const admin = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const user = await pool.query('SELECT 1 FROM users WHERE id = $1 AND email = $2 AND email_verified', [res.locals.userId, admin ?? ''])
  // 404, so others can't tell this exists
  if (!user.rowCount) return res.status(404).json({ message: 'Page not found' })
  next()
})

// counts for everyone, titles only for public items: private things stay private
router.get('/', async (_req, res) => {
  const [totals, users, activity, feedback, items] = await Promise.all([
    pool.query(`SELECT
      (SELECT count(*)::int FROM users) AS users,
      (SELECT count(*)::int FROM users WHERE last_seen_at > now() - interval '1 day') AS "activeToday",
      (SELECT count(*)::int FROM users WHERE last_seen_at > now() - interval '7 days') AS "activeWeek",
      (SELECT count(*)::int FROM users WHERE created_at > now() - interval '7 days') AS "newWeek",
      (SELECT count(*)::int FROM items) AS items,
      (SELECT count(*)::int FROM items WHERE visibility = 'public') AS "publicItems"`),
    pool.query(`SELECT u.id, u.name, u.email, u.email_verified AS verified, u.created_at, u.last_seen_at,
      (SELECT count(*)::int FROM folders WHERE owner_id = u.id) AS folders,
      (SELECT count(*)::int FROM items WHERE owner_id = u.id) AS items
      FROM users u ORDER BY u.last_seen_at DESC NULLS LAST, u.created_at DESC LIMIT 500`),
    pool.query(`SELECT * FROM (
      SELECT created_at, name AS who, 'signed up' AS action FROM users
      UNION ALL
      SELECT i.created_at, u.name, 'added a ' || i.visibility || ' ' || i.type ||
        CASE WHEN i.visibility = 'public' THEN ': ' || i.title ELSE '' END
      FROM items i JOIN users u ON u.id = i.owner_id
      UNION ALL
      SELECT s.created_at, u.name, 'starred an item' FROM stars s JOIN users u ON u.id = s.user_id
    ) a ORDER BY created_at DESC LIMIT 100`),
    pool.query('SELECT * FROM feedback ORDER BY created_at DESC LIMIT 200'),
    pool.query(`SELECT i.id, i.title, i.type, i.created_at, u.name AS owner FROM items i
      JOIN users u ON u.id = i.owner_id WHERE i.visibility = 'public' ORDER BY i.created_at DESC LIMIT 500`),
  ])
  res.json({ totals: totals.rows[0], users: users.rows, activity: activity.rows, feedback: feedback.rows, items: items.rows })
})

// changes are limited to public items; private ones stay with their owner
router.patch('/items/:id', async (req, res) => {
  const id = z.uuid().safeParse(req.params.id)
  const body = z.object({ title: z.string().trim().min(1).max(150).optional(), visibility: z.literal('private').optional() }).safeParse(req.body)
  if (!id.success || !body.success) return res.status(400).json({ message: 'Invalid input' })
  const r = await pool.query(
    `UPDATE items SET title = COALESCE($2, title), visibility = COALESCE($3, visibility) WHERE id = $1 AND visibility = 'public'`,
    [id.data, body.data.title ?? null, body.data.visibility ?? null])
  if (!r.rowCount) return res.status(404).json({ message: 'Item not found' })
  res.status(204).end()
})

router.delete('/items/:id', async (req, res) => {
  const id = z.uuid().safeParse(req.params.id)
  if (!id.success) return res.status(400).json({ message: 'Invalid id' })
  const r = await pool.query(`DELETE FROM items WHERE id = $1 AND visibility = 'public' RETURNING type, file_url`, [id.data])
  if (!r.rows[0]) return res.status(404).json({ message: 'Item not found' })
  if (r.rows[0].type === 'file') await deleteFile(r.rows[0].file_url).catch(console.error)
  res.status(204).end()
})

router.patch('/users/:id', async (req, res) => {
  const id = z.uuid().safeParse(req.params.id)
  const body = z.object({ name: z.string().trim().min(2).max(60) }).safeParse(req.body)
  if (!id.success || !body.success) return res.status(400).json({ message: 'Name must be 2 to 60 characters' })
  await pool.query('UPDATE users SET name = $2 WHERE id = $1', [id.data, body.data.name])
  res.status(204).end()
})

// removes the account and everything in it
router.delete('/users/:id', async (req, res) => {
  const id = z.uuid().safeParse(req.params.id)
  if (!id.success || id.data === res.locals.userId) return res.status(400).json({ message: 'You cannot delete this account' })
  const files = await pool.query(`SELECT file_url FROM items WHERE owner_id = $1 AND type = 'file'`, [id.data])
  await pool.query(
    `UPDATE items SET star_count = star_count - 1 WHERE id IN (SELECT item_id FROM stars WHERE user_id = $1)`, [id.data])
  await pool.query('DELETE FROM users WHERE id = $1', [id.data])
  await Promise.allSettled(files.rows.map((f) => deleteFile(f.file_url)))
  res.status(204).end()
})

router.delete('/feedback/:id', async (req, res) => {
  const id = z.coerce.number().int().positive().safeParse(req.params.id)
  if (!id.success) return res.status(400).json({ message: 'Invalid id' })
  await pool.query('DELETE FROM feedback WHERE id = $1', [id.data])
  res.status(204).end()
})

export default router
