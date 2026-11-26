# FlyEnv-Plugins (Präfix `ibfi-`)

Eigene Plugins für FlyEnv, verteilt über die öffentliche Registry im Repo `IXBlackfireXI/flyenv-plugins`
(`registry.json` auf `main`, Pakete als Release-Assets). Die README ist englisch und für Nutzer und Mitentwickler,
diese Datei ist für Claude.

## Struktur

- `plugins/<id>/`: ein Ordner pro Plugin. Ordnername = `id` = `module.typeFlag`.
- `plugins/ibfi-hello-flyenv/`: Minimal-Plugin und Vorlage, steht nicht in der öffentlichen Registry.
- `plugins/ibfi-mcp-tools/`: zusätzliche MCP-Tools für Agenten (API 2, ohne eigene Seite). Weitere Tools kommen
    hier dazu, kein neues Plugin pro Tool.
- `tools/fp.mjs`: spiegelt ein Plugin in den FlyEnv-Klon, testet, baut und veröffentlicht es. Selbsttest in
    `tools/fp.test.mjs`.
- `registry.json`: öffentliche Registry. Nur `fp release` trägt dort ein.
- `.dev-registry/` (gitignored): lokale Registry samt Paketen, ausgeliefert von der FlyEnv-Site
    `http://flyenv-plugins.test`.

## FlyEnv-Klon

- Der Pfad steht in `FLYENV_SRC` (`.claude/settings.local.json`, gitignored). Klon-Tag = installierte
    FlyEnv-Version, derzeit `v4.21.1`.
- Den Klon nicht von Hand ändern. `fp` spiegelt nach `<klon>/plugins/<id>` (ungetrackt) und setzt danach
    `plugins/registry.json` im Klon zurück.
- Nach einem FlyEnv-Update:
    1. Im Klon `git fetch --depth 1 origin tag v<neu>`, `git checkout v<neu>`, dann
        `COREPACK_ENABLE_DOWNLOAD_PROMPT=0 corepack yarn install --frozen-lockfile --ignore-scripts`.
    2. Für jedes Plugin `fp test` und `fp build`, dann mit dem Nutzer in FlyEnv prüfen.
    3. README („Tested with …“), diese Datei und das Memory (topic `flyenv-api`) nachziehen.

## Pflichtlektüre und Vorlagen

Vor der Arbeit an einem Plugin im Klon lesen:

- `plugins/README.md` (Manifest, Builder, Registry)
- `AGENTS.md`, Abschnitte Module Boundaries und New Module Constraints
- `.codex/skills/flyenv-module-boundaries/SKILL.md`
- `docs/skills/flyenv-failure-boundaries/SKILL.md`

Vorlagen im Klon: `plugins/command-shortcuts` (Werkzeug), `plugins/ntp-server` (Dienst), `plugins/ai-memory`
(API 2 mit MCP-Tools). Für Sprachpakete, Controller und Fork-Aufruf: `plugins/ibfi-hello-flyenv`. Für MCP-Tools,
die FlyEnvs eigene Fork-Module aufrufen: `plugins/ibfi-mcp-tools`.

## Konventionen

- Plugin-Code im FlyEnv-Stil: Prettier mit `plugins/.prettierrc.json` (2 Leerzeichen, keine Semikolons, einfache
    Anführungszeichen). Werkzeuge und Doku: 4 Leerzeichen.
- Eingaben sind View-State der Seite. Abläufe gehören in einen modul-lokalen Controller (`reactiveBind`), keine
    neuen Pinia-Stores. Persistenz über `StorageSetAsync`/`StorageGetAsync`.
- Fork-Aufruf: `forkTerminalRequest('app-fork:<id>', [methode, ...args], timeoutText, ms)`. Eingaben aus dem
    Renderer prüft der Fork. Der Renderer importiert keinen Fork-Code, gemeinsame Typen liegen in `shared.ts`.
- Texte in `lang/en.ts` und `lang/de.ts` mit denselben Schlüsseln, abgesichert durch einen Test wie
    `ibfi-hello-flyenv/tests/lang.test.ts`.
- MCP-Tool-Namen beginnen mit `flyenv_`, wie bei FlyEnvs offiziellen Plugins. FlyEnv lehnt doppelte Namen ab,
    deshalb neue Namen und nach jedem FlyEnv-Update alle Namen gegen `<klon>/plugins/*/plugin.json` prüfen.
    Ergebnisse: `{ outcome: 'success', data }` oder `{ outcome: 'failed', error_code, message }`. Die
    `description` des Tools ist englisch, `descriptionI18n` en + de.
- Code, Kommentare, Commits, README und `plugin.json` englisch, die `description` in `plugin.json` en + de.
- `author` ist IXBlackfireXI, Lizenz BSD-3-Clause.
- Die Git-Identität ist nur in diesem Repo gesetzt (IXBlackfireXI, GitHub-noreply-Adresse). Nicht ändern.

## Befehle

Aus der Repo-Wurzel:

- `node tools/fp.mjs test <id>`: ID-Regeln, Prettier, FlyEnvs `scripts/plugin-test.ts`, Unit-Tests in `tests/`.
- `node tools/fp.mjs build <id>`: Paket nach `.dev-registry/`, Registry-Eintrag mit SHA-256, Prüfung mit FlyEnvs
    `validatePluginCatalog`.
- `node tools/fp.mjs release <id> [--dry-run]`: siehe Veröffentlichen.
- `node --test tools/fp.test.mjs`: Selbsttest von `fp`.

## Testen mit dem Nutzer

Der Nutzer klickt im Plugin Market, Claude baut und sagt an, was zu prüfen ist:

1. `fp test`, dann `fp build`.
2. Der Nutzer lädt die Liste im Plugin Market neu und wählt „Installieren“ oder „Neu installieren“.
3. Der Nutzer prüft Menüeintrag, Funktion und den Sprachwechsel de/en.

„Neu installieren“ bei gleicher Version lädt Renderer und Fork ohne Neustart neu, Dev-Versionsnummern sind
unnötig.

MCP-Tools: Ein neues Tool aktiviert der Nutzer in FlyEnvs MCP-Einstellungen und lädt dann das Claude-Code-Fenster
neu. Claude lädt das Tool per ToolSearch (`mcp__flyenv__<name>`) und ruft es auf. Jeden ändernden Aufruf bestätigt
der Nutzer in FlyEnv. Testdaten, etwa Datenbanken, danach nur nach Rückfrage entfernen.

## Veröffentlichen

- Vor dem Anlegen des GitHub-Repos, vor jedem Release und vor jedem Push den Nutzer fragen.
- Reihenfolge:
    1. Plugin committen und pushen (`fp release` setzt das Release auf den lokalen `HEAD`).
    2. `fp release <id> --dry-run` zeigt Tag, Asset-URL, SHA-256 und Eintrag.
    3. `fp release <id>` lädt das Asset als IXBlackfireXI hoch (Token über `gh auth token --user`, das aktive
        gh-Konto bleibt). Es prüft die SHA-256 über die öffentliche URL und trägt erst dann in `registry.json` ein.
    4. `registry.json` und die Plugin-Tabelle der README committen, nach Rückfrage pushen.
- Ein veröffentlichtes Paket nie neu bauen, sondern die Version erhöhen. Archive sind bei jedem Build byteweise
    anders, die SHA-256 in der Registry passte sonst nicht mehr.

## Memory (FlyEnv MCP)

- Projektpfad ist die Repo-Wurzel, also dieser Ordner.
- Zu Beginn jeder Aufgabe im Projekt suchen, nach Plugin-ID und Thema. Eine leere Suche zeigt angepinnte Einträge.
- `topic`: Plugin-ID oder `workspace`, `flyenv-api`, `release`. Tags: `plugin:<id>` plus Stichworte.
- Speichern: Entscheidungen, funktionierende Abläufe, FlyEnv-Erkenntnisse mit Datei:Zeile, Fallen mit Lösung,
    Release-Stände.
- Nie speichern: Zugangsdaten, Tokens, Lizenzdaten.
- Fehlen die Memory-Tools, läuft FlyEnv vermutlich nicht. Dann dem Nutzer Bescheid sagen.

## Datenschutz

In Repo-Dateien keine lokalen Pfade, E-Mail-Adressen oder Namen außer IXBlackfireXI. Der Klon-Pfad steht nur in
`.claude/settings.local.json`.

## Fallen

- Bei gleicher ID gewinnt die zuerst abgefragte Registry, die offizielle kommt immer zuerst. Deshalb das Präfix.
    Dev- und öffentliche Registry nicht gleichzeitig eintragen.
- Nach jedem Build vor „Neu installieren“ die Liste neu laden, sonst schlägt die Prüfsumme fehl.
- Dateien in den FlyEnv-Datenordner zu kopieren wirkt nicht. Installiert wird nur über den Plugin Manager, und nur
    mit aktiver FlyEnv-Lizenz.
- Der Default-Export des Forks muss von `Base` (`@fork/module/Base`) erben, sonst scheitert `plugin-test.ts`.
- `fp` bricht ab, wenn der Klon `plugins/<id>` verfolgt, etwa bei einer offiziellen ID.
- MCP-Tools brauchen `apiVersion: 2`, einen Fork-Entry und `runtime: { mode: 'dedicated', dataAccess: 'exclusive' }`
    (`src/shared/plugin/PluginManifest.ts`). Der Worker bekommt `global.Server`, kennt aber weder Renderer-Zustand
    noch ein in FlyEnv geändertes Root-Passwort.
- MCP-Methoden immer mit einem Ergebnisobjekt auflösen. Ein reject kommt beim Agenten nur als
    `plugin_request_failed` an.
- Ein Render-Entry braucht `index`, auch ohne eigene Seite: Der Router ruft `normalizeRouteComponent(item.index)`
    für jedes Modul auf. Ohne `aside` erscheint kein Menüeintrag.
- Worker an Renderer: `ProcessSendSuccess(key, data, true)`, im Renderer `IPC.on(key)`. Keys mit dem Präfix
    `IPC-Key-Sensitive-` schreibt der Renderer nicht in seine Konsole, so bleiben Passwörter dort heraus.
