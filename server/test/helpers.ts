import { readFileSync } from 'node:fs'
import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'

// Tests wipe the database, so they only run against TEST_DATABASE_URL
const url = process.env.TEST_DATABASE_URL
if (!url || !new URL(url).pathname.endsWith('_test')) {
  throw new Error('Set TEST_DATABASE_URL to a database whose name ends in _test')
}
process.env.DATABASE_URL = url
process.env.JWT_SECRET = 'test-secret'

let server: Server
let base = ''
export let pool: typeof import('../src/db').pool

export async function start() {
  const { app } = await import('../src/app')
  pool = (await import('../src/db')).pool
  await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public')
  for (const file of ['schema', 'auth-update', 'ai-search']) {
    await pool.query(readFileSync(`db/${file}.sql`, 'utf8'))
  }
  // same columns that src/index.ts adds on startup
  await pool.query(`ALTER TABLE users ADD COLUMN password_changed_at TIMESTAMPTZ, ADD COLUMN handle TEXT UNIQUE,
    ADD COLUMN headline TEXT NOT NULL DEFAULT '', ADD COLUMN bio TEXT NOT NULL DEFAULT '',
    ADD COLUMN topics TEXT[] NOT NULL DEFAULT '{}'`)
  server = app.listen(0)
  base = `http://localhost:${(server.address() as AddressInfo).port}`
}

export async function stop() {
  server.close()
  await pool.end()
}

export async function api(method: string, path: string, token?: string, body?: unknown) {
  const res = await fetch(base + path, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(token && { authorization: `Bearer ${token}` }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : null }
}

export async function signup(email: string) {
  const res = await api('POST', '/api/auth/signup', undefined, { name: 'Test User', email, password: 'password123' })
  return res.body.token as string
}
