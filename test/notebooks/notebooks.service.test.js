const assert = require("node:assert/strict");
const test = require("node:test");

const { createWiredService } = require("../support/service");

function createService() {
  let clock = 1_000;
  const { store, notebooksService } = createWiredService({ now: () => clock });
  return {
    store,
    notebooksService,
    tick(value) {
      clock = value;
    },
  };
}

test("seeds a default Inbox notebook once", () => {
  const { notebooksService } = createService();
  const first = notebooksService.ensureDefaultNotebook();
  const second = notebooksService.ensureDefaultNotebook();

  assert.equal(first._id, "book:inbox");
  assert.equal(first.name, "Inbox");
  assert.equal(second._rev, first._rev);
});

test("sorts notebooks by order and then by name", () => {
  const { store, notebooksService } = createService();
  const now = 1_000;
  store.put({ _id: "book:zeta", name: "Zeta", updatedAt: now, createdAt: now });
  store.put({ _id: "book:alpha", name: "Alpha", updatedAt: now, createdAt: now });
  store.put({ _id: "book:first", name: "First", order: -1, updatedAt: now, createdAt: now });

  assert.deepEqual(
    notebooksService.listNotebooks().map((book) => book.name),
    ["First", "Alpha", "Zeta"],
  );
});
