import { randomUUID } from 'node:crypto'
import { Readable } from 'node:stream'
import type { ReadableStream as WebReadableStream } from 'node:stream/web'
import { Router } from 'express'
import multer from 'multer'
import { z } from 'zod'
import { pool } from '../db'
import { requireAuth ,optionalAuth  } from '../middleware/auth'
import { uploadFile, deleteFile, downloadUrl } from '../lib/cloudinary'

const router = Router()


// multer file ko memory mein leta hai, max 10 MB
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
}).single('file')

const uploadSchema = z.object({
  folderId: z.uuid(),
  title: z.string().trim().min(1).max(150),
  description: z.string().trim().max(500).optional(),
  visibility: z.enum(['private', 'public']).default('private'),
})

// extension par bharosa nahi: file ke shuru ke bytes dekhte hain
function detectType(b: Buffer) {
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
  const { folderId, title, description, visibility } = body.data

  const folder = await pool.query('SELECT 1 FROM folders WHERE id = $1 AND owner_id = $2', [
    folderId,
    res.locals.userId,
  ])
  if (!folder.rowCount) return res.status(404).json({ message: 'Folder not found' })

  const publicId = `studyvault/${randomUUID()}.${ext}`
  await uploadFile(req.file.buffer, publicId)

  try {
    const result = await pool.query(
      `INSERT INTO items (owner_id, folder_id, type, title, description, file_url, visibility)
       VALUES ($1, $2, 'file', $3, $4, $5, $6)
       RETURNING id, folder_id, type, title, description, visibility, created_at`,
      [res.locals.userId, folderId, title, description ?? null, publicId, visibility],
    )
    res.status(201).json({ item: result.rows[0] })
  } catch (err) {
    await deleteFile(publicId) // DB fail ho to file bhi hata do
    throw err
  }
})

// Download link: apni file, ya kisi ki public file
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

// Preview: file server se hokar aati hai, taaki browser mein khul sake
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
  res.set('Cache-Control', 'private, no-store')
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