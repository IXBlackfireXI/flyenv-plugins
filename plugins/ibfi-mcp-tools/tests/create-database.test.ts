import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  CHARSETS,
  DATABASE_PATTERN,
  DEFAULT_CHARSET,
  FLAGS,
  PASSWORD_PATTERN,
  USER_PATTERN,
  grantCovers,
  parseDatabaseRequest,
  type DatabaseRequest
} from '../fork/database-input'
import { MYSQL_MANAGE_KEY, rememberDatabase } from '../render/remember'

test('only database is required; user, password and charset follow the dialog defaults', () => {
  const request = parseDatabaseRequest({ database: 'shop' }) as DatabaseRequest
  assert.equal(request.user, 'shop')
  assert.equal(request.charset, 'utf8mb4')
  assert.match(request.password, /^[A-Za-z0-9]{16}$/)
  const again = parseDatabaseRequest({ database: 'shop' }) as DatabaseRequest
  assert.notEqual(again.password, request.password)
})

test('refuses system databases and input FlyEnv would put into SQL unsafely', () => {
  for (const input of [
    { database: '1shop' },
    { database: 'mysql' },
    { database: 'SYS' },
    { database: 'm____' },
    { database: 'S__' },
    { database: 'a'.repeat(40) },
    { database: 'shop', user: 'x' },
    { database: 'shop', password: "it's" },
    { database: 'shop', password: 'back\\slash' },
    { database: 'shop', charset: 'latin1' },
    { database: 'shop', flag: 'postgresql' }
  ])
    assert.equal((parseDatabaseRequest(input) as any).outcome, 'failed', JSON.stringify(input))
})

test('grantCovers reads _ as any one character, as MySQL does in a grant', () => {
  assert.ok(grantCovers('shop_1', 'shopa1'))
  assert.ok(grantCovers('shop_1', 'SHOP_1'))
  assert.ok(!grantCovers('shop_1', 'shopa12'))
  assert.ok(!grantCovers('shop', 'shopa'))
  assert.equal((parseDatabaseRequest({ database: 'my_sql' }) as DatabaseRequest).database, 'my_sql')
})

test('plugin.json declares the rules the fork enforces', () => {
  const manifest = JSON.parse(readFileSync(new URL('../plugin.json', import.meta.url), 'utf8'))
  const schema = manifest.mcp.tools.find((tool: any) => tool.name === 'flyenv_create_database')
  const properties = schema.inputSchema.properties
  assert.equal(properties.database.pattern, DATABASE_PATTERN)
  assert.equal(properties.user.pattern, USER_PATTERN)
  assert.equal(properties.password.pattern, PASSWORD_PATTERN)
  assert.deepEqual(properties.charset.enum, CHARSETS)
  assert.equal(properties.charset.default, DEFAULT_CHARSET)
  assert.deepEqual(properties.flag.enum, FLAGS)
})

test('rememberDatabase adds what the dialog saves and keeps everything else', async () => {
  const values = new Map<string, unknown>([
    [
      MYSQL_MANAGE_KEY,
      {
        backupDir: { bin: 'D:/backup' },
        userPassword: { bin: { root: 'secret' } },
        databaseSaved: { bin: [{ database: 'old', user: 'old', mark: 'note' }] }
      }
    ]
  ])
  const store = {
    getItem: async (key: string) => values.get(key) ?? null,
    setItem: async (key: string, value: unknown) => values.set(key, value)
  }
  const created = { bin: 'bin', database: 'shop', user: 'shop', password: 'pw' }
  await rememberDatabase(store, created)
  await rememberDatabase(store, created)
  assert.deepEqual(values.get(MYSQL_MANAGE_KEY), {
    backupDir: { bin: 'D:/backup' },
    userPassword: { bin: { root: 'secret', shop: 'pw' } },
    databaseSaved: {
      bin: [
        { database: 'shop', user: 'shop', mark: '' },
        { database: 'old', user: 'old', mark: 'note' }
      ]
    }
  })

  values.clear()
  await rememberDatabase(store, created)
  assert.deepEqual(values.get(MYSQL_MANAGE_KEY), {
    databaseSaved: { bin: [{ database: 'shop', user: 'shop', mark: '' }] },
    userPassword: { bin: { shop: 'pw' } }
  })
})
