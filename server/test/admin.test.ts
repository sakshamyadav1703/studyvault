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

test('admin changes work on public items only, and only for the admin', async () => {
  const login = async (email: string) => (await api('POST', '/api/auth/login', undefined, { email, password: 'password123' })).body.token
  const admin = await login('admin@example.com')
  const user = await login('user@example.com')
  const { folders } = (await api('GET', '/api/folders', user)).body
  const make = async (visibility: string) => (await api('POST', '/api/items', user,
    { type: 'note', folderId: folders[0].id, title: visibility, content: 'x', visibility })).body.item.id
  const hidden = await make('private')
  const open = await make('public')

  assert.equal((await api('DELETE', `/api/admin/items/${open}`, user)).status, 404)
  assert.equal((await api('DELETE', `/api/admin/items/${hidden}`, admin)).status, 404)
  assert.equal((await api('DELETE', `/api/admin/items/${open}`, admin)).status, 204)

  const { users } = (await api('GET', '/api/admin', admin)).body
  const id = (email: string) => users.find((u: { email: string }) => u.email === email).id
  assert.equal((await api('DELETE', `/api/admin/users/${id('admin@example.com')}`, admin)).status, 400)
  assert.equal((await api('DELETE', `/api/admin/users/${id('user@example.com')}`, admin)).status, 204)
  assert.equal((await api('GET', '/api/auth/me', user)).status, 401)
})
