import { Router } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { z } from 'zod'
import { pool } from '../db'
import { requireAuth } from '../middleware/auth'

const router = Router()

// Input ke rules
const signupSchema = z.object({
  name: z.string().trim().min(2),
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(8).max(72),
})
const loginSchema = signupSchema.pick({ email: true, password: true })

const makeToken = (userId: string) =>
  jwt.sign({ userId }, process.env.JWT_SECRET!, { expiresIn: '7d' })

router.post('/signup', async (req, res) => {
  const parsed = signupSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ message: 'Invalid input' })
  const { name, email, password } = parsed.data

  const hash = await bcrypt.hash(password, 10)
  // $1, $2, $3 se SQL injection se bachte hain
  const result = await pool.query(
    `INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3)
     ON CONFLICT (email) DO NOTHING
     RETURNING id, name, email`,
    [name, email, hash],
  )
  const user = result.rows[0]
  if (!user) return res.status(409).json({ message: 'Email already registered' })

  res.status(201).json({ user, token: makeToken(user.id) })
})

router.post('/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ message: 'Invalid input' })
  const { email, password } = parsed.data

  const result = await pool.query('SELECT * FROM users WHERE email = $1', [email])
  const user = result.rows[0]
  const ok = user && (await bcrypt.compare(password, user.password_hash))
  if (!ok) return res.status(401).json({ message: 'Wrong email or password' })

  res.json({
    user: { id: user.id, name: user.name, email: user.email },
    token: makeToken(user.id),
  })
})

router.get('/me', requireAuth, async (_req, res) => {
  const result = await pool.query('SELECT id, name, email FROM users WHERE id = $1', [
    res.locals.userId,
  ])
  res.json({ user: result.rows[0] })
})

export default router