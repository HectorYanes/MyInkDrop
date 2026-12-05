const assert = require("node:assert/strict");
const test = require("node:test");

const { DocumentStore } = require("../../src/shared/document-store");
const { NotesRepository } = require("../../src/notes/notes.repository");

const NOW = 1_700_000_000_000;

function note(overrides = {}) {
  return {
    _id: "note:abc123",
    bookId: "book:inbox",
    title: "Hello",
    doctype: "markdown",
    body: "# Hello",
    updatedAt: NOW,
    createdAt: NOW,
    timestamp: NOW,
    ...overrides,
  };
}

test("validates a note before writing it", () => {
  const store = new DocumentStore();
  const repository = new NotesRepository({ store });

  assert.throws(() => repository.put(note({ status: "archived" })), /status/);
  store.close();
});

test("persists a valid note and reads it back", () => {
  const store = new DocumentStore();
  const repository = new NotesRepository({ store });

  const stored = repository.put(note());
  assert.match(stored._rev, /^1-/);
  assert.deepEqual(repository.get("note:abc123"), stored);
  assert.deepEqual(
    repository.all().map((doc) => doc._id),
    ["note:abc123"],
  );

  store.close();
});

test("generates note ids with the note prefix", () => {
  const store = new DocumentStore();
  const repository = new NotesRepository({ store });

  assert.match(repository.newId(), /^note:[0-9a-f-]{36}$/);
  store.close();
});
