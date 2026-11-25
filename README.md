# FlyEnv Plugins

Unofficial plugins for [FlyEnv](https://github.com/xpf0000/FlyEnv), distributed through this repository's own plugin registry.

## Install

1. In FlyEnv, open the Plugin Market and add this registry source: `https://raw.githubusercontent.com/IXBlackfireXI/flyenv-plugins/main/registry.json`
2. Pick a plugin from the list and install it.

FlyEnv installs and updates plugins only with an active FlyEnv license. Tested with FlyEnv 4.21.1.

## Plugins

None released yet.

## Development

You need Node.js 22 or newer, git, and a FlyEnv source clone checked out at the tag of your installed FlyEnv version. FlyEnv's plugin builder only runs inside its own repository, so `tools/fp.mjs` copies `plugins/<id>` into the clone before each run.

```sh
git clone --depth 1 --branch v4.21.1 https://github.com/xpf0000/FlyEnv.git
cd FlyEnv
COREPACK_ENABLE_DOWNLOAD_PROMPT=0 corepack yarn install --frozen-lockfile --ignore-scripts
```

Set the environment variable `FLYENV_SRC` to the clone's path, then run these from this repository's root:

| Command | What it does |
|---|---|
| `node tools/fp.mjs test <id>` | Prettier check, FlyEnv's plugin test and the plugin's own tests in `tests/` |
| `node tools/fp.mjs build <id>` | Builds the package into `.dev-registry/` and updates the local registry there |
| `node tools/fp.mjs release <id> [--dry-run]` | Maintainers: uploads the package as a GitHub release asset, verifies the upload, adds it to `registry.json` |
| `node --test tools/fp.test.mjs` | Tests for `fp` itself |

`fp` never overwrites a folder the clone tracks, and it restores the clone's `plugins/registry.json` after every run.

### Testing in FlyEnv

1. Serve `.dev-registry/` as `http://flyenv-plugins.test/`, the address `fp build` writes into the local registry.
2. Add `http://flyenv-plugins.test/registry.json` as a source in the Plugin Market.
3. After every build, reload the list in the Plugin Market, then choose Install or Reinstall. Reinstalling the same version loads the new code without restarting FlyEnv.

FlyEnv checks each download against the checksum from the list it has loaded, so installing from a stale list fails. Don't add the local and the public registry at the same time: for identical plugin ids, the first registry wins.

### Conventions

- Plugin ids start with `ibfi-`. The folder name, `id` and `module.typeFlag` are identical.
- Plugin code follows FlyEnv's Prettier settings (`plugins/.prettierrc.json`).
- UI text comes in English and German (`lang/en.ts`, `lang/de.ts`). A test checks that both define the same keys.
- Release tags are `<id>-v<version>`. A released version is never rebuilt; raise the version instead.
- A new plugin starts as a copy of `plugins/ibfi-hello-flyenv` or of one of FlyEnv's own plugins.

## License

BSD-3-Clause, see [LICENSE](LICENSE). Built packages contain parts of FlyEnv, which is also licensed under BSD-3-Clause. `fp` adds FlyEnv's license notice to the LICENSE file of every package.
