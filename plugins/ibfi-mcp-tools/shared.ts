// Fork -> renderer event after a database was created. FlyEnv's renderer does not log
// messages whose key starts with IPC-Key-Sensitive-, so the password stays out of its console.
export const DATABASE_CREATED = 'IPC-Key-Sensitive-ibfi-mcp-tools-database-created'

export type DatabaseCreated = {
  bin: string
  database: string
  user: string
  password: string
}
