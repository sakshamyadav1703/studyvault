import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { start, stop, api, signup, pool } from './helpers'

before(start)
after(stop)

test('moving a public item into a private folder makes it private', async () => {
  const token = await signup('move@example.com')
  const folder = (await api('POST', '/api/folders', token, { name: 'secret' })).body.folder.id
  const id = (await api('POST', '/api/items', token, { type: 'note', title: 'n', content: 'x', visibility: 'public' })).body.item.id
  const res = await api('PATCH', `/api/items/${id}`, token, { folderId: folder })
  assert.equal(res.body.item.visibility, 'private')
})

test('notes and links stop at the limit', async () => {
  const token = await signup('many@example.com')
  await pool.query(`INSERT INTO items (owner_id, type, title) SELECT id, 'note', 'n'
    FROM users, generate_series(1, 1000) WHERE email = 'many@example.com'`)
  const res = await api('POST', '/api/items', token, { type: 'note', title: 'extra', content: 'x' })
  assert.equal(res.status, 413)
})

test('only other people can report a public item', async () => {
  const owner = await signup('author@example.com')
  const reader = await signup('reader@example.com')
  const id = (await api('POST', '/api/items', owner, { type: 'note', title: 'spam', content: 'x', visibility: 'public' })).body.item.id
  const report = (token: string) => api('POST', `/api/items/${id}/report`, token, { reason: 'this is spam' })
  assert.equal((await report(owner)).status, 404)
  assert.equal((await report(reader)).status, 201)
  assert.equal((await pool.query(`SELECT 1 FROM feedback WHERE message LIKE 'REPORT%'`)).rowCount, 1)
})

test('a user can delete their own account, only with the right email', async () => {
  const token = await signup('leaving@example.com')
  await api('POST', '/api/items', token, { type: 'note', title: 'mine', content: 'x' })
  assert.equal((await api('DELETE', '/api/profile', token, { email: 'wrong@example.com' })).status, 400)
  assert.equal((await api('DELETE', '/api/profile', token, { email: 'leaving@example.com' })).status, 204)
  assert.equal((await api('GET', '/api/auth/me', token)).status, 401)
})

test('public search marks your own items', async () => {
  const token = await signup('owns@example.com')
  await api('POST', '/api/items', token, { type: 'note', title: 'ownedmarker', content: 'x', visibility: 'public' })
  const mine = async (t?: string) => (await api('GET', '/api/search?q=ownedmarker', t)).body.items[0].mine
  assert.equal(await mine(token), true)
  assert.equal(await mine(), false)
})
