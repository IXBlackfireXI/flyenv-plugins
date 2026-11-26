import { randomInt } from 'node:crypto'

// Rules and choices of FlyEnv's Add database dialog (src/render/components/Mysql/Manage/addDatabase.vue).
export const DATABASE_PATTERN = '^[a-zA-Z][a-zA-Z0-9_]{2,63}$'
export const USER_PATTERN = '^[a-zA-Z][a-zA-Z0-9_]{2,31}$'
// Stricter than the dialog: FlyEnv writes the password into SQL between single quotes.
export const PASSWORD_PATTERN = '^[A-Za-z0-9!#$%()*+,./:;<=>?@\\[\\]^_{|}~-]{3,128}$'
export const CHARSETS = ['utf8', 'utf8mb4', 'gbk', 'big5']
export const DEFAULT_CHARSET = 'utf8mb4'
export const FLAGS = ['mysql', 'mariadb'] as const

// FlyEnv's database list hides these; granting a new user all rights on them equals root access.
const SYSTEM_DATABASES = ['mysql', 'information_schema', 'performance_schema', 'sys']
const ALPHABET = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890'

export type ServerFlag = (typeof FLAGS)[number]

export type DatabaseRequest = {
  database: string
  user: string
  password: string
  charset: string
  flag?: ServerFlag
}

export type ToolFailure = { outcome: 'failed'; error_code: string; message: string }

export const failed = (error_code: string, message: string): ToolFailure => ({
  outcome: 'failed',
  error_code,
  message
})

// Same alphabet and length as the dialog's uuid(16), but from crypto instead of Math.random.
export const generatePassword = () =>
  Array.from({ length: 16 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')

const matches = (value: unknown, pattern: string): value is string =>
  typeof value === 'string' && new RegExp(pattern, 'u').test(value)

// FlyEnv grants ALL ON `<database>`.* without escaping _, and MySQL reads _ there as any character.
// shortcut: a database created later with a matching name is open to the user too; grant with an
// escaped name (\_) in own SQL once that matters.
export const grantCovers = (database: string, other: string) =>
  new RegExp(`^${database.replace(/_/g, '.')}$`, 'isu').test(other)

export function parseDatabaseRequest(input: any): DatabaseRequest | ToolFailure {
  const {
    database,
    user = database,
    password = generatePassword(),
    charset = DEFAULT_CHARSET,
    flag
  } = input ?? {}
  if (!matches(database, DATABASE_PATTERN))
    return failed('invalid_database', `database must match ${DATABASE_PATTERN}`)
  const system = SYSTEM_DATABASES.find((name) => grantCovers(database, name))
  if (system)
    return failed(
      'invalid_database',
      system === database.toLowerCase()
        ? `${database} is a system database`
        : `MySQL reads _ in a grant as any character, so ${database} would also grant access to the system database ${system}`
    )
  if (!matches(user, USER_PATTERN))
    return failed(
      'invalid_user',
      input.user === undefined
        ? 'user defaults to the database name, which is too long for a user name: pass a user'
        : `user must match ${USER_PATTERN}`
    )
  if (!matches(password, PASSWORD_PATTERN))
    return failed('invalid_password', `password must match ${PASSWORD_PATTERN}`)
  if (!CHARSETS.includes(charset))
    return failed('invalid_charset', `charset must be one of ${CHARSETS.join(', ')}`)
  if (flag !== undefined && !FLAGS.includes(flag))
    return failed('invalid_flag', `flag must be one of ${FLAGS.join(', ')}`)
  return { database, user, password, charset, flag }
}
