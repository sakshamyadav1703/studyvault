import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { start, stop, api, signup } from './helpers'

let token: string
before(async () => {
  await start()
  token = await signup('asha@example.com')
})
after(stop)

// sends a request as if it came from the given address, through one proxy
async function from(ip: string, path: string, body: unknown, auth?: string) {
  const original = globalThis.fetch
  globalThis.fetch = (input, init) =>
    original(input, { ...init, headers: { ...init?.headers, 'x-forwarded-for': ip } })
  try {
    return (await api('POST', path, auth, body)).status
  } finally {
    globalThis.fetch = original
  }
}

test('changing the Authorization header does not reset the AI limit', async () => {
  const statuses = []
  for (let i = 0; i < 6; i++) {
    statuses.push((await api('POST', '/api/ask', `${token} x${i}`, { question: 'hi' })).status)
  }
  assert.equal(statuses[5], 429)
})

test('wrong passwords from one address do not lock the owner out elsewhere', async () => {
  const login = (ip: string, password: string) =>
    from(ip, '/api/auth/login', { email: 'asha@example.com', password })
  for (let i = 0; i < 10; i++) await login('203.0.113.1', 'wrong-password')
  assert.equal(await login('203.0.113.1', 'password123'), 429)
  assert.equal(await login('203.0.113.2', 'password123'), 200)
})

test('one address cannot try unlimited emails', async () => {
  const statuses = []
  for (let i = 0; i < 51; i++) {
    statuses.push(await from('203.0.113.3', '/api/auth/login', { email: `u${i}@example.com`, password: 'wrong-password' }))
  }
  assert.equal(statuses[49], 401)
  assert.equal(statuses[50], 429)
})

test('signup and feedback limits are per address', async () => {
  for (const [path, limit] of [['/api/auth/signup', 20], ['/api/feedback', 5]] as const) {
    for (let i = 0; i < limit; i++) await from('203.0.113.4', path, {})
    assert.equal(await from('203.0.113.4', path, {}), 429, path)
    assert.equal(await from('203.0.113.5', path, {}), 400, path)
  }
})
