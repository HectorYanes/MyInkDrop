const fs = require("node:fs/promises");
const path = require("node:path");

const {
  htmlToMarkdown,
  noteToHtml,
  noteToMarkdown,
  sanitizeFileName,
  titleFromHtml,
  titleFromMarkdown,
} = require("./transfer.service");

const TRANSFER_CHANNELS = [
  "transfer:import-markdown",
  "transfer:import-html",
  "transfer:export-markdown",
  "transfer:export-html",
  "transfer:export-pdf",
  "transfer:print-note",
];

function registerTransferHandlers({
  ipcMain,
  service,
  dialog,
  printer,
  fileSystem = fs,
  pathModule = path,
}) {
  const openFiles = async ({ title, filterName, extensions }) => {
    const result = await dialog.showOpenDialog({
      title,
      properties: ["openFile", "multiSelections"],
      filters: [{ name: filterName, extensions }],
    });
    if (result.canceled || !Array.isArray(result.filePaths)) {
      return [];
    }
    return result.filePaths;
  };

  const importFiles = async ({ bookId, title, filterName, extensions, toNote }) => {
    const filePaths = await openFiles({ title, filterName, extensions });
    const notes = [];
    for (const filePath of filePaths) {
      const source = await fileSystem.readFile(filePath, "utf8");
      const fallback = pathModule.basename(filePath, pathModule.extname(filePath));
      const { noteTitle, body } = toNote(source, fallback);
      notes.push(
        service.createNote({
          bookId: bookId ?? "book:inbox",
          title: noteTitle,
          body,
        }),
      );
    }
    return notes;
  };

  const saveAs = async ({ title, defaultPath, filterName, extension }) => {
    const result = await dialog.showSaveDialog({
      title,
      defaultPath,
      filters: [{ name: filterName, extensions: [extension] }],
    });
    if (result.canceled || !result.filePath) {
      return undefined;
    }
    return result.filePath;
  };

  const exportNote = async ({ noteId, title, extension, filterName, serialize }) => {
    const note = service.getNote(noteId);
    const filePath = await saveAs({
      title,
      defaultPath: `${sanitizeFileName(note.title)}.${extension}`,
      filterName,
      extension,
    });
    if (!filePath) {
      return { saved: false };
    }
    await fileSystem.writeFile(filePath, serialize(note), "utf8");
    return { saved: true, filePath };
  };

  ipcMain.handle("transfer:import-markdown", (_event, options = {}) =>
    importFiles({
      bookId: options.bookId,
      title: "Import Markdown",
      filterName: "Markdown Files",
      extensions: ["md", "markdown", "txt"],
      toNote: (source, fallback) => ({
        noteTitle: titleFromMarkdown(source, fallback),
        body: source,
      }),
    }),
  );

  ipcMain.handle("transfer:import-html", (_event, options = {}) =>
    importFiles({
      bookId: options.bookId,
      title: "Import HTML",
      filterName: "HTML Files",
      extensions: ["html", "htm"],
      toNote: (source, fallback) => ({
        noteTitle: titleFromHtml(source, fallback),
        body: htmlToMarkdown(source),
      }),
    }),
  );

  ipcMain.handle("transfer:export-markdown", (_event, { noteId } = {}) =>
    exportNote({
      noteId,
      title: "Save Markdown File",
      extension: "md",
      filterName: "Markdown Files",
      serialize: noteToMarkdown,
    }),
  );

  ipcMain.handle("transfer:export-html", (_event, { noteId } = {}) =>
    exportNote({
      noteId,
      title: "Save HTML file",
      extension: "html",
      filterName: "HTML Files",
      serialize: noteToHtml,
    }),
  );

  ipcMain.handle("transfer:export-pdf", async (_event, { noteId } = {}) => {
    const note = service.getNote(noteId);
    const filePath = await saveAs({
      title: "Save PDF file",
      defaultPath: `${sanitizeFileName(note.title)}.pdf`,
      filterName: "PDF Files",
      extension: "pdf",
    });
    if (!filePath) {
      return { saved: false };
    }
    await printer.exportPdf(noteToHtml(note), filePath);
    return { saved: true, filePath };
  });

  ipcMain.handle("transfer:print-note", async (_event, { noteId } = {}) => {
    const note = service.getNote(noteId);
    const result = await printer.print(noteToHtml(note));
    return {
      printed: Boolean(result?.success),
      failureReason: result?.failureReason,
    };
  });
}

module.exports = { TRANSFER_CHANNELS, registerTransferHandlers };
