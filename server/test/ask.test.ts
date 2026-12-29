import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { start, stop, api, signup, pool } from './helpers'

process.env.CLOUDINARY_URL = 'cloudinary://key:secret@demo'

// a one-page PDF holding one line of text
function makePdf(line: string) {
  const stream = `BT /F1 12 Tf 20 100 Td (${line}) Tj ET`
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]
  return `%PDF-1.4\n${objects.map((o, i) => `${i + 1} 0 obj\n${o}\nendobj\n`).join('')}trailer\n<< /Root 1 0 R >>\n%%EOF`
}

const realFetch = globalThis.fetch
let prompt = ''
before(async () => {
  await start()
  process.env.GEMINI_API_KEY = 'fake'
  // stand in for Gemini; calls to the test server go through
  globalThis.fetch = async (input, init) => {
    const url = String(input)
    if (url.includes('cloudinary.com')) return new Response(makePdf('mitochondria make ATP'))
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

test('Ask my notes reads the text inside PDFs', async () => {
  const token = await signup('c@example.com')
  const folder = (await api('POST', '/api/folders', token, { name: 'bio' })).body.folder.id
  await pool.query(
    `INSERT INTO items (owner_id, folder_id, type, title, file_url)
     SELECT owner_id, id, 'file', 'cell unit', 'studyvault/x.pdf' FROM folders WHERE id = $1`, [folder])
  const res = await api('POST', '/api/ask', token, { question: 'what makes ATP?' })
  assert.equal(res.status, 200)
  assert.ok(prompt.includes('mitochondria make ATP'))
})

test('long notes are searched in full, not just the start', async () => {
  const token = await signup('d@example.com')
  const folder = (await api('POST', '/api/folders', token, { name: 'long' })).body.folder.id
  const content = 'x '.repeat(9000) + 'the last line'
  const id = (await api('POST', '/api/items', token, { type: 'note', folderId: folder, title: 'big', content })).body.item.id
  await api('GET', '/api/smart?q=last&mode=ai', token)
  const last = await pool.query('SELECT chunk FROM item_chunks WHERE item_id = $1 ORDER BY n DESC LIMIT 1', [id])
  assert.ok(last.rows[0].chunk.endsWith('the last line'))
})
