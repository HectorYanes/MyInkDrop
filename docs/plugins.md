# My Ink Drop plugins

My Ink Drop loads plugins from the `plugins/` directory inside the app's user-data
folder. Each `*.js` file in that directory is a CommonJS module that exports one
plugin object. Files that fail to load are reported and skipped; they never stop
the app or the other plugins.

This boundary is original to My Ink Drop. It is not a compatibility layer for
Inkdrop packages.

## Plugin shape

```js
module.exports = {
  name: "word-count",
  version: "1.0.0",
  engines: { myinkdrop: "^0.0.1" },
  activate(context) {
    context.registerCommand("count", () => "…");
    return { count: () => 0 };
  },
  deactivate() {},
};
```

- `name` is required and unique. Loading a second plugin with the same name is
  rejected.
- `version` is required.
- `engines.myinkdrop` is an optional range checked against the running app
  version. Supported forms: `*`, an exact version, `^1.2.3`, and `>=1.2.3`.
  A plugin whose range excludes the app is kept inactive with an error in
  `PluginHost.list()`.
- `activate(context)` may be async. It can return an exports object.
- `deactivate()` is optional and may be async.

## Context

`activate` receives a frozen context:

| Field | Description |
| --- | --- |
| `name` | The plugin's own name. |
| `version` | The running app version. |
| `log(message)` | Writes a line prefixed with `[plugin:<name>]`. |
| `registerCommand(id, handler)` | Registers `plugin:<name>:<id>` in the app command registry. |
| `notes` | The notes service, for reading and creating notes. |

Commands registered through the context are namespaced and are removed
automatically when the plugin deactivates or when its activation fails.

## Lifecycle guarantees

- A plugin that throws during activation is marked inactive, its partially
  registered commands are rolled back, and the remaining plugins still activate.
- `PluginHost.getExports()` returns the exports of active plugins only.
- `PluginHost.deactivate(name)` calls the plugin's `deactivate()` and removes its
  commands.
- `PluginHost.deactivateAll()` stops every active plugin.

Plugins run in the main process. The renderer does not receive direct access to
them.
