const assert = require("node:assert/strict");
const test = require("node:test");

const { validateBook } = require("../../src/notebooks/notebook.model");

const NOW = 1_700_000_000_000;

function book(overrides = {}) {
  return {
    _id: "book:inbox",
    name: "Inbox",
    updatedAt: NOW,
    createdAt: NOW,
    ...overrides,
  };
}

test("accepts a notebook without an icon", () => {
  assert.doesNotThrow(() => validateBook(book()));
});

test("accepts an inline svg icon", () => {
  assert.doesNotThrow(() =>
    validateBook(book({ icon: { type: "inline", svg: "<svg/>" } })),
  );
});

test("rejects an icon that points at a non-file document", () => {
  assert.throws(
    () => validateBook(book({ icon: { type: "file", docId: "note:abc123" } })),
    (error) => {
      assert.match(error.errors.join("\n"), /icon/);
      return true;
    },
  );
});
