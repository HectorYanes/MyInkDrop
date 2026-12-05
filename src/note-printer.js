const { randomUUID } = require("node:crypto");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");

function createPrinter({
  createWindow,
  fileSystem = fs,
  tempDir = os.tmpdir(),
  randomName = () => `noteworthy-print-${randomUUID()}.html`,
} = {}) {
  const openWindow =
    createWindow ??
    (() => {
      const { BrowserWindow } = require("electron");
      return new BrowserWindow({
        show: false,
        webPreferences: {
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: true,
        },
      });
    });

  async function withDocument(html, run) {
    const file = path.join(tempDir, randomName());
    await fileSystem.writeFile(file, html, "utf8");
    const window = openWindow();
    try {
      await window.loadFile(file);
      return await run(window);
    } finally {
      window.destroy();
      await fileSystem.rm(file, { force: true });
    }
  }

  return {
    exportPdf(html, filePath) {
      return withDocument(html, async (window) => {
        const data = await window.webContents.printToPDF({
          pageSize: "A4",
          printBackground: true,
        });
        await fileSystem.writeFile(filePath, data);
      });
    },
    print(html) {
      return withDocument(
        html,
        (window) =>
          new Promise((resolve) => {
            window.webContents.print(
              { printBackground: true },
              (success, failureReason) => resolve({ success, failureReason }),
            );
          }),
      );
    },
  };
}

module.exports = { createPrinter };
