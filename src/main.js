const path = require("node:path");
const { app, BrowserWindow, ipcMain } = require("electron");

const { DocumentStore } = require("./documents");
const { NotesService } = require("./notes-service");
const { registerDocumentHandlers } = require("./ipc");
const { start } = require("./shell");

let store;

function openShell() {
  store = new DocumentStore({
    path: path.join(app.getPath("userData"), "documents.db"),
  });
  const service = new NotesService({ store });
  service.ensureDefaultNotebook();
  registerDocumentHandlers({ ipcMain, service });

  return start({
    createWindow(options) {
      const window = new BrowserWindow({
        ...options,
        webPreferences: {
          contextIsolation: true,
          nodeIntegration: false,
          preload: path.join(__dirname, "preload.js"),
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

function closeStore() {
  if (store) {
    store.close();
    store = undefined;
  }
}

app.whenReady().then(openShell);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("before-quit", closeStore);

module.exports = { openShell };
