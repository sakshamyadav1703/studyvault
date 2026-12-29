import type { Pool, PoolClient } from 'pg'

const MB = 1024 * 1024
export const USER_LIMIT = 50 * MB
export const APP_LIMIT = 15 * 1024 * MB

// null if the file fits, otherwise the message for the user. The admin has no limit.
export async function quotaError(db: Pool | PoolClient, userId: string, size: number): Promise<string | null> {
  const admin = process.env.ADMIN_EMAIL?.trim().toLowerCase() ?? ''
  const { rows } = await db.query(
    `SELECT
       EXISTS (SELECT 1 FROM users WHERE id = $1 AND email = $2 AND email_verified) AS admin,
       (SELECT coalesce(sum(file_size), 0) FROM items WHERE owner_id = $1)::float8 AS mine,
       (SELECT coalesce(sum(file_size), 0) FROM items)::float8 AS total`,
    [userId, admin],
  )
  const { admin: isAdmin, mine, total } = rows[0]
  if (isAdmin) return null
  if (mine + size > USER_LIMIT) return 'Storage full: you can store up to 50 MB of files. Delete some to upload more.'
  if (total + size > APP_LIMIT) return 'StudyVault storage is full right now. Please try again later.'
  return null
}
