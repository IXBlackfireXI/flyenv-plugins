import localForage from 'localforage'
import IPC from '@/util/IPC'
import type { AppModuleItem } from '@/core/type'
import { DATABASE_CREATED } from '../shared'
import { rememberDatabase } from './remember'

// shortcut: FlyEnv reads this store only when its MySQL/MariaDB page first opens in a session,
// and saving there later overwrites the entry; fixing both needs a hook in FlyEnv's core.
IPC.on(DATABASE_CREATED).then((_key: string, info: any) => {
  if (info?.code === 0) rememberDatabase(localForage, info.data).catch(() => {})
})

// The plugin only adds MCP tools: no aside entry, and a blank page because every module needs a route.
// typeFlag, moduleType, label and platform come from plugin.json.
export default {
  index: { render: () => null }
} as unknown as AppModuleItem
