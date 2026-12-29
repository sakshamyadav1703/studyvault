import { pool } from '../db'
import { deleteFile } from './cloudinary'

// removes the account and everything in it; returns the email, or null if there was no such user
export async function deleteUser(id: string): Promise<string | null> {
  const client = await pool.connect()
  let fileUrls: string[] = []
  let email: string
  try {
    await client.query('BEGIN')
    const files = await client.query(`SELECT file_url FROM items WHERE owner_id = $1 AND type = 'file'`, [id])
    fileUrls = files.rows.map((f) => f.file_url)
    await client.query(
      `UPDATE items SET star_count = GREATEST(0, star_count - 1) WHERE id IN (SELECT item_id FROM stars WHERE user_id = $1)`, [id])
    const deleted = await client.query('DELETE FROM users WHERE id = $1 RETURNING email', [id])
    if (!deleted.rowCount) {
      await client.query('ROLLBACK')
      return null
    }
    email = deleted.rows[0].email
    await client.query('COMMIT')
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
  await Promise.allSettled(fileUrls.map((url) => deleteFile(url)))
  return email
}
