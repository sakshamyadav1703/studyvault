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
import { rateLimit } from 'express-rate-limit'



dotenv.config()

const app = express()
app.use(cors())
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
app.use('/api/profile', profileRoutes)
app.use('/api/auth', authRoutes)  
app.use('/api/folders', folderRoutes)     
app.use('/api/items', itemRoutes)   
app.use('/api/files', fileRoutes)
app.use('/api/search', searchRoutes)
app.use('/api/smart', smartRoutes)
// koi bhi server error: terminal mein log, browser ko saaf JSON message
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err)
  const status = err.status ?? 500
  res.status(status).json({ message: status < 500 ? 'Invalid request' : 'Server error. Check the server logs.' })
})

const PORT = process.env.PORT || 4000
// naye profile columns start par khud ban jaate hain
pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS handle TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS headline TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS bio TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS topics TEXT[] NOT NULL DEFAULT '{}'`)
  .catch((err) => console.error('Profile columns failed', err))

pool.query(`CREATE TABLE IF NOT EXISTS feedback (
  id SERIAL PRIMARY KEY, message TEXT NOT NULL, email TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now())`)
  .catch((err) => console.error('Feedback table failed', err))

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`)
})
