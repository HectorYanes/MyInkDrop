const path = require("node:path");
const { app, BrowserWindow, dialog, ipcMain, Menu } = require("electron");

const { DocumentStore } = require("../shared/document-store");
const { NotesService } = require("../notes/notes.service");
const { TagsService } = require("../tags/tags.service");
const { NotesRepository } = require("../notes/notes.repository");
const { NotebooksRepository } = require("../notebooks/notebooks.repository");
const { TagsRepository } = require("../tags/tags.repository");
const { registerDocumentHandlers } = require("../notes/notes.ipc");
const { registerTransferHandlers } = require("../main/transfer-ipc");
const { createPrinter } = require("../main/note-printer");
const { CommandRegistry } = require("../core/commands");
const { PluginHost } = require("../core/plugins");
const { registerAppHandlers } = require("./app.ipc");
const { start } = require("../main/shell");
const { copyMissingUserData } = require("../main/user-data");

let store;
let pluginHost;

function migrateLegacyUserData() {
  const oldDir = path.join(app.getPath("appData"), "my-ink-drop");
  const newDir = app.getPath("userData");
  if (path.resolve(oldDir) === path.resolve(newDir)) {
    return;
  }

  try {
    const copied = copyMissingUserData({ fromDir: oldDir, toDir: newDir });
    if (copied.length > 0) {
      console.log(`[user-data] migrated ${copied.join(", ")} from ${oldDir}`);
    }
  } catch (error) {
    console.error(`[user-data] migration failed: ${error.message}`);
  }
}

async function openShell() {
  migrateLegacyUserData();
  store = new DocumentStore({
    path: path.join(app.getPath("userData"), "documents.db"),
  });
  const notesRepository = new NotesRepository({ store });
  const notebooksRepository = new NotebooksRepository({ store });
  const tagsRepository = new TagsRepository({ store });
  const service = new NotesService({
    notes: notesRepository,
    notebooks: notebooksRepository,
    tags: tagsRepository,
  });
  const tagsService = new TagsService({ notes: notesRepository, tags: tagsRepository });
  service.ensureDefaultNotebook();
  registerDocumentHandlers({ ipcMain, service, tagsService });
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

  registerAppHandlers({
    ipcMain,
    plugins: pluginHost,
    appVersion: app.getVersion(),
    windowFromEvent: (event) => BrowserWindow.fromWebContents(event.sender),
  });

  return start({
    createWindow(options) {
      const window = new BrowserWindow({
        ...options,
        icon: path.join(__dirname, "..", "..", "assets", "noteworthy-app-icon.png"),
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

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  return openShell();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("before-quit", closeStore);

module.exports = { openShell };
