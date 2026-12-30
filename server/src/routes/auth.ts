import { Router } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { z } from 'zod'
import { createHash, randomBytes } from 'crypto'
import { OAuth2Client } from 'google-auth-library'
import { pool } from '../db'
import { requireAuth } from '../middleware/auth'

const router = Router()

// Validation rules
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
  const token = randomBytes(32).toString('hex')
  // signing up again before verifying replaces the details and sends a new link
  const result = await pool.query(
    `INSERT INTO users (name, email, password_hash, verify_token_hash) VALUES ($1, $2, $3, $4)
     ON CONFLICT (email) DO UPDATE SET name = $1, password_hash = $3, verify_token_hash = $4
       WHERE users.email_verified = false
     RETURNING id`,
    [name, email, hash, sha(token)],
  )
  if (!result.rows[0]) return res.status(409).json({ message: 'Email already registered' })

  sendMail(email, 'Verify your StudyVault email',
    `Open this link and enter your password to finish signing up:\n${process.env.CLIENT_URL}/verify-email#${token}`,
  ).catch(console.error)
  res.status(201).json({ message: 'Check your email for a verification link.' })
})

// needs the password too, so nobody can get you to activate an account they made
router.post('/verify', async (req, res) => {
  const body = z.object({ token: z.string().length(64), password: z.string().max(72) }).safeParse(req.body)
  if (!body.success) return res.status(400).json({ message: 'Invalid input' })
  const found = await pool.query('SELECT id, password_hash FROM users WHERE verify_token_hash = $1', [sha(body.data.token)])
  const user = found.rows[0]
  if (!user?.password_hash || !(await bcrypt.compare(body.data.password, user.password_hash))) {
    return res.status(400).json({ message: 'Wrong password or expired link. You can also use "Forgot password".' })
  }
  await pool.query('UPDATE users SET email_verified = true, verify_token_hash = NULL WHERE id = $1', [user.id])
  res.json({ token: makeToken(user.id) })
})

router.post('/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ message: 'Invalid input' })
  const { email, password } = parsed.data

  const result = await pool.query('SELECT * FROM users WHERE email = $1', [email])
  const user = result.rows[0]
  const ok = user?.password_hash && (await bcrypt.compare(password, user.password_hash))
  if (!ok) return res.status(401).json({ message: 'Wrong email or password' })

  if (!user.email_verified) return res.status(403).json({ message: 'Verify your email first, or sign up again for a new link.' })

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
  // Only accept Google-verified Gmail or Workspace accounts
  if (!p || !email || !p.email_verified || !(email.endsWith('@gmail.com') || p.hd)) {
    return res.status(401).json({ message: 'Google sign-in failed' })
  }

  // first Google link: drop the old password AND end its sessions
  const result = await pool.query(
    `INSERT INTO users (name, email, google_id, email_verified) VALUES ($1, $2, $3, true)
     ON CONFLICT (email) DO UPDATE SET
       password_changed_at = CASE WHEN users.google_id IS NULL THEN now() ELSE users.password_changed_at END,
       password_hash = CASE WHEN users.google_id IS NULL THEN NULL ELSE users.password_hash END,
       google_id = COALESCE(users.google_id, EXCLUDED.google_id),
       email_verified = true, verify_token_hash = NULL
     RETURNING id, name, email, google_id`,
    [p.name ?? email.split('@')[0], email, p.sub],
  )
  const { google_id, ...user } = result.rows[0]
  if (google_id !== p.sub) return res.status(401).json({ message: 'Google sign-in failed' })
  res.json({ user, token: makeToken(user.id) })
})

async function sendMail(email: string, subject: string, textContent: string) {
  const r = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': process.env.BREVO_API_KEY!, 'content-type': 'application/json' },
    body: JSON.stringify({ sender: { name: 'StudyVault', email: process.env.MAIL_FROM }, to: [{ email }], subject, textContent }),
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
  if (result.rows[0]) sendMail(result.rows[0].email, 'Reset your StudyVault password',
    `Open this link within 30 minutes to set a new password:\n${process.env.CLIENT_URL}/reset-password#${token}`).catch(console.error)
  // Do not reveal whether the email is registered
  res.json({ message: 'If that email is registered, a reset link is on its way.' })
})

router.post('/reset', async (req, res) => {
  const body = z.object({ token: z.string().length(64), password: z.string().min(8).max(72) }).safeParse(req.body)
  if (!body.success) return res.status(400).json({ message: 'Password must be 8 to 72 characters' })
  const result = await pool.query(
    `UPDATE users SET password_hash = $1, reset_token_hash = NULL, reset_expires = NULL, password_changed_at = now(),
       email_verified = true, verify_token_hash = NULL
     WHERE reset_token_hash = $2 AND reset_expires > now() RETURNING id`,
    [await bcrypt.hash(body.data.password, 10), sha(body.data.token)],
  )
  if (!result.rows[0]) return res.status(400).json({ message: 'This link is invalid or has expired' })
  res.json({ message: 'Password updated' })
})

router.get('/me', requireAuth, async (_req, res) => {
  const result = await pool.query('SELECT id, name, email, has_uploaded FROM users WHERE id = $1', [
    res.locals.userId,
  ])
  res.json({ user: result.rows[0] })
})

export default router