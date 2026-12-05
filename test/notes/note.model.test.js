const assert = require("node:assert/strict");
const test = require("node:test");

const { DocumentValidationError } = require("../../src/shared/validation");
const { validateNote } = require("../../src/notes/note.model");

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

test("accepts a note that matches the schema contract", () => {
  assert.doesNotThrow(() => validateNote(note()));
});

test("rejects a note without a body", () => {
  assert.throws(
    () => validateNote(note({ body: undefined })),
    (error) => {
      assert.ok(error instanceof DocumentValidationError);
      assert.match(error.errors.join("\n"), /body/);
      return true;
    },
  );
});

test("rejects an unknown status", () => {
  assert.throws(
    () => validateNote(note({ status: "archived" })),
    (error) => {
      assert.match(error.errors.join("\n"), /status/);
      return true;
    },
  );
});

test("rejects a book id that is not a notebook reference", () => {
  assert.throws(
    () => validateNote(note({ bookId: "notebook:1" })),
    (error) => {
      assert.match(error.errors.join("\n"), /bookId/);
      return true;
    },
  );
});
