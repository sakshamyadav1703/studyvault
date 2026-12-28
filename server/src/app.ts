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
const allowedOrigins = (process.env.CLIENT_URL ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)

app.use(cors({
  origin(origin, cb) {
    // Allow same-origin/non-browser requests (curl, server tests), configured CLIENT_URL, and localhost in dev
    if (!origin || allowedOrigins.includes(origin) || (process.env.NODE_ENV !== 'production' && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))) {
      return cb(null, true)
    }
    return cb(new Error('Not allowed by CORS'))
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

// ek email par 15 minute mein max 10 galat login
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => String(req.body?.email ?? '').trim().toLowerCase(),
  message: { message: 'Too many attempts. Please try again in 15 minutes.' },
})
app.use('/api/auth/login', loginLimiter)

// poori site par 1 ghante mein max 100 signup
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

// har login session: 1 minute mein max 10 AI/smart search
app.use('/api/smart', rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  skip: (req) => req.query.mode !== 'ai',
  keyGenerator: (req) => req.headers.authorization ?? 'guest',
  message: { message: 'Too many searches. Please wait a minute.' },
}))

// feedback: poori site par 1 ghante mein max 30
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
// koi bhi server error: terminal mein log, browser ko saaf JSON message
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err)
  const status = err.status ?? 500
  res.status(status).json({ message: status < 500 ? 'Invalid request' : 'Server error. Check the server logs.' })
})
