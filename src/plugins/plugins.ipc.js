function registerPluginHandlers({ ipcMain, plugins } = {}) {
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
}

module.exports = { registerPluginHandlers };
