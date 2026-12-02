const path = require("node:path");
const { app, BrowserWindow, dialog, ipcMain } = require("electron");

const { DocumentStore } = require("./documents");
const { NotesService } = require("./notes-service");
const { registerDocumentHandlers } = require("./ipc");
const { registerTransferHandlers } = require("./transfer-ipc");
const { createPrinter } = require("./note-printer");
const { CommandRegistry } = require("./commands");
const { PluginHost } = require("./plugins");
const { start } = require("./shell");

let store;
let pluginHost;

async function openShell() {
  store = new DocumentStore({
    path: path.join(app.getPath("userData"), "documents.db"),
  });
  const service = new NotesService({ store });
  service.ensureDefaultNotebook();
  registerDocumentHandlers({ ipcMain, service });
  registerTransferHandlers({
    ipcMain,
    service,
    dialog,
    printer: createPrinter(),
  });

  pluginHost = new PluginHost({
    commands: new CommandRegistry(),
    appVersion: app.getVersion(),
    services: { notes: service },
  });
  const pluginLoad = pluginHost.loadFromDirectory(path.join(app.getPath("userData"), "plugins"));
  for (const failure of pluginLoad.failed) {
    console.error(`[plugin:${failure.file}] ${failure.error}`);
  }
  await pluginHost.activateAll();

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
