import { Router } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { z } from 'zod'
import { createHash, randomBytes } from 'crypto'
import { OAuth2Client } from 'google-auth-library'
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
  const ok = user?.password_hash && (await bcrypt.compare(password, user.password_hash))
  if (!ok) return res.status(401).json({ message: 'Wrong email or password' })

  res.json({
    user: { id: user.id, name: user.name, email: user.email },
    token: makeToken(user.id),
  })
})

const google = new OAuth2Client()
const sha = (v: string) => createHash('sha256').update(v).digest('hex')

router.post('/google', async (req, res) => {
  const body = z.object({ credential: z.string() }).safeParse(req.body)
  if (!body.success) return res.status(400).json({ message: 'Invalid input' })
  const ticket = await google
    .verifyIdToken({ idToken: body.data.credential, audience: process.env.GOOGLE_CLIENT_ID! })
    .catch(() => null)
  const p = ticket?.getPayload()
  const email = p?.email?.toLowerCase()
  // sirf wahi email jiska maalik Google khud hai
  if (!p || !email || !p.email_verified || !(email.endsWith('@gmail.com') || p.hd)) {
    return res.status(401).json({ message: 'Google sign-in failed' })
  }

  // Pehli baar Google se link ho to purana (unverified) password hata do
  const result = await pool.query(
    `INSERT INTO users (name, email, google_id) VALUES ($1, $2, $3)
     ON CONFLICT (email) DO UPDATE SET
       password_hash = CASE WHEN users.google_id IS NULL THEN NULL ELSE users.password_hash END,
       google_id = COALESCE(users.google_id, EXCLUDED.google_id)
     RETURNING id, name, email, google_id`,
    [p.name ?? email.split('@')[0], email, p.sub],
  )
  const { google_id, ...user } = result.rows[0]
  if (google_id !== p.sub) return res.status(401).json({ message: 'Google sign-in failed' })
  res.json({ user, token: makeToken(user.id) })
})

async function sendReset(email: string, token: string) {
  const r = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': process.env.BREVO_API_KEY!, 'content-type': 'application/json' },
    body: JSON.stringify({
      sender: { name: 'StudyVault', email: process.env.MAIL_FROM },
      to: [{ email }],
      subject: 'Reset your StudyVault password',
      textContent: `Open this link within 30 minutes to set a new password:\n${process.env.CLIENT_URL}/reset-password#${token}`,
    }),
  })
  if (!r.ok) console.error('Email failed', r.status, await r.text())
}

router.post('/forgot', async (req, res) => {
  const body = signupSchema.pick({ email: true }).safeParse(req.body)
  if (!body.success) return res.status(400).json({ message: 'Invalid email' })
  const token = randomBytes(32).toString('hex')
  const result = await pool.query(
    `UPDATE users SET reset_token_hash = $1, reset_expires = now() + interval '30 minutes'
     WHERE email = $2 RETURNING email`,
    [sha(token), body.data.email],
  )
  if (result.rows[0]) sendReset(result.rows[0].email, token).catch(console.error)
  // email registered hai ya nahi, ye nahi batate
  res.json({ message: 'If that email is registered, a reset link is on its way.' })
})

router.post('/reset', async (req, res) => {
  const body = z.object({ token: z.string().length(64), password: z.string().min(8).max(72) }).safeParse(req.body)
  if (!body.success) return res.status(400).json({ message: 'Password must be 8 to 72 characters' })
  const result = await pool.query(
    `UPDATE users SET password_hash = $1, reset_token_hash = NULL, reset_expires = NULL
     WHERE reset_token_hash = $2 AND reset_expires > now() RETURNING id`,
    [await bcrypt.hash(body.data.password, 10), sha(body.data.token)],
  )
  if (!result.rows[0]) return res.status(400).json({ message: 'This link is invalid or has expired' })
  res.json({ message: 'Password updated' })
})

router.get('/profile', requireAuth, async (_req, res) => {
  const result = await pool.query(
    `SELECT u.name, u.email, u.created_at,
       u.google_id IS NOT NULL AS has_google, u.password_hash IS NOT NULL AS has_password,
       (SELECT count(*)::int FROM folders WHERE owner_id = u.id) AS folders,
       count(i.id) FILTER (WHERE i.type = 'note')::int AS notes,
       count(i.id) FILTER (WHERE i.type = 'link')::int AS links,
       count(i.id) FILTER (WHERE i.type = 'file')::int AS files,
       count(i.id) FILTER (WHERE i.visibility = 'public')::int AS public_items,
       coalesce(sum(i.star_count), 0)::int AS stars
     FROM users u LEFT JOIN items i ON i.owner_id = u.id
     WHERE u.id = $1 GROUP BY u.id`,
    [res.locals.userId],
  )
  if (!result.rows[0]) return res.status(404).json({ message: 'User not found' })
  res.json({ profile: result.rows[0] })
})

router.get('/me', requireAuth, async (_req, res) => {
  const result = await pool.query('SELECT id, name, email FROM users WHERE id = $1', [
    res.locals.userId,
  ])
  res.json({ user: result.rows[0] })
})

export default router