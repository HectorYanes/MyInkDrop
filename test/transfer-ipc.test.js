const assert = require("node:assert/strict");
const test = require("node:test");

const { DocumentStore } = require("../src/core/documents");
const { NotesService } = require("../src/core/notes-service");
const { TRANSFER_CHANNELS, registerTransferHandlers } = require("../src/main/transfer-ipc");

function createHarness() {
  const handlers = new Map();
  const ipcMain = {
    handle(channel, handler) {
      handlers.set(channel, handler);
    },
  };

  const dialogCalls = [];
  const dialogResults = [];
  const dialog = {
    async showOpenDialog(options) {
      dialogCalls.push({ kind: "open", options });
      return dialogResults.shift() ?? { canceled: true, filePaths: [] };
    },
    async showSaveDialog(options) {
      dialogCalls.push({ kind: "save", options });
      return dialogResults.shift() ?? { canceled: true };
    },
  };

  const files = new Map();
  const fileSystem = {
    async readFile(filePath) {
      if (!files.has(filePath)) {
        throw new Error(`ENOENT: ${filePath}`);
      }
      return files.get(filePath);
    },
    async writeFile(filePath, content) {
      files.set(filePath, content);
    },
  };

  const printerCalls = [];
  const printer = {
    async exportPdf(html, filePath) {
      printerCalls.push({ kind: "pdf", html, filePath });
    },
    async print(html) {
      printerCalls.push({ kind: "print", html });
      return { success: true };
    },
  };

  const store = new DocumentStore();
  const service = new NotesService({ store, now: () => 1_000 });
  service.ensureDefaultNotebook();

  registerTransferHandlers({ ipcMain, service, dialog, printer, fileSystem });

  return {
    channels: [...handlers.keys()].sort(),
    dialogCalls,
    dialogResults,
    files,
    printerCalls,
    service,
    store,
    invoke(channel, ...args) {
      const handler = handlers.get(channel);
      if (!handler) {
        throw new Error(`No handler registered for ${channel}`);
      }
      return handler({}, ...args);
    },
  };
}

test("registers every transfer channel", () => {
  const harness = createHarness();
  assert.deepEqual(harness.channels, [...TRANSFER_CHANNELS].sort());
});

test("imports markdown files into the chosen notebook", async () => {
  const harness = createHarness();
  harness.files.set("/tmp/one.md", "# Imported\n\nBody");
  harness.files.set("/tmp/two.md", "no heading here");
  harness.dialogResults.push({
    canceled: false,
    filePaths: ["/tmp/one.md", "/tmp/two.md"],
  });

  const notes = await harness.invoke("transfer:import-markdown", { bookId: "book:inbox" });

  assert.deepEqual(
    notes.map((note) => [note.title, note.body, note.bookId]),
    [
      ["Imported", "# Imported\n\nBody", "book:inbox"],
      ["two", "no heading here", "book:inbox"],
    ],
  );
  assert.deepEqual(
    harness.service.listNotes({ bookId: "book:inbox" }).map((note) => note.title).sort(),
    ["Imported", "two"],
  );
});

test("imports html files by converting them to markdown", async () => {
  const harness = createHarness();
  harness.files.set(
    "/tmp/page.html",
    "<title>Page</title><body><h1>Heading</h1><p>Hello <strong>bold</strong></p></body>",
  );
  harness.dialogResults.push({ canceled: false, filePaths: ["/tmp/page.html"] });

  const [note] = await harness.invoke("transfer:import-html");

  assert.equal(note.title, "Page");
  assert.equal(note.body, "# Heading\n\nHello **bold**");
});

test("returns an empty list when import is canceled", async () => {
  const harness = createHarness();
  harness.dialogResults.push({ canceled: true, filePaths: [] });

  assert.deepEqual(await harness.invoke("transfer:import-markdown"), []);
});

test("exports a note as markdown with a sanitized default name", async () => {
  const harness = createHarness();
  const note = harness.service.createNote({ title: "A/B", body: "# Hi" });
  harness.dialogResults.push({ canceled: false, filePath: "/tmp/out.md" });

  const result = await harness.invoke("transfer:export-markdown", { noteId: note._id });

  assert.deepEqual(result, { saved: true, filePath: "/tmp/out.md" });
  assert.equal(harness.files.get("/tmp/out.md"), "# Hi\n");
  const saveCall = harness.dialogCalls.find((call) => call.kind === "save");
  assert.equal(saveCall.options.defaultPath, "A-B.md");
});

test("exports a note as html with the rendered body", async () => {
  const harness = createHarness();
  const note = harness.service.createNote({ title: "Doc", body: "**bold**" });
  harness.dialogResults.push({ canceled: false, filePath: "/tmp/out.html" });

  const result = await harness.invoke("transfer:export-html", { noteId: note._id });

  assert.equal(result.saved, true);
  const html = harness.files.get("/tmp/out.html");
  assert.match(html, /<title>Doc<\/title>/);
  assert.match(html, /<strong>bold<\/strong>/);
});

test("does not write when export is canceled", async () => {
  const harness = createHarness();
  const note = harness.service.createNote({ title: "Doc" });
  harness.dialogResults.push({ canceled: true });

  const result = await harness.invoke("transfer:export-markdown", { noteId: note._id });

  assert.deepEqual(result, { saved: false });
  assert.equal(harness.files.size, 0);
});

test("exports a note as pdf through the printer adapter", async () => {
  const harness = createHarness();
  const note = harness.service.createNote({ title: "Report", body: "# Report" });
  harness.dialogResults.push({ canceled: false, filePath: "/tmp/out.pdf" });

  const result = await harness.invoke("transfer:export-pdf", { noteId: note._id });

  assert.deepEqual(result, { saved: true, filePath: "/tmp/out.pdf" });
  assert.equal(harness.printerCalls.length, 1);
  assert.equal(harness.printerCalls[0].kind, "pdf");
  assert.equal(harness.printerCalls[0].filePath, "/tmp/out.pdf");
  assert.match(harness.printerCalls[0].html, /<h1>Report<\/h1>/);
  const saveCall = harness.dialogCalls.find((call) => call.kind === "save");
  assert.equal(saveCall.options.defaultPath, "Report.pdf");
});

test("prints a note through the printer adapter", async () => {
  const harness = createHarness();
  const note = harness.service.createNote({ title: "Print me" });

  const result = await harness.invoke("transfer:print-note", { noteId: note._id });

  assert.deepEqual(result, { printed: true, failureReason: undefined });
  assert.equal(harness.printerCalls[0].kind, "print");
});

test("rejects exports for a missing note", async () => {
  const harness = createHarness();
  await assert.rejects(
    () => harness.invoke("transfer:export-markdown", { noteId: "note:missing" }),
    /Note not found/,
  );
});
