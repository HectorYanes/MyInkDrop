const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const {
  DocumentStore,
  DocumentValidationError,
  RevisionConflictError,
  newDocumentId,
  validateDocument,
} = require("../src/core/documents");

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

function book(overrides = {}) {
  return {
    _id: "book:inbox",
    name: "Inbox",
    updatedAt: NOW,
    createdAt: NOW,
    ...overrides,
  };
}

function tag(overrides = {}) {
  return {
    _id: "tag:work",
    name: "work",
    color: "blue",
    updatedAt: NOW,
    createdAt: NOW,
    ...overrides,
  };
}

function imageFile(overrides = {}) {
  return {
    _id: "file:logo",
    name: "logo.png",
    createdAt: NOW,
    contentType: "image/png",
    contentLength: 4,
    publicIn: ["note:abc123"],
    _attachments: {
      index: { content_type: "image/png", data: "iVBORw==" },
    },
    ...overrides,
  };
}

test("stores and reads a note with a generated revision", () => {
  const store = new DocumentStore();
  const stored = store.put(note());

  assert.match(stored._rev, /^1-[0-9a-f]{16}$/);
  assert.deepEqual(store.get("note:abc123"), stored);
  store.close();
});

test("rejects a document that breaks the schema contract", () => {
  const store = new DocumentStore();

  assert.throws(
    () => store.put(note({ body: undefined })),
    (error) => {
      assert.ok(error instanceof DocumentValidationError);
      assert.match(error.errors.join("\n"), /body/);
      return true;
    },
  );

  assert.throws(
    () => store.put(note({ status: "archived" })),
    (error) => {
      assert.match(error.errors.join("\n"), /status/);
      return true;
    },
  );

  assert.throws(
    () => store.put(note({ bookId: "notebook:1" })),
    (error) => {
      assert.match(error.errors.join("\n"), /bookId/);
      return true;
    },
  );

  store.close();
});

test("rejects unknown document types", () => {
  const store = new DocumentStore();

  assert.throws(
    () => store.put({ _id: "folder:x", name: "x" }),
    (error) => {
      assert.ok(error instanceof DocumentValidationError);
      assert.match(error.errors.join("\n"), /document type/);
      return true;
    },
  );

  store.close();
});

test("bumps the revision and rejects a stale revision", () => {
  const store = new DocumentStore();
  const first = store.put(note());
  const second = store.put({ ...first, title: "Hello again" });

  assert.equal(second._rev.split("-")[0], "2");
  assert.throws(
    () => store.put({ ...first, title: "Stale" }),
    (error) => {
      assert.ok(error instanceof RevisionConflictError);
      assert.equal(error.id, "note:abc123");
      assert.equal(error.currentRev, second._rev);
      return true;
    },
  );

  store.close();
});

test("lists only live documents of the requested type", () => {
  const store = new DocumentStore();
  store.put(book());
  store.put(tag());
  store.put(note());
  store.put(imageFile());

  assert.deepEqual(
    store.all("note").map((doc) => doc._id),
    ["note:abc123"],
  );

  store.remove("note:abc123");

  assert.deepEqual(store.all("note"), []);
  assert.deepEqual(
    store.all("book").map((doc) => doc._id),
    ["book:inbox"],
  );

  store.close();
});

test("records every write in the change feed", () => {
  const store = new DocumentStore();
  const first = store.put(note());
  store.put(book());
  store.remove("note:abc123");

  const initial = store.changes();
  assert.deepEqual(
    initial.results.map((change) => [change.seq, change.id, change.deleted ?? false]),
    [
      [1, "note:abc123", false],
      [2, "book:inbox", false],
      [3, "note:abc123", true],
    ],
  );
  assert.equal(initial.last_seq, 3);

  const delta = store.changes({ since: initial.last_seq });
  assert.deepEqual(delta.results, []);
  assert.equal(delta.last_seq, initial.last_seq);

  assert.equal(store.get("note:abc123"), undefined);
  assert.deepEqual(store.get("note:abc123", { includeDeleted: true }), {
    ...first,
    _rev: store.get("note:abc123", { includeDeleted: true })._rev,
    _deleted: true,
  });

  store.close();
});

test("validates file attachments and image MIME types", () => {
  const store = new DocumentStore();

  assert.throws(
    () => store.put(imageFile({ contentType: "application/pdf" })),
    (error) => {
      assert.match(error.errors.join("\n"), /contentType/);
      return true;
    },
  );

  assert.throws(
    () => store.put(imageFile({ _attachments: { index: { data: "x" } } })),
    (error) => {
      assert.match(error.errors.join("\n"), /_attachments/);
      return true;
    },
  );

  assert.equal(store.put(imageFile()).contentType, "image/png");
  store.close();
});

test("validates the optional book icon shape", () => {
  assert.throws(
    () => validateDocument(book({ icon: { type: "file", docId: "note:abc123" } })),
    (error) => {
      assert.match(error.errors.join("\n"), /icon/);
      return true;
    },
  );

  assert.doesNotThrow(() =>
    validateDocument(book({ icon: { type: "inline", svg: "<svg/>" } })),
  );
});

test("persists documents across reopen", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "noteworthy-store-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const databasePath = path.join(dir, "notes.db");

  const store = new DocumentStore({ path: databasePath });
  const stored = store.put(note());
  store.close();

  const reopened = new DocumentStore({ path: databasePath });
  assert.deepEqual(reopened.get("note:abc123"), stored);
  reopened.close();
});

test("generates prefixed document ids", () => {
  assert.match(newDocumentId("note"), /^note:[0-9a-f-]{36}$/);
  assert.match(newDocumentId("book"), /^book:[0-9a-f-]{36}$/);
  assert.throws(() => newDocumentId("folder"), /document type/);
});
