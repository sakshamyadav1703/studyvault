import { Router } from 'express'
import { z } from 'zod'
import { pool } from '../db'
import { requireAuth } from '../middleware/auth'
import { deleteFile } from '../lib/cloudinary'

const router = Router()
router.use(requireAuth)

const title = z.string().trim().min(1).max(150)
const description = z.string().trim().max(500)
const content = z.string().max(20000)
const linkUrl = z.url({ protocol: /^https?$/ }) // sirf http/https links
const visibility = z.enum(['private', 'public'])

const base = {
  folderId: z.uuid(),
  title,
  description: description.optional(),
  visibility: visibility.default('private'),
}
// type ke hisaab se alag rules: note ko content chahiye, link ko URL
const createSchema = z.discriminatedUnion('type', [
  z.object({ ...base, type: z.literal('note'), content }),
  z.object({ ...base, type: z.literal('link'), linkUrl }),
])
const updateSchema = z.object({
  title: title.optional(),
  description: description.optional(),
  content: content.optional(),
  linkUrl: linkUrl.optional(),
  visibility: visibility.optional(),
})
const listSchema = z.object({
  folderId: z.uuid(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
})
const idSchema = z.uuid()

const COLUMNS = `id, folder_id, type, title, description, content, link_url,
  visibility, star_count, created_at`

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

router.get('/', async (req, res) => {
  const query = listSchema.safeParse(req.query)
  if (!query.success) return res.status(400).json({ message: 'Invalid query' })
  const { folderId, page, limit } = query.data

  const result = await pool.query(
    `SELECT ${COLUMNS} FROM items
     WHERE owner_id = $1 AND folder_id = $2
     ORDER BY created_at DESC, id
     LIMIT $3 OFFSET $4`,
    [res.locals.userId, folderId, limit, (page - 1) * limit],
  )
  res.json({ items: result.rows, page, limit })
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
       visibility = COALESCE($5::text, visibility)
     WHERE id = $6 AND owner_id = $7 AND type IN ('note', 'link')
     RETURNING ${COLUMNS}`,
    [
      changes.title ?? null,
      changes.description ?? null,
      changes.content ?? null,
      changes.linkUrl ?? null,
      changes.visibility ?? null,
      id.data,
      res.locals.userId,
    ],
  )
  if (!result.rows[0]) return res.status(404).json({ message: 'Item not found' })
  res.json({ item: result.rows[0] })
})

router.delete('/:id', async (req, res) => {
  const id = idSchema.safeParse(req.params.id)
  if (!id.success) return res.status(400).json({ message: 'Invalid id' })

  const result = await pool.query('DELETE FROM items WHERE id = $1 AND owner_id = $2', [
    id.data,
    res.locals.userId,
  ])
  if (!result.rowCount) return res.status(404).json({ message: 'Item not found' })
  res.status(204).end()
})

export default router