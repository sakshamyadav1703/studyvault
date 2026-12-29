import { rateLimit } from 'express-rate-limit'

// AI limits count per user, so these must run after requireAuth
export const smartLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  skip: (req) => req.query.mode !== 'ai',
  keyGenerator: (_req, res) => res.locals.userId,
  message: { message: 'Too many searches. Please wait a minute.' },
})

export const askLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 5,
  keyGenerator: (_req, res) => res.locals.userId,
  message: { message: 'Too many questions. Please wait a minute.' },
})
