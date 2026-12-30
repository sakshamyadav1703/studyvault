import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { api, signup, start, stop } from './helpers'

before(start)
after(stop)

test('has_uploaded turns on with the first item and stays on after deleting it', async () => {
  const token = await signup('new@example.com')
  const me = async () => (await api('GET', '/api/auth/me', token)).body.user.has_uploaded
  assert.equal(await me(), false)
  const made = await api('POST', '/api/items', token, { type: 'note', title: 'First', content: 'hi' })
  assert.equal(made.status, 201)
  assert.equal(await me(), true)
  const id = made.body.item?.id ?? made.body.id
  assert.ok((await api('DELETE', `/api/items/${id}`, token)).status < 300)
  assert.equal(await me(), true)
})
