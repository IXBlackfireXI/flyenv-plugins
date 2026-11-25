// fp: mirror a plugin from plugins/<id> into a FlyEnv source clone and test, build or release it there.
// FlyEnv's plugin toolchain only runs inside its own repository (plugins/<name> is hard-coded).
// Usage: node tools/fp.mjs <test|build|release> <plugin-id> [--dry-run]
// Needs FLYENV_SRC = path of a FlyEnv clone whose tag matches the installed FlyEnv.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const ID_PREFIX = 'ibfi-'
export const REPO = 'IXBlackfireXI/flyenv-plugins'
export const DEV_BASE_URL = 'http://flyenv-plugins.test/'

const workspace = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

export function checkManifest(manifest, folderName) {
    const problems = []
    if (!new RegExp(`^${ID_PREFIX}[a-z0-9]+(-[a-z0-9]+)*$`).test(manifest?.id ?? '')) {
        problems.push(`id must look like ${ID_PREFIX}<name> (lowercase letters, digits, single dashes)`)
    }
    if (manifest?.id !== folderName) problems.push('folder name must equal id')
    if (manifest?.module?.typeFlag !== manifest?.id) problems.push('module.typeFlag must equal id')
    return problems
}

export function upsertEntry(registry, entry) {
    const plugins = (registry?.plugins ?? []).filter((item) => item.id !== entry.id)
    plugins.push(entry)
    plugins.sort((a, b) => a.id.localeCompare(b.id))
    return { schemaVersion: registry?.schemaVersion ?? 1, plugins }
}

// The builder's registry copy holds the entry in FlyEnv's own format; only the URL is ours to set.
export function catalogEntry(builderRegistry, id, url, sha256) {
    const built = builderRegistry?.plugins?.find((item) => item.id === id)
    if (!built) throw new Error(`builder registry has no entry for ${id}`)
    const { official, ...entry } = built
    return { ...entry, artifact: { url, sha256 } }
}

// Plugin packages bundle FlyEnv code, so FlyEnv's BSD notice must travel with every package.
export function packageLicense(own, flyenv) {
    return [
        own.trimEnd(),
        '',
        '---',
        '',
        'This package bundles portions of FlyEnv (https://github.com/xpf0000/FlyEnv), licensed as follows:',
        '',
        flyenv.trimEnd(),
        ''
    ].join('\n')
}

export function sha256(file) {
    return createHash('sha256').update(fs.readFileSync(file)).digest('hex')
}

function run(cmd, args, { cwd, capture = false, env } = {}) {
    const result = spawnSync(cmd, args, {
        cwd,
        env: env ? { ...process.env, ...env } : process.env,
        encoding: 'utf8',
        stdio: capture ? ['ignore', 'pipe', 'inherit'] : 'inherit'
    })
    if (result.error) throw result.error
    if (result.status !== 0) throw new Error(`${cmd} ${args.join(' ')} exited with ${result.status}`)
    return result.stdout ?? ''
}

const tsx = (src, args) => run(process.execPath, ['--import', 'tsx', ...args], { cwd: src })

export function mirror(src, id, from = path.join(workspace, 'plugins', id)) {
    const to = path.join(src, 'plugins', id)
    // Never replace a folder the clone tracks, e.g. an official plugin with the same name.
    if (run('git', ['ls-files', '--', `plugins/${id}`], { cwd: src, capture: true }).trim()) {
        throw new Error(`refusing to replace plugins/${id}: the FlyEnv clone tracks it`)
    }
    fs.rmSync(to, { recursive: true, force: true })
    fs.cpSync(from, to, { recursive: true })
    const own = path.join(from, 'LICENSE')
    fs.writeFileSync(
        path.join(to, 'LICENSE'),
        packageLicense(
            fs.readFileSync(fs.existsSync(own) ? own : path.join(workspace, 'LICENSE'), 'utf8'),
            fs.readFileSync(path.join(src, 'LICENSE'), 'utf8')
        )
    )
    return to
}

function validateCatalog(src, file) {
    const validator = pathToFileURL(path.join(src, 'src/shared/plugin/PluginManifest.ts')).href
    const code = [
        `const { validatePluginCatalog } = await import(${JSON.stringify(validator)})`,
        `const raw = JSON.parse((await import('node:fs')).readFileSync(${JSON.stringify(file)}, 'utf8'))`,
        'const count = raw.plugins.length',
        'const valid = validatePluginCatalog(raw).plugins.length',
        "if (valid !== count) throw new Error('FlyEnv would skip ' + (count - valid) + ' registry entries')",
        "console.log('registry valid for FlyEnv: ' + valid + ' entries')"
    ].join('\n')
    tsx(src, ['--input-type=module', '-e', code])
}

function readJson(file, fallback) {
    return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : fallback
}

function writeJson(file, value) {
    fs.writeFileSync(file, JSON.stringify(value, null, 4) + '\n')
}

function test(src, id) {
    const tests = path.join(src, 'plugins', id, 'tests')
    tsx(src, ['scripts/plugin-test.ts', id])
    const files = fs.existsSync(tests)
        ? fs.readdirSync(tests).filter((name) => name.endsWith('.test.ts'))
        : []
    if (files.length) tsx(src, ['--test', ...files.map((name) => `plugins/${id}/tests/${name}`)])
}

function build(src, id, manifest) {
    tsx(src, ['scripts/plugin-builder.ts', id])
    const dist = path.join(src, 'dist', 'plugins', id)
    const archiveName = `${id}-${manifest.version}.flyenv-plugin`
    return {
        archive: path.join(dist, archiveName),
        archiveName,
        builderRegistry: readJson(path.join(dist, 'registry.json'))
    }
}

function devBuild(src, id, manifest) {
    const { archive, archiveName, builderRegistry } = build(src, id, manifest)
    const devDir = path.join(workspace, '.dev-registry')
    fs.mkdirSync(devDir, { recursive: true })
    const target = path.join(devDir, archiveName)
    fs.copyFileSync(archive, target)
    const registryFile = path.join(devDir, 'registry.json')
    const entry = catalogEntry(builderRegistry, id, DEV_BASE_URL + archiveName, sha256(target))
    writeJson(registryFile, upsertEntry(readJson(registryFile, { schemaVersion: 1, plugins: [] }), entry))
    validateCatalog(src, registryFile)
    console.log(`dev package: ${entry.artifact.url}`)
    console.log('Plugin Market: reload the list, then Install or Reinstall.')
}

function releaseExists(tag, env) {
    const result = spawnSync('gh', ['release', 'view', tag, '--repo', REPO], { env, stdio: 'ignore' })
    return result.status === 0
}

function checkRelease(id, manifest, dryRun) {
    const tag = `${id}-v${manifest.version}`
    // The released package must match committed source.
    const status = ['status', '--porcelain', '--', `plugins/${id}`]
    if (run('git', status, { cwd: workspace, capture: true }).trim()) {
        throw new Error(`commit plugins/${id} before releasing`)
    }
    const owner = REPO.split('/')[0]
    // Upload as the repo owner without switching the globally active gh account.
    const token = dryRun ? '' : run('gh', ['auth', 'token', '--user', owner], { capture: true }).trim()
    const env = token ? { ...process.env, GH_TOKEN: token } : process.env
    if (releaseExists(tag, env)) throw new Error(`release ${tag} already exists; raise the version`)
    return { tag, token }
}

async function release(src, id, manifest, { tag, token }, dryRun) {
    const { archive, archiveName, builderRegistry } = build(src, id, manifest)
    const checksum = sha256(archive)
    const url = `https://github.com/${REPO}/releases/download/${tag}/${archiveName}`
    const entry = catalogEntry(builderRegistry, id, url, checksum)
    if (dryRun) {
        console.log(JSON.stringify({ tag, asset: archiveName, url, sha256: checksum, entry }, null, 4))
        console.log('dry run: nothing uploaded, registry.json unchanged')
        return
    }
    const head = run('git', ['rev-parse', 'HEAD'], { cwd: workspace, capture: true }).trim()
    const title = `${manifest.name} ${manifest.version}`
    const args = ['release', 'create', tag, archive, '--repo', REPO, '--target', head]
    run('gh', [...args, '--title', title, '--notes', title], { env: { GH_TOKEN: token } })
    const response = await fetch(url)
    if (!response.ok) throw new Error(`uploaded asset not reachable: ${response.status} ${url}`)
    const served = createHash('sha256').update(Buffer.from(await response.arrayBuffer())).digest('hex')
    if (served !== checksum) throw new Error(`uploaded asset checksum mismatch for ${url}`)
    const registryFile = path.join(workspace, 'registry.json')
    writeJson(registryFile, upsertEntry(readJson(registryFile, { schemaVersion: 1, plugins: [] }), entry))
    validateCatalog(src, registryFile)
    console.log(`released ${tag}. Next: commit and push registry.json.`)
}

async function main([command, id, ...flags]) {
    if (!['test', 'build', 'release'].includes(command) || !id) {
        throw new Error('usage: node tools/fp.mjs <test|build|release> <plugin-id> [--dry-run]')
    }
    const src = process.env.FLYENV_SRC
    if (!src || !fs.existsSync(path.join(src, 'scripts', 'plugin-builder.ts'))) {
        throw new Error('set FLYENV_SRC to a FlyEnv source clone (see README.md)')
    }
    const manifestFile = path.join(workspace, 'plugins', id, 'plugin.json')
    if (!fs.existsSync(manifestFile)) throw new Error(`plugin not found: plugins/${id}/plugin.json`)
    const manifest = readJson(manifestFile)
    const problems = checkManifest(manifest, id)
    if (problems.length) throw new Error(problems.join('\n'))
    const dryRun = flags.includes('--dry-run')

    if (command === 'test') {
        const prettier = path.join(src, 'node_modules', 'prettier', 'bin', 'prettier.cjs')
        run(process.execPath, [prettier, '--check', `plugins/${id}`], { cwd: workspace })
    }
    const releasePlan = command === 'release' ? checkRelease(id, manifest, dryRun) : undefined
    mirror(src, id)
    try {
        if (command === 'test') test(src, id)
        else if (command === 'build') devBuild(src, id, manifest)
        else await release(src, id, manifest, releasePlan, dryRun)
    } finally {
        // plugin-builder.ts upserts FlyEnv's official registry; keep the clone pristine.
        run('git', ['checkout', '--', 'plugins/registry.json'], { cwd: src })
    }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    main(process.argv.slice(2)).catch((error) => {
        console.error(`fp: ${error.message}`)
        process.exit(1)
    })
}
