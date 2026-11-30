# Inkdrop reconstruction plan

Objective: record a static reverse-engineering of the installed Inkdrop app and build an original MyInkDrop shell from that plan. T2 is authorized. T3–T7 stay unauthorized.
Branch: feat/shell
Delivery strategy: ask-on-risk
Test runner: node --test

## Specs

S1. Reverse-engineer the installed application with the REA MCP. User wording: "Usa el mcp de rea para hacerle ingenieria inversa a la aplicacion myInkDrop q tengo instalada por cierto".

S2. Add an ODD plan to the repo. User wording: "Crea un plan usando odd y agregalo al repo".

S3. Assumption, not a user requirement: MyInkDrop is an original local-first Markdown notebook. It may follow the published `inkdrop-model` document shapes (MIT). It must not copy the UNLICENSED Inkdrop bundles, UI, or `asar-extracted/` tree into product source.

## Tasks

T1. S1-S2. Inline. Done. Record the installed-app evidence and this plan. No product code.
T2. S3. Inline. Done. Original shell in `src/shell.js`, `src/main.js`, and `src/renderer/index.html`. Seam: `start(host)` opens a window titled `My Ink Drop`, 1100 by 720, and loads `src/renderer/index.html`, whose document contains `id="my-ink-drop"`. RED: `node --test test/shell.test.js` failed with `Cannot find module '../src/shell'`. GREEN: the same command passed, 1 test. `npm install` produced no lockfile and no `node_modules/` before it was stopped, so `npm start` was not run. Risk: item 5 (new `electron` dependency in `package.json`). Commit: `b89ad42`.
T3. S3. Inline when authorized. Not started. Local documents for notebooks, notes, tags, and image files, using the published `inkdrop-model` 3.0.1 schemas as the contract. Store is an open choice (PouchDB/CouchDB-compatible is what the shipped app bundles; SQLite is the alternative).
T4. S3. Inline when authorized. Not started. Notebook UI: note list, Markdown body, preview, tags, pin, and note status.
T5. S3. Inline when authorized. Not started. Import Markdown, import HTML, export Markdown, export HTML, print/PDF.
T6. S3. Inline when authorized. Not started. Light and dark themes selected before first paint.
T7. S3. Inline when authorized. Not started. A plugin boundary designed for this app. The shipped app exposes `window.inkdrop.getExports()` and `engines.inkdrop`; that API is observed, not a contract to clone line for line.

## Evidence

Target identity, observed, not executed:

- Flatpak `app.inkdrop.Inkdrop`, command `inkdrop`, tag `proprietary`, base `org.electronjs.Electron2.BaseApp`.
- Install commit `e54000e4d878f8507112fece89108c12a4c2bfd1c221ad4c333dd049218a6391`.
- `resources/app.asar` SHA-256 `332fdd5bcfb67025308fd221af802147bdf5b2f061d97eed9b5d9a4c38da04f2`. REA `open_binary` kind `archive`, format `asar`.
- Inventory parent `ev_568c900fe665fa0221b134927db079bc5dcd765aa9dc43d1592aed7e2f25222f`: 1386 nodes, 1223 files, 208 directories, 0 integrity contradictions. Top level: `package.json`, `main/`, `renderer/`, `packages/`, `exports/`, `node_modules/`.

`package.json` extracted (extraction parent `ev_b338ca816da57ccf655cc24b47e47b1101125d772298caae75e2dabdb56d97f0`):

- name `inkdrop`, version `6.3.1`, description "The Note-taking App with Robust Markdown Editor", license `UNLICENSED`.
- `main`: `main/index.js`. `electronVersion`: `44.10.2`.
- Runtime dependencies declared there: `@inkdropapp/css`, `@napi-rs/keyring`, `ajv`, `event-kit`, `formidable`, `inkdrop-keyboard-layout`, `inkdrop-model`, `react` 19.3.1, `react-dom` 19.3.1, `react-redux`, `sucrase`.
- Bundled packages: `default-light`, `default-dark`, `export-as-html`, `export-as-markdown`, `export-print`, `import-markdown`, `import-html`.
- `autoInstallPackages`: `math`, `mermaid`, `markdown-emoji`. Those packages are named, not present as inventoried `packages/*` entries.

Shipped layout, from inventory:

- `main/index.js` is 1,378,906 bytes. `main/chunks/` includes `pouchdb` (622,671 bytes), `koa`, `zod`, `chokidar`, `compiled-templates`, and `main-BmBS5-Rb.js` (233,323 bytes).
- `renderer/index.html` mounts `#app-container` and `#portal-container`, loads `./assets/index-C5xDKpdr.js`, and adds `dark-mode` when `prefers-color-scheme: dark` or the query `dark-ui=1`. CSP `script-src` is `'self' 'unsafe-inline' blob:`.
- Renderer bundles include `renderer/assets/app-clYyMNxS.js` (1,576,890 bytes) and `renderer/assets/app-CA7GjW_B.css`. Many `renderer/assets/*` files are CodeMirror language modes. That is an inventory observation, not a traced editor architecture.
- `exports/inkdrop.js` is `module.exports = window.inkdrop.getExports()`. `exports/glob.js` re-exports `glob` from that same object.
- Themes `default-dark` 3.0.0 and `default-light` 3.0.0 set `theme: true` and stylesheets `ui.css`, `syntax.css`, `preview.css`, `engines.inkdrop` `^6.x`.
- Import plugins are marked `"builtin": true`. Export HTML, export Markdown, and print/PDF are bundled the same way without that flag.

Data model, from `inkdrop-model` 3.0.1 (MIT, https://github.com/inkdropapp/inkdrop-model.git), schemas extracted from the ASAR:

- Note: `_id` prefix `note:`, `bookId`, `title`, `doctype` (`markdown` only), `body`, timestamps, `tags`, task counts, `status` (`none`, `active`, `onHold`, `completed`, `dropped`), `share` (`private`, `public`), `pinned`, `sourceTemplateId`, CouchDB `_rev` and `_conflicts`.
- Notebook (`book`): `_id` prefix `book:`, `name`, `parentBookId`, `order`, `icon`.
- Tag: `_id` prefix `tag:`, `name`, `color` from the schema enum (default through black).
- File: `_id` prefix `file:`, image MIME types only, `publicIn` note ids, CouchDB `_attachments`.

Static analysis of `main/index.js` plus `renderer/index.html` (parent `ev_363aac2ed5794d01df07d2ea6d1c6a54d2204cb52187f4ddc7e11fa17ec11af8`, `semantic_analysis: structure-only`): 403,499 AST nodes, 320 findings, 0 parsed modules, 0 BrowserWindow / preload / contextBridge / IPC observations. A string trace for `BrowserWindow` (`ev_ab7a22876b06d1d0d1b5ddd2a0d4a5a7df319a4cbe383bec5915407ecd3ec1ea`) matched nothing. 1,097 inventoried files stayed out of that analysis, including `main/chunks/main-BmBS5-Rb.js`. No runtime was observed. Static facts are not execution.

## Unknowns

- How the main process creates windows, preload, and IPC. The entry bundle did not yield those literals; the app chunk was not part of the completed analysis.
- Sync, accounts, and the keyring's actual secret names. `@napi-rs/keyring` is a dependency only.
- Whether PouchDB is the live database or only a bundled chunk.
- The local Koa server's routes. Koa is a chunk name, not a traced API.
- Plugin loading beyond the package manifests and `window.inkdrop.getExports()`.
- `math`, `mermaid`, and `markdown-emoji` are named for auto-install and were not in the inventoried `packages/` directory.

## Log

L1. 2026-11-30. "Usa el mcp de rea para hacerle ingenieria inversa a la aplicacion myInkDrop q tengo instalada por cierto"

L2. 2026-11-30. "Crea un plan usando odd y agregalo al repo"

L3. 2026-11-30. The installed app resolved to Flatpak Inkdrop 6.3.1, not to a MyInkDrop binary. The workspace root contains `asar-extracted/` and this plan. Product implementation stays unauthorized until a later request. `asar-extracted/` is the proprietary tree and is out of scope as source to copy.

L4. 2026-11-30. "Dale, arranca con el flujo odd"

L5. 2026-11-30. That reply accepts the pending T2 proposal. T3–T7 stay closed. Seam for T2 is `start(host)` as written on the T2 line. No prior commands exist, so there is no differential check against older behavior.

L6. 2026-11-30. T2 GREEN: `node --test test/shell.test.js` passed 1 test. Electron was declared and not installed. `asar-extracted/` stays gitignored and was not copied into `src/`.
