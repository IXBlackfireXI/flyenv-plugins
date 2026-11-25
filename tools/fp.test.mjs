import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { catalogEntry, checkManifest, mirror, packageLicense, upsertEntry } from './fp.mjs'

test('checkManifest enforces prefix, folder name and typeFlag', () => {
    const ok = { id: 'ibfi-demo', module: { typeFlag: 'ibfi-demo' } }
    assert.deepEqual(checkManifest(ok, 'ibfi-demo'), [])
    assert.equal(checkManifest({ ...ok, id: 'demo', module: { typeFlag: 'demo' } }, 'demo').length, 1)
    assert.equal(checkManifest({ ...ok, id: 'ibfi-Demo' }, 'ibfi-Demo').length, 2)
    assert.equal(checkManifest(ok, 'other-folder').length, 1)
    assert.equal(checkManifest({ ...ok, module: { typeFlag: 'x' } }, 'ibfi-demo').length, 1)
})

test('upsertEntry replaces by id, keeps others and sorts', () => {
    const registry = { schemaVersion: 1, plugins: [{ id: 'ibfi-b', version: '1.0.0' }, { id: 'ibfi-a' }] }
    const next = upsertEntry(registry, { id: 'ibfi-b', version: '1.1.0' })
    assert.deepEqual(next.plugins.map((item) => item.id), ['ibfi-a', 'ibfi-b'])
    assert.equal(next.plugins[1].version, '1.1.0')
    assert.deepEqual(upsertEntry(undefined, { id: 'ibfi-c' }), { schemaVersion: 1, plugins: [{ id: 'ibfi-c' }] })
})

test('catalogEntry takes the builder entry, drops official and sets the artifact', () => {
    const builder = { plugins: [{ id: 'ibfi-a', name: 'A', official: true, artifact: { url: '', sha256: 'old' } }] }
    assert.deepEqual(catalogEntry(builder, 'ibfi-a', 'http://x/a.flyenv-plugin', 'new'), {
        id: 'ibfi-a',
        name: 'A',
        artifact: { url: 'http://x/a.flyenv-plugin', sha256: 'new' }
    })
    assert.throws(() => catalogEntry(builder, 'ibfi-missing', 'u', 's'), /no entry/)
})

test('packageLicense keeps the own license first and appends the FlyEnv notice', () => {
    const text = packageLicense('OWN LICENSE\n', 'FLYENV LICENSE\n')
    assert.ok(text.startsWith('OWN LICENSE\n'))
    assert.ok(text.includes('portions of FlyEnv'))
    assert.ok(text.endsWith('FLYENV LICENSE\n'))
})

test('mirror copies untracked plugins and refuses folders the clone tracks', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fp-test-'))
    try {
        const src = path.join(tmp, 'clone')
        const from = path.join(tmp, 'ibfi-demo')
        fs.mkdirSync(path.join(src, 'plugins'), { recursive: true })
        fs.writeFileSync(path.join(src, 'LICENSE'), 'FLYENV LICENSE\n')
        fs.mkdirSync(from)
        fs.writeFileSync(path.join(from, 'plugin.json'), '{}')
        assert.equal(spawnSync('git', ['init', '-q'], { cwd: src }).status, 0)

        const target = mirror(src, 'ibfi-demo', from)
        assert.ok(fs.existsSync(path.join(target, 'plugin.json')))
        assert.ok(fs.readFileSync(path.join(target, 'LICENSE'), 'utf8').endsWith('FLYENV LICENSE\n'))

        assert.equal(spawnSync('git', ['add', 'plugins/ibfi-demo'], { cwd: src }).status, 0)
        assert.throws(() => mirror(src, 'ibfi-demo', from), /tracks it/)
    } finally {
        fs.rmSync(tmp, { recursive: true, force: true })
    }
})
