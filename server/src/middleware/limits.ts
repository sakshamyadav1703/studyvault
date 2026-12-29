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

export const createLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  keyGenerator: (_req, res) => res.locals.userId,
  message: { message: 'You are adding items too fast. Please wait a minute.' },
})

export const reportLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  keyGenerator: (_req, res) => res.locals.userId,
  message: { message: 'Too many reports. Please try again later.' },
})
