import { Router } from 'express'
import { pool } from '../db'
import { requireAuth } from '../middleware/auth'
import { z } from 'zod'
import { randomUUID } from 'node:crypto'
import multer from 'multer'
import { detectType, titleFromName } from './files'
import { deleteFile, uploadFile } from '../lib/cloudinary'

const router = Router()
router.use(requireAuth, async (_req, res, next) => {
  const admin = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const user = await pool.query('SELECT 1 FROM users WHERE id = $1 AND email = $2 AND email_verified', [res.locals.userId, admin ?? ''])
  // 404, so others can't tell this exists
  if (!user.rowCount) return res.status(404).json({ message: 'Page not found' })
  next()
})

const createItemSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('note'),
    title: z.string().trim().min(1).max(150),
    description: z.string().trim().max(500).optional(),
    content: z.string().max(20000),
    folderId: z.uuid().optional(),
  }),
  z.object({
    type: z.literal('link'),
    title: z.string().trim().min(1).max(150),
    description: z.string().trim().max(500).optional(),
    linkUrl: z.url({ protocol: /^https?$/ }),
    folderId: z.uuid().optional(),
  }),
])

const pageSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(500).default(100),
})

async function logAdmin(adminId: string, action: string, target: string) {
  await pool.query(
    'INSERT INTO admin_logs (admin_id, action, target) VALUES ($1, $2, $3)',
    [adminId, action, target.slice(0, 200)],
  ).catch(console.error)
}

// the chosen folder if the admin owns it, otherwise their Community folder
async function publicFolder(ownerId: string, folderId?: string): Promise<string | null> {
  if (folderId) {
    const ok = await pool.query('SELECT 1 FROM folders WHERE id = $1 AND owner_id = $2', [folderId, ownerId])
    return ok.rowCount ? folderId : null
  }
  const existing = await pool.query(
    `SELECT id FROM folders WHERE owner_id = $1 AND lower(name) = 'community' ORDER BY created_at ASC LIMIT 1`,
    [ownerId],
  )
  if (existing.rows[0]) return existing.rows[0].id
  const created = await pool.query(
    `INSERT INTO folders (owner_id, name, visibility) VALUES ($1, 'Community', 'public') RETURNING id`,
    [ownerId],
  )
  return created.rows[0].id
}

// counts for everyone, titles only for public items: private things stay private
// shows which address the rate limits see, to check TRUST_PROXY after deploying
router.get('/ip', (req, res) => {
  res.json({ ip: req.ip, forwardedFor: req.headers['x-forwarded-for'] ?? null })
})

router.get('/', async (req, res) => {
  const parsed = pageSchema.safeParse(req.query)
  if (!parsed.success) return res.status(400).json({ message: 'Invalid query' })
  const { page, limit } = parsed.data
  const offset = (page - 1) * limit

  const [totals, users, activity, feedback, items, folders, logs] = await Promise.all([
    pool.query(`SELECT
      (SELECT count(*)::int FROM users) AS users,
      (SELECT count(*)::int FROM users WHERE last_seen_at > now() - interval '1 day') AS "activeToday",
      (SELECT count(*)::int FROM users WHERE last_seen_at > now() - interval '7 days') AS "activeWeek",
      (SELECT count(*)::int FROM users WHERE created_at > now() - interval '7 days') AS "newWeek",
      (SELECT count(*)::int FROM items) AS items,
      (SELECT count(*)::int FROM items WHERE visibility = 'public') AS "publicItems"`),
    pool.query(`SELECT u.id, u.name, u.email, u.email_verified AS verified, u.created_at, u.last_seen_at,
      (SELECT count(*)::int FROM folders WHERE owner_id = u.id) AS folders,
      (SELECT count(*)::int FROM items WHERE owner_id = u.id) AS items
      FROM users u ORDER BY u.last_seen_at DESC NULLS LAST, u.created_at DESC LIMIT $1 OFFSET $2`, [limit, offset]),
    pool.query(`SELECT * FROM (
      SELECT created_at, name AS who, 'signed up' AS action FROM users
      UNION ALL
      SELECT i.created_at, u.name, 'added a ' || i.visibility || ' ' || i.type ||
        CASE WHEN i.visibility = 'public' THEN ': ' || i.title ELSE '' END
      FROM items i JOIN users u ON u.id = i.owner_id
      UNION ALL
      SELECT s.created_at, u.name, 'starred an item' FROM stars s JOIN users u ON u.id = s.user_id
    ) a ORDER BY created_at DESC LIMIT $1 OFFSET $2`, [limit, offset]),
    pool.query('SELECT * FROM feedback ORDER BY created_at DESC LIMIT $1 OFFSET $2', [limit, offset]),
    pool.query(`SELECT i.id, i.title, i.type, i.created_at, u.name AS owner FROM items i
      JOIN users u ON u.id = i.owner_id WHERE i.visibility = 'public' ORDER BY i.created_at DESC LIMIT $1 OFFSET $2`, [limit, offset]),
    pool.query('SELECT id, name, visibility FROM folders WHERE owner_id = $1 ORDER BY name ASC LIMIT 200', [res.locals.userId]),
    pool.query(`SELECT l.id, l.action, l.target, l.created_at, COALESCE(u.name, 'Admin') AS admin_name
      FROM admin_logs l LEFT JOIN users u ON u.id = l.admin_id
      ORDER BY l.created_at DESC LIMIT $1 OFFSET $2`, [limit, offset]),
  ])
  res.json({
    page,
    limit,
    totals: totals.rows[0],
    users: users.rows,
    activity: activity.rows,
    feedback: feedback.rows,
    items: items.rows,
    folders: folders.rows,
    logs: logs.rows,
  })
})

// add a public note or link directly under the admin account
router.post('/items', async (req, res) => {
  const body = createItemSchema.safeParse(req.body)
  if (!body.success) return res.status(400).json({ message: 'Invalid input' })
  const data = body.data
  const ownerId = res.locals.userId

  const folderId = await publicFolder(ownerId, data.folderId)
  if (!folderId) return res.status(404).json({ message: 'Folder not found' })

  const result = await pool.query(
    `INSERT INTO items (owner_id, folder_id, type, title, description, content, link_url, visibility)
     VALUES ($1, $2, $3, $4, $5, $6, $7, 'public')
     RETURNING id, title, type, created_at`,
    [
      ownerId,
      folderId,
      data.type,
      data.title,
      data.description || null,
      data.type === 'note' ? data.content : null,
      data.type === 'link' ? data.linkUrl : null,
    ],
  )
  await logAdmin(ownerId, `added public ${data.type}`, data.title)
  res.status(201).json({ item: result.rows[0] })
})

// admin only (see router.use above): public files of any type
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024, files: 1 }, defParamCharset: 'utf8' }).single('file')
const fileSchema = z.object({
  title: z.string().trim().max(150).optional(),
  description: z.string().trim().max(500).optional(),
  folderId: z.uuid().optional(),
})

router.post('/files', (req, res, next) => {
  upload(req, res, (err) => {
    if (err) return res.status(400).json({ message: 'Upload failed (max 10 MB, one file)' })
    next()
  })
}, async (req, res) => {
  const body = fileSchema.safeParse(req.body)
  if (!body.success || !req.file) return res.status(400).json({ message: 'Invalid input' })
  const ownerId = res.locals.userId
  const folderId = await publicFolder(ownerId, body.data.folderId)
  if (!folderId) return res.status(404).json({ message: 'Folder not found' })

  // pdf/png/jpg only when the bytes agree, since those are previewed in the browser
  const named = req.file.originalname.toLowerCase().match(/\.([a-z0-9]{1,10})$/)?.[1] ?? 'bin'
  const ext = detectType(req.file.buffer) ?? (['pdf', 'png', 'jpg'].includes(named) ? 'bin' : named)
  const title = body.data.title || titleFromName(req.file.originalname)
  const publicId = `studyvault/${randomUUID()}.${ext}`
  await uploadFile(req.file.buffer, publicId)

  try {
    const result = await pool.query(
      `INSERT INTO items (owner_id, folder_id, type, title, description, file_url, visibility, file_size)
       VALUES ($1, $2, 'file', $3, $4, $5, 'public', $6) RETURNING id, title, type, created_at`,
      [ownerId, folderId, title, body.data.description || null, publicId, req.file.size],
    )
    await logAdmin(ownerId, 'added public file', title)
    res.status(201).json({ item: result.rows[0] })
  } catch (err) {
    await deleteFile(publicId)
    throw err
  }
})

// changes are limited to public items; private ones stay with their owner
router.patch('/items/:id', async (req, res) => {
  const id = z.uuid().safeParse(req.params.id)
  const body = z.object({ title: z.string().trim().min(1).max(150).optional(), visibility: z.literal('private').optional() }).safeParse(req.body)
  if (!id.success || !body.success) return res.status(400).json({ message: 'Invalid input' })
  const r = await pool.query(
    `UPDATE items SET title = COALESCE($2, title), visibility = COALESCE($3, visibility) WHERE id = $1 AND visibility = 'public' RETURNING title`,
    [id.data, body.data.title ?? null, body.data.visibility ?? null])
  if (!r.rowCount) return res.status(404).json({ message: 'Item not found' })
  const action = body.data.visibility ? 'made item private' : 'renamed public item'
  await logAdmin(res.locals.userId, action, r.rows[0].title)
  res.status(204).end()
})

router.delete('/items/:id', async (req, res) => {
  const id = z.uuid().safeParse(req.params.id)
  if (!id.success) return res.status(400).json({ message: 'Invalid id' })
  const r = await pool.query(`DELETE FROM items WHERE id = $1 AND visibility = 'public' RETURNING type, title, file_url`, [id.data])
  if (!r.rows[0]) return res.status(404).json({ message: 'Item not found' })
  if (r.rows[0].type === 'file') await deleteFile(r.rows[0].file_url).catch(console.error)
  await logAdmin(res.locals.userId, `deleted public ${r.rows[0].type}`, r.rows[0].title)
  res.status(204).end()
})

router.patch('/users/:id', async (req, res) => {
  const id = z.uuid().safeParse(req.params.id)
  const body = z.object({ name: z.string().trim().min(2).max(60) }).safeParse(req.body)
  if (!id.success || !body.success) return res.status(400).json({ message: 'Name must be 2 to 60 characters' })
  const r = await pool.query('UPDATE users SET name = $2 WHERE id = $1 RETURNING email', [id.data, body.data.name])
  if (!r.rowCount) return res.status(404).json({ message: 'User not found' })
  await logAdmin(res.locals.userId, 'renamed user', `${r.rows[0].email} -> ${body.data.name}`)
  res.status(204).end()
})

// removes the account and everything in it atomically
router.delete('/users/:id', async (req, res) => {
  const id = z.uuid().safeParse(req.params.id)
  if (!id.success || id.data === res.locals.userId) return res.status(400).json({ message: 'You cannot delete this account' })
  const client = await pool.connect()
  let fileUrls: string[] = []
  let deletedEmail = ''
  try {
    await client.query('BEGIN')
    const files = await client.query(`SELECT file_url FROM items WHERE owner_id = $1 AND type = 'file'`, [id.data])
    fileUrls = files.rows.map((f) => f.file_url)
    await client.query(
      `UPDATE items SET star_count = GREATEST(0, star_count - 1) WHERE id IN (SELECT item_id FROM stars WHERE user_id = $1)`, [id.data])
    const deleted = await client.query('DELETE FROM users WHERE id = $1 RETURNING email', [id.data])
    if (!deleted.rowCount) {
      await client.query('ROLLBACK')
      return res.status(404).json({ message: 'User not found' })
    }
    deletedEmail = deleted.rows[0].email
    await client.query('COMMIT')
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
  await Promise.allSettled(fileUrls.map((url) => deleteFile(url)))
  await logAdmin(res.locals.userId, 'deleted user', deletedEmail)
  res.status(204).end()
})

router.delete('/feedback/:id', async (req, res) => {
  const id = z.coerce.number().int().positive().safeParse(req.params.id)
  if (!id.success) return res.status(400).json({ message: 'Invalid id' })
  const r = await pool.query('DELETE FROM feedback WHERE id = $1 RETURNING id', [id.data])
  if (!r.rowCount) return res.status(404).json({ message: 'Feedback not found' })
  await logAdmin(res.locals.userId, 'deleted feedback', `#${r.rows[0].id}`)
  res.status(204).end()
})

export default router
