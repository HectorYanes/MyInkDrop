"use strict";

const WINDOW_COMMANDS = new Set(["minimize", "reload", "toggle-devtools", "close"]);

function registerAppHandlers({
  ipcMain,
  plugins,
  appVersion = "0.0.1",
  windowFromEvent,
} = {}) {
  ipcMain.handle("app:info", () => ({ name: "Noteworthy", version: appVersion }));

  ipcMain.handle("app:plugins", () => {
    if (!plugins || typeof plugins.list !== "function") {
      return [];
    }
    try {
      return plugins.list();
    } catch {
      return [];
    }
  });

  ipcMain.handle("app:window-command", (event, command) => {
    if (!WINDOW_COMMANDS.has(command)) {
      return false;
    }
    const window = windowFromEvent?.(event);
    if (!window) {
      return false;
    }

    if (command === "minimize") {
      window.minimize();
    } else if (command === "reload") {
      window.reload();
    } else if (command === "toggle-devtools") {
      window.webContents.toggleDevTools();
    } else if (command === "close") {
      window.close();
    }
    return true;
  });
}

module.exports = { registerAppHandlers, WINDOW_COMMANDS };
