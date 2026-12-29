import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { start, stop, api, signup, pool } from './helpers'

let owner: string, other: string
let folderId: string, noteId: string, fileId: string

before(async () => {
  await start()
  owner = await signup('owner@example.com')
  other = await signup('other@example.com')
  folderId = (await api('POST', '/api/folders', owner, { name: 'zebrafolder' })).body.folder.id
  noteId = (await api('POST', '/api/items', owner, { type: 'note', folderId, title: 'zebra note', content: 'zebra secret' })).body.item.id
  // inserted directly, so the test needs no Cloudinary account
  const file = await pool.query(
    `INSERT INTO items (owner_id, folder_id, type, title, file_url)
     SELECT owner_id, id, 'file', 'zebra file', 'studyvault/x.pdf' FROM folders WHERE id = $1 RETURNING id`, [folderId])
  fileId = file.rows[0].id
})
after(stop)

// every place where one person can see another person's items
async function visibleTo(token?: string) {
  const handle = (await api('GET', '/api/profile', owner)).body.profile.handle
  const search = await api('GET', '/api/search?q=zebra', token)
  const profile = await api('GET', `/api/profile/u/${handle}`, token)
  return [...search.body.items, ...profile.body.items]
}

test('private items are hidden from guests and other users', async () => {
  assert.deepEqual(await visibleTo(), [])
  assert.deepEqual(await visibleTo(other), [])
  for (const path of ['/api/items/mine?q=zebra', '/api/smart?q=zebra']) {
    assert.deepEqual((await api('GET', path, other)).body.items, [])
  }
  assert.deepEqual((await api('GET', `/api/items?folderId=${folderId}`, other)).body.items, [])
})

test('private files cannot be downloaded or previewed by others', async () => {
  for (const token of [undefined, other]) {
    assert.equal((await api('GET', `/api/files/${fileId}`, token)).status, 404)
    assert.equal((await api('GET', `/api/files/${fileId}/view`, token)).status, 404)
  }
})

test('another user cannot read, change or add to private things', async () => {
  const attempts: [string, string, unknown?][] = [
    ['GET', `/api/folders/${folderId}`],
    ['PATCH', `/api/folders/${folderId}`, { visibility: 'public' }],
    ['DELETE', `/api/folders/${folderId}`],
    ['PATCH', `/api/items/${noteId}`, { visibility: 'public' }],
    ['DELETE', `/api/items/${noteId}`],
    ['PUT', `/api/items/${noteId}/tags`, { tags: ['x'] }],
    ['PUT', `/api/items/${noteId}/star`],
    ['POST', '/api/items', { type: 'note', folderId, title: 'x', content: 'x' }],
    ['POST', '/api/folders', { name: 'x', parentId: folderId }],
  ]
  for (const [method, path, body] of attempts) {
    assert.equal((await api(method, path, other, body)).status, 404, `${method} ${path}`)
  }
  assert.deepEqual(await visibleTo(other), [])
})

test('making a folder private again hides everything in it, including starred items', async () => {
  const sub = (await api('POST', '/api/folders', owner, { name: 'sub', parentId: folderId })).body.folder.id
  await api('POST', '/api/items', owner, { type: 'note', folderId: sub, title: 'zebra deep', content: 'x' })

  await api('PATCH', `/api/folders/${folderId}`, owner, { visibility: 'public' })
  assert.ok((await visibleTo()).length > 0)
  assert.equal((await api('PUT', `/api/items/${noteId}/star`, other)).status, 200)

  await api('PATCH', `/api/folders/${folderId}`, owner, { visibility: 'private' })
  assert.deepEqual(await visibleTo(other), [])
  assert.deepEqual((await api('GET', '/api/profile', other)).body.starred, [])
})

test('public search matches titles, text, tags and public folder names', async () => {
  const top = (await api('POST', '/api/folders', owner, { name: 'quokka unit' })).body.folder.id
  const sub = (await api('POST', '/api/folders', owner, { name: 'inner', parentId: top })).body.folder.id
  const id = (await api('POST', '/api/items', owner, { type: 'note', folderId: sub, title: 'walrus', content: 'narwhal facts' })).body.item.id
  await api('PUT', `/api/items/${id}/tags`, owner, { tags: ['axolotl'] })
  await api('PATCH', `/api/folders/${top}`, owner, { visibility: 'public' })

  for (const q of ['alru', 'rwha', 'xolot', 'quokk', '']) {
    const res = await api('GET', `/api/search?q=${q}`)
    assert.ok(res.body.items.some((i: { id: string }) => i.id === id), `query "${q}"`)
  }
})
