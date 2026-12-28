import { Router } from 'express'
import { z } from 'zod'
import { pool } from '../db'
import { requireAuth } from '../middleware/auth'
import { deleteFile } from '../lib/cloudinary'

const router = Router()
router.use(requireAuth) // All routes in this file require authentication

const name = z.string().trim().min(1).max(100)
const visibility = z.enum(['private', 'public'])

const createSchema = z.object({ name, parentId: z.uuid().optional() })
const updateSchema = z.object({ name: name.optional(), visibility: visibility.optional() })
const listSchema = z.object({
  parentId: z.uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
})
const idSchema = z.uuid()

// CREATE: if parentId is provided, it must belong to the user
router.post('/', async (req, res) => {
  const body = createSchema.safeParse(req.body)
  if (!body.success) return res.status(400).json({ message: 'Invalid input' })

  const result = await pool.query(
    `INSERT INTO folders (owner_id, parent_id, name, visibility)
     SELECT $1::uuid, $2::uuid, $3::text,
       COALESCE((SELECT visibility FROM folders WHERE id = $2::uuid AND owner_id = $1::uuid), 'private')
     WHERE $2::uuid IS NULL
        OR EXISTS (SELECT 1 FROM folders WHERE id = $2::uuid AND owner_id = $1::uuid)
     RETURNING *`,
    [res.locals.userId, body.data.parentId ?? null, body.data.name],
  )
  if (!result.rows[0]) return res.status(404).json({ message: 'Parent folder not found' })
  res.status(201).json({ folder: result.rows[0] })
})

// LIST: returns top-level folders when parentId is omitted
router.get('/', async (req, res) => {
  const query = listSchema.safeParse(req.query)
  if (!query.success) return res.status(400).json({ message: 'Invalid query' })
  const { parentId, page, limit } = query.data

  const result = await pool.query(
    `SELECT folders.*, (SELECT count(*)::int FROM items WHERE folder_id = folders.id) AS item_count
     FROM folders
     WHERE owner_id = $1 AND parent_id IS NOT DISTINCT FROM $2::uuid
     ORDER BY created_at DESC, id
     LIMIT $3 OFFSET $4`,
    [res.locals.userId, parentId ?? null, limit, (page - 1) * limit],
  )
  res.json({ folders: result.rows, page, limit })
})

// ALL: every folder with its full path (for dropdowns)
router.get('/all', async (_req, res) => {
  const result = await pool.query(
    `WITH RECURSIVE tree AS (
       SELECT id, name::text AS name, visibility FROM folders WHERE owner_id = $1 AND parent_id IS NULL
       UNION ALL
       SELECT f.id, t.name || ' / ' || f.name, f.visibility FROM folders f JOIN tree t ON f.parent_id = t.id
     )
     SELECT id, name, visibility FROM tree ORDER BY name`,
    [res.locals.userId],
  )
  res.json({ folders: result.rows })
})

router.get('/:id', async (req, res) => {
  const id = idSchema.safeParse(req.params.id)
  if (!id.success) return res.status(400).json({ message: 'Invalid id' })
  const result = await pool.query(
    'SELECT id, name, visibility FROM folders WHERE id = $1 AND owner_id = $2',
    [id.data, res.locals.userId],
  )
  if (!result.rows[0]) return res.status(404).json({ message: 'Folder not found' })
  const parents = await pool.query(
    `WITH RECURSIVE up AS (
       SELECT id, parent_id, name, 0 AS depth FROM folders WHERE id = $1 AND owner_id = $2
       UNION ALL
       SELECT f.id, f.parent_id, f.name, up.depth + 1 FROM folders f JOIN up ON f.id = up.parent_id
     )
     SELECT id, name FROM up WHERE depth > 0 ORDER BY depth DESC`,
    [id.data, res.locals.userId],
  )
  res.json({ folder: { ...result.rows[0], parents: parents.rows } })
})

// UPDATE: visibility changes cascade to subfolders and items
router.patch('/:id', async (req, res) => {
  const id = idSchema.safeParse(req.params.id)
  const body = updateSchema.safeParse(req.body)
  if (!id.success || !body.success) return res.status(400).json({ message: 'Invalid input' })

  const result = await pool.query(
    `WITH RECURSIVE tree AS (
       SELECT id FROM folders WHERE id = $3 AND owner_id = $4
       UNION ALL
       SELECT f.id FROM folders f JOIN tree t ON f.parent_id = t.id
     ), folder AS (
       UPDATE folders
       SET name = COALESCE($1::text, name), visibility = COALESCE($2::text, visibility)
       WHERE id = $3 AND owner_id = $4
       RETURNING *
     ), sub_folders AS (
       UPDATE folders SET visibility = $2::text
       WHERE $2::text IS NOT NULL AND id <> $3 AND id IN (SELECT id FROM tree)
     ), updated_items AS (
       UPDATE items SET visibility = $2::text
       WHERE $2::text IS NOT NULL AND folder_id IN (SELECT id FROM tree)
     )
     SELECT * FROM folder`,
    [body.data.name ?? null, body.data.visibility ?? null, id.data, res.locals.userId],
  )
  if (!result.rows[0]) return res.status(404).json({ message: 'Folder not found' })
  res.json({ folder: result.rows[0] })
})

// DELETE: cascades to nested subfolders and items
router.delete('/:id', async (req, res) => {
  const id = idSchema.safeParse(req.params.id)
  if (!id.success) return res.status(400).json({ message: 'Invalid id' })

  // Collect file URLs from this folder and all descendants before deleting
  const files = await pool.query(
    `WITH RECURSIVE tree AS (
       SELECT id FROM folders WHERE id = $1 AND owner_id = $2
       UNION ALL
       SELECT f.id FROM folders f JOIN tree t ON f.parent_id = t.id
     )
     SELECT file_url FROM items
     WHERE type = 'file' AND folder_id IN (SELECT id FROM tree)`,
    [id.data, res.locals.userId],
  )

  const result = await pool.query('DELETE FROM folders WHERE id = $1 AND owner_id = $2', [
    id.data,
    res.locals.userId,
  ])
  if (!result.rowCount) return res.status(404).json({ message: 'Folder not found' })
  // Remove files from Cloudinary after deleting database rows
  await Promise.allSettled(files.rows.map((f) => deleteFile(f.file_url)))
  res.status(204).end()
})

export default router