import { Router } from 'express'
import { z } from 'zod'
import { pool } from '../db'
import { requireAuth } from '../middleware/auth'
import { deleteFile } from '../lib/cloudinary'
import { createLimiter, reportLimiter } from '../middleware/limits'


const router = Router()
router.use(requireAuth)

const title = z.string().trim().min(1).max(150)
const description = z.string().trim().max(500)
const content = z.string().max(20000)
const linkUrl = z.url({ protocol: /^https?$/ })
const visibility = z.enum(['private', 'public'])

const base = {
  folderId: z.uuid().optional(),
  title,
  description: description.optional(),
  visibility: visibility.default('private'),
}
const createSchema = z.discriminatedUnion('type', [
  z.object({ ...base, type: z.literal('note'), content }),
  z.object({ ...base, type: z.literal('link'), linkUrl }),
])
const updateSchema = z.object({
  folderId: z.uuid().nullable().optional(), // null takes the item out of its folder
  title: title.optional(),
  description: description.optional(),
  content: content.optional(),
  linkUrl: linkUrl.optional(),
  visibility: visibility.optional(),
})
const listSchema = z.object({
  folderId: z.uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
})
const idSchema = z.uuid()

const COLUMNS = `id, folder_id, type, title, description, content, link_url,
  visibility, star_count, created_at,
  ARRAY(SELECT t.name FROM item_tags it JOIN tags t ON t.id = it.tag_id WHERE it.item_id = items.id ORDER BY t.name) AS tags`

// files are limited by the storage quota, notes and links by count
export const ENTRY_LIMIT = 1000

router.post('/', createLimiter, async (req, res) => {
  const body = createSchema.safeParse(req.body)
  if (!body.success) return res.status(400).json({ message: 'Invalid input' })
  const item = body.data

  const { rows: [mine] } = await pool.query(
    `SELECT count(*)::int AS entries,
       EXISTS (SELECT 1 FROM users WHERE id = $1 AND email = $2 AND email_verified) AS admin
     FROM items WHERE owner_id = $1 AND type <> 'file'`,
    [res.locals.userId, process.env.ADMIN_EMAIL?.trim().toLowerCase() ?? ''],
  )
  if (!mine.admin && mine.entries >= ENTRY_LIMIT) {
    return res.status(413).json({ message: `You can keep up to ${ENTRY_LIMIT} notes and links. Delete some to add more.` })
  }

  const result = await pool.query(
    `INSERT INTO items (owner_id, folder_id, type, title, description, content, link_url, visibility)
     SELECT $1::uuid, $2::uuid, $3::text, $4::text, $5::text, $6::text, $7::text, $8::text
     WHERE $2::uuid IS NULL OR EXISTS (SELECT 1 FROM folders WHERE id = $2::uuid AND owner_id = $1::uuid)
     RETURNING ${COLUMNS}`,
    [
      res.locals.userId,
      item.folderId ?? null,
      item.type,
      item.title,
      item.description ?? null,
      item.type === 'note' ? item.content : null,
      item.type === 'link' ? item.linkUrl : null,
      item.visibility,
    ],
  )
  if (!result.rows[0]) return res.status(404).json({ message: 'Folder not found' })
  res.status(201).json({ item: result.rows[0] })
})

router.get('/', async (req, res) => {
  const query = listSchema.safeParse(req.query)
  if (!query.success) return res.status(400).json({ message: 'Invalid query' })
  const { folderId, page, limit } = query.data

  const result = await pool.query(
    `SELECT ${COLUMNS} FROM items
     WHERE owner_id = $1 AND folder_id IS NOT DISTINCT FROM $2::uuid
     ORDER BY created_at DESC, id
     LIMIT $3 OFFSET $4`,
    [res.locals.userId, folderId ?? null, limit, (page - 1) * limit],
  )
  res.json({ items: result.rows, page, limit })
})

// MY LIBRARY: search within the user's own items (private + public) with optional pagination
router.get('/mine', async (req, res) => {
  const query = z.object({
    q: z.string().trim().max(100).default(''),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(500).default(500),
  }).safeParse(req.query)
  if (!query.success) return res.status(400).json({ message: 'Invalid query' })
  const { q, page, limit } = query.data
  const pattern = `%${q.replace(/[\\%_]/g, '\\$&')}%`

  const result = await pool.query(
    `SELECT i.id, i.type, i.title, i.description, i.content, i.link_url, i.visibility,
            i.folder_id, f.name AS folder_name,
            ARRAY(SELECT t.name FROM item_tags it JOIN tags t ON t.id = it.tag_id WHERE it.item_id = i.id ORDER BY t.name) AS tags
     FROM items i
     LEFT JOIN folders f ON f.id = i.folder_id
     WHERE i.owner_id = $1
       AND (i.title ILIKE $2 OR i.description ILIKE $2 OR i.content ILIKE $2 OR f.name ILIKE $2
            OR EXISTS (SELECT 1 FROM item_tags it JOIN tags t ON t.id = it.tag_id
                       WHERE it.item_id = i.id AND t.name ILIKE $2))
     ORDER BY i.created_at DESC, i.id
     LIMIT $3 OFFSET $4`,
    [res.locals.userId, pattern, limit, (page - 1) * limit],
  )
  res.json({ items: result.rows, page, limit })
})

// TAGS: replace all tags on an item owned by the user
router.put('/:id/tags', async (req, res) => {
  const id = idSchema.safeParse(req.params.id)
  const body = z.object({ tags: z.array(z.string().trim().toLowerCase().min(1).max(30)).max(8) }).safeParse(req.body)
  if (!id.success || !body.success) return res.status(400).json({ message: 'Tags: max 8, 30 characters each' })

  const own = await pool.query('SELECT 1 FROM items WHERE id = $1 AND owner_id = $2', [id.data, res.locals.userId])
  if (!own.rowCount) return res.status(404).json({ message: 'Item not found' })

  const tags = [...new Set(body.data.tags.map((t) => t.replace(/^#+/, '')).filter(Boolean))]
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    if (tags.length) {
      await client.query('INSERT INTO tags (name) SELECT unnest($1::text[]) ON CONFLICT (name) DO NOTHING', [tags])
    }
    await client.query('DELETE FROM item_tags WHERE item_id = $1', [id.data])
    if (tags.length) {
      await client.query('INSERT INTO item_tags (item_id, tag_id) SELECT $1, id FROM tags WHERE name = ANY($2::text[])', [id.data, tags])
    }
    await client.query('COMMIT')
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
  res.json({ tags })
})

router.patch('/:id', async (req, res) => {
  const id = idSchema.safeParse(req.params.id)
  const body = updateSchema.safeParse(req.body)
  if (!id.success || !body.success) return res.status(400).json({ message: 'Invalid input' })
  const changes = body.data

  const result = await pool.query(
    `UPDATE items SET
       title = COALESCE($1::text, title),
       description = COALESCE($2::text, description),
       content = CASE WHEN type = 'note' THEN COALESCE($3::text, content) END,
       link_url = CASE WHEN type = 'link' THEN COALESCE($4::text, link_url) END,
       -- moving into a private folder makes the item private
       visibility = COALESCE($5::text,
         CASE WHEN EXISTS (SELECT 1 FROM folders WHERE id = $9::uuid AND visibility = 'private') THEN 'private' END,
         visibility),
       folder_id = CASE WHEN $8::boolean THEN $9::uuid ELSE folder_id END
     WHERE id = $6 AND owner_id = $7
       AND ($9::uuid IS NULL OR EXISTS (SELECT 1 FROM folders WHERE id = $9::uuid AND owner_id = $7))
     RETURNING ${COLUMNS}`,
    [
      changes.title ?? null,
      changes.description ?? null,
      changes.content ?? null,
      changes.linkUrl ?? null,
      changes.visibility ?? null,
      id.data,
      res.locals.userId,
      changes.folderId !== undefined,
      changes.folderId ?? null,
    ],
  )
  if (!result.rows[0]) return res.status(404).json({ message: 'Item or folder not found' })
  res.json({ item: result.rows[0] })
})

router.delete('/:id', async (req, res) => {
  const id = idSchema.safeParse(req.params.id)
  if (!id.success) return res.status(400).json({ message: 'Invalid id' })

  const result = await pool.query(
    'DELETE FROM items WHERE id = $1 AND owner_id = $2 RETURNING type, file_url',
    [id.data, res.locals.userId],
  )
  const item = result.rows[0]
  if (!item) return res.status(404).json({ message: 'Item not found' })
  if (item.type === 'file') await deleteFile(item.file_url)
  res.status(204).end()
})

// Reports land in the admin's feedback list
router.post('/:id/report', reportLimiter, async (req, res) => {
  const id = idSchema.safeParse(req.params.id)
  const body = z.object({ reason: z.string().trim().min(5).max(500) }).safeParse(req.body)
  if (!id.success || !body.success) return res.status(400).json({ message: 'Write a reason of 5 to 500 characters' })

  const result = await pool.query(
    `INSERT INTO feedback (message, email)
     SELECT 'REPORT on "' || i.title || '" (item ' || i.id || '): ' || $3::text, u.email
     FROM items i JOIN users u ON u.id = $2::uuid
     WHERE i.id = $1::uuid AND i.visibility = 'public' AND i.owner_id <> $2::uuid`,
    [id.data, res.locals.userId, body.data.reason],
  )
  if (!result.rowCount) return res.status(404).json({ message: 'Item not found' })
  res.status(201).json({ message: 'Thanks, the report was sent.' })
})

// Add star: one star per user per item
router.put('/:id/star', async (req, res) => {
  const id = idSchema.safeParse(req.params.id)
  if (!id.success) return res.status(400).json({ message: 'Invalid id' })

  const result = await pool.query(
    `WITH target AS (
       SELECT id FROM items WHERE id = $1 AND (visibility = 'public' OR owner_id = $2)
     ), added AS (
       INSERT INTO stars (user_id, item_id) SELECT $2, id FROM target
       ON CONFLICT DO NOTHING
       RETURNING item_id
     )
     UPDATE items SET star_count = star_count + (SELECT count(*) FROM added)
     WHERE id IN (SELECT id FROM target)
     RETURNING star_count`,
    [id.data, res.locals.userId],
  )
  if (!result.rows[0]) return res.status(404).json({ message: 'Item not found' })
  res.json({ starred: true, starCount: result.rows[0].star_count })
})

// Remove star
router.delete('/:id/star', async (req, res) => {
  const id = idSchema.safeParse(req.params.id)
  if (!id.success) return res.status(400).json({ message: 'Invalid id' })

  const result = await pool.query(
    `WITH removed AS (
       DELETE FROM stars WHERE item_id = $1 AND user_id = $2 RETURNING item_id
     )
     UPDATE items SET star_count = star_count - (SELECT count(*) FROM removed)
     WHERE id = $1
       AND (visibility = 'public' OR owner_id = $2 OR EXISTS (SELECT 1 FROM removed))
     RETURNING star_count`,
    [id.data, res.locals.userId],
  )
  if (!result.rows[0]) return res.status(404).json({ message: 'Item not found' })
  res.json({ starred: false, starCount: result.rows[0].star_count })
})

export default router

