import { Router } from 'express'
import { pool } from '../db'
import { requireAuth } from '../middleware/auth'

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
  const [totals, users, activity, feedback] = await Promise.all([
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
  ])
  res.json({ totals: totals.rows[0], users: users.rows, activity: activity.rows, feedback: feedback.rows })
})

export default router
