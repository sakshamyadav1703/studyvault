import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { start, stop, api, signup, pool } from './helpers'
import { quotaError, USER_LIMIT } from '../src/lib/quota'

let userId: string

before(async () => {
  await start()
  const token = await signup('quota@example.com')
  userId = (await api('GET', '/api/auth/me', token)).body.user.id
  await pool.query(
    `INSERT INTO items (owner_id, type, title, file_url, file_size) VALUES ($1, 'file', 'big', 'studyvault/x.pdf', $2)`,
    [userId, USER_LIMIT - 100])
})
after(stop)

test('a user cannot go over their storage quota', async () => {
  assert.equal(await quotaError(pool, userId, 100), null)
  assert.match((await quotaError(pool, userId, 101))!, /Storage full/)
})

test('the admin has no quota', async () => {
  process.env.ADMIN_EMAIL = 'quota@example.com'
  assert.equal(await quotaError(pool, userId, USER_LIMIT), null)
})
