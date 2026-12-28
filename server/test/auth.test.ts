import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import jwt from 'jsonwebtoken'
import { start, stop, api, signup, pool } from './helpers'

before(async () => {
  await start()
  await signup('asha@example.com')
})
after(stop)

const login = (email: string, password: string) =>
  api('POST', '/api/auth/login', undefined, { email, password })

test('login returns a working token, ignoring email case', async () => {
  const res = await login(' Asha@Example.com ', 'password123')
  assert.equal(res.status, 200)
  const me = await api('GET', '/api/auth/me', res.body.token)
  assert.equal(me.body.user.email, 'asha@example.com')
})

test('wrong password and unknown email give the same answer', async () => {
  const wrong = await login('asha@example.com', 'wrong-password')
  const unknown = await login('nobody@example.com', 'password123')
  assert.equal(wrong.status, 401)
  assert.deepEqual(unknown, wrong)
})

test('the same email cannot sign up twice', async () => {
  const res = await api('POST', '/api/auth/signup', undefined, { name: 'Copy', email: 'asha@example.com', password: 'password123' })
  assert.equal(res.status, 409)
})

test('missing, forged and expired tokens are rejected', async () => {
  const { rows } = await pool.query('SELECT id FROM users LIMIT 1')
  const forged = jwt.sign({ userId: rows[0].id }, 'another-secret')
  const expired = jwt.sign({ userId: rows[0].id, exp: 1 }, 'test-secret')
  for (const token of [undefined, forged, expired]) {
    assert.equal((await api('GET', '/api/auth/me', token)).status, 401)
  }
})

test('a password reset ends old sessions and works only once', async () => {
  await signup('ravi@example.com')
  const { rows } = await pool.query(`SELECT id FROM users WHERE email = 'ravi@example.com'`)
  const oldToken = jwt.sign({ userId: rows[0].id, iat: Math.floor(Date.now() / 1000) - 60 }, 'test-secret')
  const reset = 'a'.repeat(64)
  await pool.query(`UPDATE users SET reset_token_hash = $1, reset_expires = now() + interval '5 minutes' WHERE id = $2`,
    [createHash('sha256').update(reset).digest('hex'), rows[0].id])

  const body = { token: reset, password: 'new-password' }
  assert.equal((await api('POST', '/api/auth/reset', undefined, body)).status, 200)
  assert.equal((await api('POST', '/api/auth/reset', undefined, body)).status, 400)
  assert.equal((await api('GET', '/api/auth/me', oldToken)).status, 401)
  assert.equal((await login('ravi@example.com', 'password123')).status, 401)
  assert.equal((await login('ravi@example.com', 'new-password')).status, 200)
})

test('repeated wrong logins are blocked', async () => {
  for (let i = 0; i < 10; i++) await login('target@example.com', 'wrong-password')
  assert.equal((await login('target@example.com', 'wrong-password')).status, 429)
})

test('a new account cannot log in until the email and password are confirmed', async () => {
  const account = { name: 'New', email: 'new@example.com', password: 'password123' }
  const res = await api('POST', '/api/auth/signup', undefined, account)
  assert.equal(res.body.token, undefined)
  assert.equal((await login(account.email, account.password)).status, 403)

  const token = 'b'.repeat(64)
  await pool.query('UPDATE users SET verify_token_hash = $1 WHERE email = $2',
    [createHash('sha256').update(token).digest('hex'), account.email])
  assert.equal((await api('POST', '/api/auth/verify', undefined, { token, password: 'guess-guess' })).status, 400)
  assert.equal((await api('POST', '/api/auth/verify', undefined, { token, password: account.password })).status, 200)
  assert.equal((await login(account.email, account.password)).status, 200)
})
