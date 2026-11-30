const { app, BrowserWindow } = require("electron");
const { start } = require("./shell");

function openShell() {
  return start({
    createWindow(options) {
      const window = new BrowserWindow({
        ...options,
        webPreferences: {
          contextIsolation: true,
          nodeIntegration: false,
        },
      });
      return {
        loadFile(file) {
          return window.loadFile(file);
        },
      };
    },
  });
}

app.whenReady().then(openShell);

module.exports = { openShell };
