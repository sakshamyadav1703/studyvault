import { randomUUID } from 'node:crypto'
import { Readable } from 'node:stream'
import type { ReadableStream as WebReadableStream } from 'node:stream/web'
import { Router } from 'express'
import multer from 'multer'
import { z } from 'zod'
import { pool } from '../db'
import { quotaError } from '../lib/quota'
import { requireAuth ,optionalAuth  } from '../middleware/auth'
import { uploadFile, deleteFile, downloadUrl } from '../lib/cloudinary'

const router = Router()


// Keep uploaded file in memory via multer (max 10 MB)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  defParamCharset: 'utf8', // keeps Hindi and other non-English file names readable
}).single('file')

const uploadSchema = z.object({
  folderId: z.preprocess((v) => v || undefined, z.uuid().optional()),
  title: z.string().trim().max(150).optional(), // blank: taken from the file name
  description: z.string().trim().max(500).optional(),
  visibility: z.enum(['private', 'public']).default('private'),
})

export function titleFromName(name: string) {
  return name.replace(/\.[^.]+$/, '').replace(/[_\s]+/g, ' ').trim().slice(0, 150) || 'Untitled'
}

// Do not trust file extensions; inspect magic bytes instead
export function detectType(b: Buffer) {
  if (b.subarray(0, 5).toString() === '%PDF-') return 'pdf'
  if (b.subarray(0, 4).toString('hex') === '89504e47') return 'png'
  if (b.subarray(0, 3).toString('hex') === 'ffd8ff') return 'jpg'
  return null
}

router.post('/', requireAuth,(req, res, next) => {
  upload(req, res, (err) => {
    if (err) return res.status(400).json({ message: 'Upload failed (max 10 MB, one file)' })
    next()
  })
}, async (req, res) => {
  const body = uploadSchema.safeParse(req.body)
  if (!body.success || !req.file) return res.status(400).json({ message: 'Invalid input' })
  const ext = detectType(req.file.buffer)
  if (!ext) return res.status(400).json({ message: 'Only PDF, PNG or JPG allowed' })
  const { folderId, description, visibility } = body.data
  const title = body.data.title || titleFromName(req.file.originalname)

  const folder = folderId && await pool.query('SELECT 1 FROM folders WHERE id = $1 AND owner_id = $2', [
    folderId,
    res.locals.userId,
  ])
  if (folder && !folder.rowCount) return res.status(404).json({ message: 'Folder not found' })

  const userId: string = res.locals.userId
  const size = req.file.size
  const full = await quotaError(pool, userId, size)
  if (full) return res.status(413).json({ message: full })

  const publicId = `studyvault/${randomUUID()}.${ext}`
  await uploadFile(req.file.buffer, publicId)

  // checked again under a per-user lock, so parallel uploads cannot go over the limit
  const db = await pool.connect()
  try {
    await db.query('BEGIN')
    await db.query('SELECT pg_advisory_xact_lock(hashtext($1))', [userId])
    const nowFull = await quotaError(db, userId, size)
    if (nowFull) {
      await db.query('ROLLBACK')
      await deleteFile(publicId)
      return res.status(413).json({ message: nowFull })
    }
    const result = await db.query(
      `INSERT INTO items (owner_id, folder_id, type, title, description, file_url, visibility, file_size)
       VALUES ($1, $2, 'file', $3, $4, $5, $6, $7)
       RETURNING id, folder_id, type, title, description, visibility, created_at`,
      [userId, folderId ?? null, title, description ?? null, publicId, visibility, size],
    )
    await db.query('COMMIT')
    res.status(201).json({ item: result.rows[0] })
  } catch (err) {
    await db.query('ROLLBACK')
    await deleteFile(publicId) // Clean up uploaded file if the DB insert fails
    throw err
  } finally {
    db.release()
  }
})

// Download link: allowed for the owner or any public file
router.get('/:id',  optionalAuth,async (req, res) => {
  const id = z.uuid().safeParse(req.params.id)
  if (!id.success) return res.status(400).json({ message: 'Invalid id' })

  const result = await pool.query(
    `UPDATE items SET download_count = download_count + 1
     WHERE id = $1 AND type = 'file' AND (owner_id = $2 OR visibility = 'public')
     RETURNING file_url`,
    [id.data, res.locals.userId?? null],
  )
  if (!result.rows[0]) return res.status(404).json({ message: 'File not found' })
  res.json({ url: downloadUrl(result.rows[0].file_url) })
})

// Preview: stream the file through the server so it opens inline in the browser
router.get('/:id/view', optionalAuth, async (req, res) => {
  const id = z.uuid().safeParse(req.params.id)
  if (!id.success) return res.status(400).json({ message: 'Invalid id' })

  const result = await pool.query(
    `SELECT file_url FROM items
     WHERE id = $1 AND type = 'file' AND (owner_id = $2 OR visibility = 'public')`,
    [id.data, res.locals.userId ?? null],
  )
  if (!result.rows[0]) return res.status(404).json({ message: 'File not found' })

  const publicId: string = result.rows[0].file_url
  const file = await fetch(downloadUrl(publicId))
  if (!file.ok) return res.status(502).json({ message: 'Could not load file' })

  const types: Record<string, string> = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg' }
  res.type(types[publicId.split('.').pop()!] ?? 'application/octet-stream')
  // the browser may reuse a preview for an hour, to save Cloudinary bandwidth.
  // Vary keeps one login's copy from being served to another, or to a guest
  res.set('Cache-Control', 'private, max-age=3600')
  res.vary('Authorization')
  if (!file.body) return res.status(502).json({ message: 'Could not load file' })
  const stream = Readable.fromWeb(file.body as WebReadableStream)
  stream.on('error', (err) => {
    console.error('File stream error', err)
    if (!res.headersSent) res.status(502).json({ message: 'Could not load file' })
    else res.end()
  })
  stream.pipe(res)
})

export default router