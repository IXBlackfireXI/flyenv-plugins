import type { DatabaseCreated } from '../shared'

// Store key of FlyEnv's database list (src/render/components/Mysql/Manage/manage.ts).
export const MYSQL_MANAGE_KEY = 'flyenv-mysql-manage-key'

type Store = {
  getItem(key: string): Promise<unknown>
  setItem(key: string, value: unknown): Promise<unknown>
}

// Writes what FlyEnv's Add database dialog saves after success: the database's user and the password.
export async function rememberDatabase(store: Store, created: DatabaseCreated) {
  const data: any = (await store.getItem(MYSQL_MANAGE_KEY)) ?? {}
  // FlyEnv falls back to [] here; an array loses keyed entries when it is serialized.
  if (!data.databaseSaved || Array.isArray(data.databaseSaved)) data.databaseSaved = {}
  data.userPassword ??= {}
  const saved = (data.databaseSaved[created.bin] ??= [])
  if (!saved.some((item: any) => item.database === created.database))
    saved.unshift({ database: created.database, user: created.user, mark: '' })
  ;(data.userPassword[created.bin] ??= {})[created.user] = created.password
  await store.setItem(MYSQL_MANAGE_KEY, data)
}
