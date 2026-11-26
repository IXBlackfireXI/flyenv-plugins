import { readFile } from 'node:fs/promises'
import { parse as iniParse } from 'ini'
import { Base } from '@fork/module/Base'
import Mysql from '@fork/module/Mysql'
import Mariadb from '@fork/module/Mariadb'
import { ProcessSendSuccess } from '@fork/ProcessSend'
import { ForkPromise } from '@shared/ForkPromise'
import { ProcessListFetch } from '@shared/Process'
import type { SoftInstalled } from '@shared/app'
import { DATABASE_CREATED, type DatabaseCreated } from '../shared'
import {
  FLAGS,
  failed,
  grantCovers,
  parseDatabaseRequest,
  type DatabaseRequest,
  type ServerFlag
} from './database-input'

const servers = { mysql: Mysql, mariadb: Mariadb }

async function runningServers(flag?: ServerFlag) {
  const processes = await ProcessListFetch()
  const running: Array<{ flag: ServerFlag; version: SoftInstalled }> = []
  for (const each of flag ? [flag] : FLAGS) {
    // shortcut: finds versions in FlyEnv's app folder and on PATH, not custom folders from
    // FlyEnv's settings; pass those in once someone keeps a database server there.
    const versions: SoftInstalled[] = await servers[each].allInstalledVersions({})
    for (const version of versions) {
      // shortcut: only the Windows process list has ExecutablePath; match differently for macOS/Linux.
      const bin = version.bin.toLowerCase()
      if (version.enable && processes.some((item) => item.EXECUTABLE?.toLowerCase() === bin))
        running.push({ flag: each, version })
    }
  }
  return running
}

// Same lookup as FlyEnv's getMysqlPort/getMariaDBPort, which the modules do not export.
async function serverPort(flag: ServerFlag, version: SoftInstalled) {
  const [config] = servers[flag].getConfigFiles(version)
  const ini = iniParse(await readFile(config.path, 'utf8'))
  const port = Number(
    `${(ini.mariadbd ?? ini.mysqld)?.port ?? ''}`.trim().replace(/^['"]|['"]$/g, '')
  )
  return port > 0 ? port : 3306
}

function connectionFailure(error: any) {
  if (error?.code === 'ER_ACCESS_DENIED_ERROR')
    return failed(
      'root_login_failed',
      "Login as root failed. This tool logs in with FlyEnv's default root password 'root' and cannot read a root password changed in FlyEnv."
    )
  if (error?.code === 'ECONNREFUSED')
    return failed(
      'server_unreachable',
      `The database server refused the connection: ${error.message}`
    )
  return failed('operation_failed', error instanceof Error ? error.message : String(error))
}

async function createDatabase(request: DatabaseRequest) {
  const { database, user, password, charset } = request
  let running: Awaited<ReturnType<typeof runningServers>>
  let port: number
  try {
    running = await runningServers(request.flag)
    if (!running.length)
      return failed(
        'server_not_running',
        'No MySQL or MariaDB server from FlyEnv is running. Start one first, for example with the start_service tool.'
      )
    if (running.length > 1)
      return failed(
        'server_ambiguous',
        `Several servers are running (${running.map((item) => `${item.flag} ${item.version.version}`).join(', ')}). Pass flag to choose one.`
      )
    port = await serverPort(running[0].flag, running[0].version)
  } catch (error) {
    return connectionFailure(error)
  }
  const [{ flag, version }] = running
  const server = servers[flag]
  const label = `${flag} ${version.version}`
  try {
    // FlyEnv's addDatabase silently reuses an existing database and resets an existing user's
    // password, so both are refused here before anything changes.
    const existing = await server.getDatabasesWithUsers(version)
    const covered = existing.list.find((item: any) => grantCovers(database, item.name))
    if (covered)
      return failed(
        'database_exists',
        covered.name.toLowerCase() === database.toLowerCase()
          ? `Database ${database} already exists on ${label}. Nothing was changed.`
          : `Database ${covered.name} exists on ${label}, and MySQL reads _ in a grant as any character, so the user of ${database} would get access to it too. Nothing was changed; choose another name.`
      )
    if (existing.allUsers.some((item: any) => item.User === user))
      return failed(
        'user_exists',
        `User ${user} already exists on ${label}. Nothing was changed; pass another user.`
      )
  } catch (error) {
    return connectionFailure(error)
  }
  try {
    await server.addDatabase(version, { database, charset, user, password })
  } catch (error) {
    return failed(
      'create_failed',
      `${label} reported: ${error instanceof Error ? error.message : String(error)}. The database may exist without its user; check FlyEnv's database list.`
    )
  }
  const created: DatabaseCreated = { bin: version.bin, database, user, password }
  ProcessSendSuccess(DATABASE_CREATED, created, true)
  return {
    outcome: 'success',
    data: {
      flag,
      version: version.version,
      host: '127.0.0.1',
      port,
      database,
      user,
      password,
      charset
    }
  }
}

class McpTools extends Base {
  // One call at a time: addDatabase resets the password of a user created after our checks.
  private queue: Promise<unknown> = Promise.resolve()

  constructor() {
    super()
    this.type = 'ibfi-mcp-tools'
  }

  // Nothing to open: the tools keep no data of their own.
  async initialize() {}

  // The host checks MCP input against plugin.json; parseDatabaseRequest checks it again for other callers.
  exec(method: string, ...args: any[]) {
    return new ForkPromise<any>((resolve) => {
      if (method !== 'createDatabase') {
        resolve(failed('invalid_method', `Unknown method ${method}`))
        return
      }
      const request = parseDatabaseRequest(args[0])
      if ('outcome' in request) {
        resolve(request)
        return
      }
      const run = this.queue.then(() => createDatabase(request))
      this.queue = run.catch(() => {})
      resolve(run)
    })
  }

  async close() {}
}

export default new McpTools()
