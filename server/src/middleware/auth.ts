import { Request, Response, NextFunction } from 'express'
import jwt from 'jsonwebtoken'
import { pool } from '../db'

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = req.headers.authorization?.split(' ')[1]
  if (!token) return res.status(401).json({ message: 'Login required' })

  let payload: { userId: string; iat: number }
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET!) as typeof payload
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token' })
  }
  // tokens issued before a password reset stop working
  const user = await pool.query(
    'SELECT 1 FROM users WHERE id = $1 AND (password_changed_at IS NULL OR floor(extract(epoch FROM password_changed_at)) <= $2)',
    [payload.userId, payload.iat],
  )
  if (!user.rowCount) return res.status(401).json({ message: 'Please log in again' })
  res.locals.userId = payload.userId
  next()
}

export function optionalAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.headers.authorization) return next()
  requireAuth(req, res, next)
}