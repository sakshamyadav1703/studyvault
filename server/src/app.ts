import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import { pool } from './db'
import authRoutes from './routes/auth' 
import folderRoutes from './routes/folders' 
import itemRoutes from './routes/items'
import fileRoutes from './routes/files'
import searchRoutes from './routes/search'
import smartRoutes from './routes/smart'
import profileRoutes from './routes/profile'
import feedbackRoutes from './routes/feedback'
import adminRoutes from './routes/admin'
import askRoutes from './routes/ask'
import { rateLimit } from 'express-rate-limit'



dotenv.config()

export const app = express()
app.set('trust proxy', 1) // Required behind Render / Vercel rewrite proxy so express-rate-limit reads client IPs cleanly
const normalizeOrigin = (url: string) => url.trim().replace(/\/+$/, '')
const allowedOrigins = (process.env.CLIENT_URL ?? '')
  .split(',')
  .map(normalizeOrigin)
  .filter(Boolean)

app.use(cors({
  origin(origin, cb) {
    // Allow same-origin/non-browser requests, normalized CLIENT_URL, and localhost in dev
    if (!origin || !allowedOrigins.length) return cb(null, true)
    const normalized = normalizeOrigin(origin)
    if (
      allowedOrigins.includes(normalized) ||
      (process.env.NODE_ENV !== 'production' && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(normalized))
    ) {
      return cb(null, true)
    }
    console.warn('[CORS] Blocked origin:', origin, 'Allowed:', allowedOrigins)
    const err = Object.assign(new Error('Not allowed by CORS'), { status: 403 })
    return cb(err)
  },
}))
app.use(express.json())

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', app: 'StudyVault API' })
})

app.get('/health/db', async (_req, res) => {
  try {
    const result = await pool.query('SELECT now() AS time')
    res.json({ status: 'ok', dbTime: result.rows[0].time })
  } catch (err) {
    console.error(err)
    res.status(500).json({ status: 'error', message: 'Database connection failed' })
  }
})

// Max 10 failed login attempts per email every 15 minutes
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => String(req.body?.email ?? '').trim().toLowerCase(),
  message: { message: 'Too many attempts. Please try again in 15 minutes.' },
})
app.use('/api/auth/login', loginLimiter)

// Max 100 sign-ups per hour site-wide
app.use('/api/auth/signup', rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 100,
  keyGenerator: () => 'signup',
  message: { message: 'Sign-up is temporarily unavailable. Please try again later.' },
}))

app.use('/api/auth/verify', rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, message: { message: 'Too many attempts.' } }))
app.use('/api/auth/forgot', rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  keyGenerator: (req) => String(req.body?.email ?? '').trim().toLowerCase(),
  message: { message: 'Too many requests. Please try again later.' },
}))

// Max 10 AI/smart searches per minute per session
app.use('/api/smart', rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  skip: (req) => req.query.mode !== 'ai',
  keyGenerator: (req) => req.headers.authorization ?? 'guest',
  message: { message: 'Too many searches. Please wait a minute.' },
}))

// Max 30 feedback submissions per hour site-wide
app.post('/api/feedback', rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  keyGenerator: () => 'feedback',
  message: { message: 'Too much feedback right now. Please try later.' },
}))
app.use('/api/feedback', feedbackRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api/profile', profileRoutes)
app.use('/api/auth', authRoutes)  
app.use('/api/folders', folderRoutes)     
app.use('/api/items', itemRoutes)   
app.use('/api/files', fileRoutes)
app.use('/api/search', searchRoutes)
app.use('/api/smart', smartRoutes)
app.use('/api/ask', rateLimit({ windowMs: 60 * 1000, limit: 5, keyGenerator: (req) => req.headers.authorization ?? 'guest',
  message: { message: 'Too many questions. Please wait a minute.' } }), askRoutes)
// Global error handler: log internally, return clean JSON to client
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err)
  const status = err.status ?? 500
  res.status(status).json({ message: status < 500 ? 'Invalid request' : 'Server error. Check the server logs.' })
})
