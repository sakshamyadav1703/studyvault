import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { start, stop, api, signup } from './helpers'

before(async () => {
  await start()
  process.env.ADMIN_EMAIL = 'admin@example.com'
})
after(stop)

test('only the admin can open the admin data, and private titles stay hidden', async () => {
  const admin = await signup('admin@example.com')
  const user = await signup('user@example.com')
  const folder = (await api('POST', '/api/folders', user, { name: 'f' })).body.folder.id
  await api('POST', '/api/items', user, { type: 'note', folderId: folder, title: 'my-secret', content: 'x' })

  assert.equal((await api('GET', '/api/admin')).status, 401)
  assert.equal((await api('GET', '/api/admin', user)).status, 404)
  const res = await api('GET', '/api/admin', admin)
  assert.equal(res.status, 200)
  assert.equal(res.body.totals.users, 2)
  assert.equal(res.body.totals.activeToday, 2)
  assert.ok(!JSON.stringify(res.body).includes('my-secret'))
})
