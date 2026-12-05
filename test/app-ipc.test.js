const assert = require("node:assert/strict");
const test = require("node:test");

const { registerAppHandlers } = require("../src/main/app-ipc");

function fakeIpcMain() {
  const handlers = new Map();
  return {
    handlers,
    handle(channel, handler) {
      handlers.set(channel, handler);
    },
  };
}

function fakeWindow() {
  return {
    minimized: false,
    reloaded: false,
    closed: false,
    webContents: {
      devtools: false,
      toggleDevTools() {
        this.devtools = true;
      },
    },
    minimize() {
      this.minimized = true;
    },
    reload() {
      this.reloaded = true;
    },
    close() {
      this.closed = true;
    },
  };
}

test("registers app info and plugin listings", () => {
  const ipcMain = fakeIpcMain();
  registerAppHandlers({
    ipcMain,
    plugins: { list: () => [{ name: "smoke", version: "0.0.1", active: true }] },
    appVersion: "1.2.3",
    windowFromEvent: () => fakeWindow(),
  });

  assert.deepEqual(ipcMain.handlers.get("app:info")(), {
    name: "Noteworthy",
    version: "1.2.3",
  });
  assert.deepEqual(ipcMain.handlers.get("app:plugins")(), [
    { name: "smoke", version: "0.0.1", active: true },
  ]);
});

test("window commands reach the sender window and reject unknown commands", () => {
  const ipcMain = fakeIpcMain();
  const window = fakeWindow();
  registerAppHandlers({
    ipcMain,
    plugins: { list: () => [] },
    appVersion: "1.2.3",
    windowFromEvent: () => window,
  });
  const run = ipcMain.handlers.get("app:window-command");

  assert.equal(run({}, "minimize"), true);
  assert.equal(run({}, "reload"), true);
  assert.equal(run({}, "toggle-devtools"), true);
  assert.equal(run({}, "close"), true);
  assert.equal(run({}, "launch-missiles"), false);

  assert.equal(window.minimized, true);
  assert.equal(window.reloaded, true);
  assert.equal(window.webContents.devtools, true);
  assert.equal(window.closed, true);
});

test("a missing window makes window commands a no-op", () => {
  const ipcMain = fakeIpcMain();
  registerAppHandlers({
    ipcMain,
    plugins: { list: () => [] },
    appVersion: "1.2.3",
    windowFromEvent: () => undefined,
  });

  assert.equal(ipcMain.handlers.get("app:window-command")({}, "minimize"), false);
});
