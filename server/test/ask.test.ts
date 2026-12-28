import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { start, stop, api, signup } from './helpers'

const realFetch = globalThis.fetch
let prompt = ''
before(async () => {
  await start()
  process.env.GEMINI_API_KEY = 'fake'
  // stand in for Gemini; calls to the test server go through
  globalThis.fetch = async (input, init) => {
    const url = String(input)
    if (!url.includes('googleapis.com')) return realFetch(input, init)
    const body = JSON.parse(String(init!.body))
    if (url.includes('batchEmbed')) {
      return Response.json({ embeddings: body.requests.map(() => ({ values: Array(768).fill(1) })) })
    }
    prompt = body.contents[0].parts[0].text
    return Response.json({ candidates: [{ content: { parts: [{ text: 'Answer [1]' }] } }] })
  }
})
after(async () => { globalThis.fetch = realFetch; await stop() })

test('Ask my notes only ever uses your own notes', async () => {
  for (const [email, secret] of [['a@example.com', 'mine-alpha'], ['b@example.com', 'theirs-beta']]) {
    const token = await signup(email)
    const folder = (await api('POST', '/api/folders', token, { name: 'f' })).body.folder.id
    await api('POST', '/api/items', token, { type: 'note', folderId: folder, title: secret, content: secret, visibility: 'public' })
  }
  const login = await api('POST', '/api/auth/login', undefined, { email: 'a@example.com', password: 'password123' })
  const res = await api('POST', '/api/ask', login.body.token, { question: 'what is beta?' })
  assert.equal(res.status, 200)
  assert.deepEqual(res.body.sources.map((s: { title: string }) => s.title), ['mine-alpha'])
  assert.ok(!prompt.includes('theirs-beta'))
})
