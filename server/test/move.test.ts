import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { start, stop, api, signup } from './helpers'

before(start)
after(stop)

test('an item can move in and out of your own folders only', async () => {
  const owner = await signup('mover@example.com')
  const other = await signup('stranger@example.com')
  const mine = (await api('POST', '/api/folders', owner, { name: 'mine' })).body.folder.id
  const theirs = (await api('POST', '/api/folders', other, { name: 'theirs' })).body.folder.id
  const id = (await api('POST', '/api/items', owner, { type: 'note', title: 'loose', content: 'x' })).body.item.id

  const move = (folderId: string | null) => api('PATCH', `/api/items/${id}`, owner, { folderId })
  assert.equal((await move(mine)).body.item.folder_id, mine)
  assert.equal((await move(theirs)).status, 404)
  // other edits leave the folder alone
  assert.equal((await api('PATCH', `/api/items/${id}`, owner, { title: 'renamed' })).body.item.folder_id, mine)
  assert.equal((await move(null)).body.item.folder_id, null)
})
