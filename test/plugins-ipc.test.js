const assert = require("node:assert/strict");
const test = require("node:test");

const { registerPluginHandlers } = require("../src/plugins/plugins.ipc");

function fakeIpcMain() {
  const handlers = new Map();
  return {
    handlers,
    handle(channel, handler) {
      handlers.set(channel, handler);
    },
  };
}

test("lists loaded plugins over the bridge", () => {
  const ipcMain = fakeIpcMain();
  registerPluginHandlers({
    ipcMain,
    plugins: { list: () => [{ name: "smoke", version: "0.0.1", active: true }] },
  });

  assert.deepEqual(ipcMain.handlers.get("app:plugins")(), [
    { name: "smoke", version: "0.0.1", active: true },
  ]);
});

test("returns an empty list when the host is missing or fails", () => {
  const missing = fakeIpcMain();
  registerPluginHandlers({ ipcMain: missing });
  assert.deepEqual(missing.handlers.get("app:plugins")(), []);

  const failing = fakeIpcMain();
  registerPluginHandlers({
    ipcMain: failing,
    plugins: {
      list() {
        throw new Error("boom");
      },
    },
  });
  assert.deepEqual(failing.handlers.get("app:plugins")(), []);
});
