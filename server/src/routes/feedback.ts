import { Router } from 'express'
import { z } from 'zod'
import { pool } from '../db'
import { requireAuth } from '../middleware/auth'

const router = Router()

router.post('/', async (req, res) => {
  const body = z
    .object({ message: z.string().trim().min(5).max(1000), email: z.union([z.email(), z.literal('')]).default('') })
    .safeParse(req.body)
  if (!body.success) return res.status(400).json({ message: 'Write 5 to 1000 characters and a valid email' })
  await pool.query('INSERT INTO feedback (message, email) VALUES ($1, $2)', [body.data.message, body.data.email])
  res.status(201).json({ message: 'Thanks for your feedback!' })
})

// sirf admin padh sakta hai (ADMIN_EMAIL env)
router.get('/', requireAuth, async (_req, res) => {
  const admin = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const user = await pool.query('SELECT 1 FROM users WHERE id = $1 AND email = $2', [res.locals.userId, admin ?? ''])
  if (!user.rowCount) return res.status(403).json({ message: 'Admin only' })
  const result = await pool.query('SELECT * FROM feedback ORDER BY created_at DESC LIMIT 200')
  res.json({ feedback: result.rows })
})

export default router
