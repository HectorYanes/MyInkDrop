const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const {
  DocumentStore,
  RevisionConflictError,
  newDocumentId,
} = require("../../src/shared/document-store");

test("stores and reads a document with a generated revision", () => {
  const store = new DocumentStore();
  const stored = store.put({ _id: "note:abc123", body: "# Hello" });

  assert.match(stored._rev, /^1-[0-9a-f]{16}$/);
  assert.deepEqual(store.get("note:abc123"), stored);
  store.close();
});

test("bumps the revision and rejects a stale revision", () => {
  const store = new DocumentStore();
  const first = store.put({ _id: "note:abc123", body: "one" });
  const second = store.put({ ...first, body: "two" });

  assert.equal(second._rev.split("-")[0], "2");
  assert.throws(
    () => store.put({ ...first, body: "stale" }),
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
  store.put({ _id: "book:inbox", name: "Inbox" });
  store.put({ _id: "tag:work", name: "work" });
  store.put({ _id: "note:abc123", body: "# Hello" });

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
  const first = store.put({ _id: "note:abc123", body: "one" });
  store.put({ _id: "book:inbox", name: "Inbox" });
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

test("persists documents across reopen", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "noteworthy-store-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const databasePath = path.join(dir, "notes.db");

  const store = new DocumentStore({ path: databasePath });
  const stored = store.put({ _id: "note:abc123", body: "one" });
  store.close();

  const reopened = new DocumentStore({ path: databasePath });
  assert.deepEqual(reopened.get("note:abc123"), stored);
  reopened.close();
});

test("generates prefixed document ids and rejects unknown types", () => {
  assert.match(newDocumentId("note"), /^note:[0-9a-f-]{36}$/);
  assert.match(newDocumentId("book"), /^book:[0-9a-f-]{36}$/);
  assert.throws(() => newDocumentId("folder"), /document type/);

  const store = new DocumentStore();
  assert.throws(() => store.all("folder"), /document type/);
  store.close();
});
