# MCP Tools

Additional tools for AI agents on FlyEnv's MCP server. The plugin has no page or menu entry of its own; its tools appear in FlyEnv's MCP settings.

Requires FlyEnv 4.21.1 or newer on Windows.

## Setup

1. Install the plugin from the Plugin Market.
2. Open FlyEnv's MCP settings and enable the tools you want. FlyEnv keeps new plugin tools disabled until you do.
3. FlyEnv asks you to confirm every call that changes something, unless you set the tool's approval to automatic.

## flyenv_create_database

Creates a MySQL or MariaDB database plus a user with all privileges on it, the same way FlyEnv's Add database dialog does. FlyEnv's own code runs the SQL. The tool uses the MySQL or MariaDB server from FlyEnv that is running.

| Parameter | Required | Default | Rules |
| --- | --- | --- | --- |
| `database` | yes |  | A letter, then 2 to 63 letters, digits or underscores. System databases are refused, also when `_` would match one (see limitations). |
| `user` | no | `database` | A letter, then 2 to 31 letters, digits or underscores. |
| `password` | no | 16 random letters and digits | 3 to 128 ASCII characters without quotes, backslash, backtick, `&` or spaces. |
| `charset` | no | `utf8mb4` | `utf8`, `utf8mb4`, `gbk` or `big5`, as in FlyEnv's dialog. |
| `flag` | no |  | `mysql` or `mariadb`. Only needed when both are running. |

On success the agent receives the connection details:

```json
{
  "outcome": "success",
  "data": {
    "flag": "mariadb",
    "version": "12.2.1",
    "host": "127.0.0.1",
    "port": 3306,
    "database": "shop",
    "user": "shop",
    "password": "generated-password",
    "charset": "utf8mb4"
  }
}
```

The new database shows up in FlyEnv's database list like one created through the dialog, including user and password.

Errors come back as `{ "outcome": "failed", "error_code": "...", "message": "..." }`:

| `error_code` | Meaning |
| --- | --- |
| `database_exists`, `user_exists` | Nothing was changed. FlyEnv's dialog would reuse the database or reset the user's password; the tool refuses instead. `database_exists` also comes back when `_` in the name would match an existing database. |
| `server_not_running` | Start MySQL or MariaDB in FlyEnv first. |
| `server_ambiguous` | MySQL and MariaDB are both running; pass `flag`. |
| `root_login_failed` | See limitations. |
| `invalid_database`, `invalid_user`, `invalid_password`, `invalid_charset`, `invalid_flag` | The parameter breaks the rules above. |
| `create_failed` | The server reported an error while creating. The database may exist without its user. |

## Limitations

- The tool logs in as root with FlyEnv's default root password `root`. It cannot read a root password you changed in FlyEnv.
- It finds database servers in FlyEnv's app folder and on `PATH`, not in custom version folders from FlyEnv's settings.
- FlyEnv reads its saved users and passwords once per session, when you first open the MySQL or MariaDB page. If that page was already open before the tool ran, the password column of the new database stays empty until you restart FlyEnv. If you then change a password or comment there before restarting, FlyEnv overwrites the saved entry and the column stays empty; enter the password once with "Update password".
- MySQL reads `_` in a grant as any character, and FlyEnv's grant does not escape it: the user of `shop_1` would also get access to `shopa1`. The tool refuses names that would match a system or existing database. A database created later with a matching name is open to that user too, as with FlyEnv's dialog.
- Windows only for now: the check for which server is running uses the Windows process list.
