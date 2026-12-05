const assert = require("node:assert/strict");
const test = require("node:test");

const { DocumentStore } = require("../src/core/documents");
const { NotesService } = require("../src/core/notes-service");

function createService() {
  const store = new DocumentStore();
  let clock = 1_000;
  const service = new NotesService({ store, now: () => clock });
  return {
    store,
    service,
    tick(value) {
      clock = value;
    },
  };
}

test("seeds a default Inbox notebook once", () => {
  const { service } = createService();
  const first = service.ensureDefaultNotebook();
  const second = service.ensureDefaultNotebook();

  assert.equal(first._id, "book:inbox");
  assert.equal(first.name, "Inbox");
  assert.equal(second._rev, first._rev);
});

test("creates a note with the model defaults", () => {
  const { service } = createService();
  const note = service.createNote({ bookId: "book:inbox", title: "First" });

  assert.match(note._id, /^note:[0-9a-f-]{36}$/);
  assert.equal(note.doctype, "markdown");
  assert.equal(note.body, "");
  assert.deepEqual(note.tags, []);
  assert.equal(note.pinned, false);
  assert.equal(note.status, "none");
  assert.equal(note.share, "private");
  assert.equal(note.updatedAt, 1_000);
  assert.deepEqual(
    service.listNotes({ bookId: "book:inbox" }).map((item) => item._id),
    [note._id],
  );
});

test("lists notes for one notebook, pinned first and newest first", () => {
  const { service, tick } = createService();
  const older = service.createNote({ bookId: "book:inbox", title: "Older" });
  tick(2_000);
  const newer = service.createNote({ bookId: "book:inbox", title: "Newer" });
  tick(3_000);
  const other = service.createNote({ bookId: "book:work", title: "Other" });

  assert.deepEqual(
    service.listNotes({ bookId: "book:inbox" }).map((item) => item._id),
    [newer._id, older._id],
  );
  assert.deepEqual(
    service.listNotes({ bookId: "book:work" }).map((item) => item._id),
    [other._id],
  );

  tick(4_000);
  service.setPinned(older._id, true);

  assert.deepEqual(
    service.listNotes({ bookId: "book:inbox" }).map((item) => item._id),
    [older._id, newer._id],
  );
});

test("saves edits and bumps the revision", () => {
  const { service, tick } = createService();
  const note = service.createNote({ bookId: "book:inbox", title: "Draft" });
  tick(2_000);
  const saved = service.saveNote({ ...note, title: "Final", body: "# Done" });

  assert.equal(saved.title, "Final");
  assert.equal(saved.updatedAt, 2_000);
  assert.equal(saved.timestamp, 2_000);
  assert.equal(saved._rev.split("-")[0], "2");
  assert.equal(service.getNote(note._id).title, "Final");
});

test("toggles pin and status", () => {
  const { service } = createService();
  const note = service.createNote({ bookId: "book:inbox", title: "Task" });

  assert.equal(service.setPinned(note._id, true).pinned, true);
  assert.equal(service.setStatus(note._id, "completed").status, "completed");
});

test("adds and removes tags, creating a tag document once", () => {
  const { service } = createService();
  const note = service.createNote({ bookId: "book:inbox", title: "Tagged" });

  const tagged = service.addTag(note._id, "work");
  assert.equal(tagged.tags.length, 1);
  const tagId = tagged.tags[0];
  assert.match(tagId, /^tag:[0-9a-f-]{36}$/);
  assert.equal(service.listTags()[0].name, "work");
  assert.equal(service.listTags()[0].color, "default");

  const again = service.addTag(note._id, "work");
  assert.deepEqual(again.tags, [tagId]);
  assert.equal(service.listTags().length, 1);

  const untagged = service.removeTag(note._id, tagId);
  assert.deepEqual(untagged.tags, []);
});

test("rejects a tag with a blank name and a missing note", () => {
  const { service } = createService();
  const note = service.createNote({ bookId: "book:inbox", title: "Task" });

  assert.throws(() => service.addTag(note._id, "   "), /tag name is required/);
  assert.throws(() => service.getNote("note:missing"), /Note not found/);
  assert.throws(() => service.setPinned("note:missing", true), /Note not found/);
});

test("sorts notebooks by order and then by name", () => {
  const { store, service } = createService();
  const now = 1_000;
  store.put({ _id: "book:zeta", name: "Zeta", updatedAt: now, createdAt: now });
  store.put({ _id: "book:alpha", name: "Alpha", updatedAt: now, createdAt: now });
  store.put({ _id: "book:first", name: "First", order: -1, updatedAt: now, createdAt: now });

  assert.deepEqual(
    service.listNotebooks().map((book) => book.name),
    ["First", "Alpha", "Zeta"],
  );
});
