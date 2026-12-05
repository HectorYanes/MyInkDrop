const assert = require("node:assert/strict");
const test = require("node:test");

const { DocumentStore } = require("../src/core/documents");
const { NotesService } = require("../src/core/notes-service");
const { CHANNELS, registerDocumentHandlers } = require("../src/main/ipc");

function createBridge() {
  const handlers = new Map();
  const ipcMain = {
    handle(channel, handler) {
      handlers.set(channel, handler);
    },
  };
  const store = new DocumentStore();
  const service = new NotesService({ store, now: () => 1_000 });
  service.ensureDefaultNotebook();
  registerDocumentHandlers({ ipcMain, service });

  return {
    channels: [...handlers.keys()].sort(),
    invoke(channel, ...args) {
      const handler = handlers.get(channel);
      if (!handler) {
        throw new Error(`No handler registered for ${channel}`);
      }
      return handler({}, ...args);
    },
  };
}

test("registers every document channel", () => {
  const bridge = createBridge();
  assert.deepEqual(bridge.channels, [...CHANNELS].sort());
});

test("serves notebooks and notes over the bridge", () => {
  const bridge = createBridge();
  const inbox = bridge.invoke("documents:list-notebooks")[0];
  assert.equal(inbox._id, "book:inbox");

  const note = bridge.invoke("documents:create-note", { bookId: inbox._id, title: "Bridge" });
  assert.equal(bridge.invoke("documents:get-note", note._id).title, "Bridge");
  assert.deepEqual(
    bridge.invoke("documents:list-notes", { bookId: inbox._id }).map((item) => item._id),
    [note._id],
  );
});

test("saves edits, pin, and status over the bridge", () => {
  const bridge = createBridge();
  const note = bridge.invoke("documents:create-note", { title: "Task" });

  const saved = bridge.invoke("documents:save-note", { ...note, body: "# Body" });
  assert.equal(saved.body, "# Body");

  assert.equal(bridge.invoke("documents:set-pinned", { id: note._id, pinned: true }).pinned, true);
  assert.equal(
    bridge.invoke("documents:set-status", { id: note._id, status: "completed" }).status,
    "completed",
  );
});

test("adds and removes tags over the bridge", () => {
  const bridge = createBridge();
  const note = bridge.invoke("documents:create-note", { title: "Tagged" });

  const tagged = bridge.invoke("documents:add-tag", { noteId: note._id, name: "work" });
  assert.equal(tagged.tags.length, 1);
  assert.equal(bridge.invoke("documents:list-tags")[0].name, "work");

  const untagged = bridge.invoke("documents:remove-tag", {
    noteId: note._id,
    tagId: tagged.tags[0],
  });
  assert.deepEqual(untagged.tags, []);
});
