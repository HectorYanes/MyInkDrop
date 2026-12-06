const assert = require("node:assert/strict");
const test = require("node:test");

const { validateFile } = require("../../src/files/file.model");

const NOW = 1_700_000_000_000;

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

test("accepts an image attachment", () => {
  assert.doesNotThrow(() => validateFile(imageFile()));
});

test("rejects a non-image MIME type", () => {
  assert.throws(
    () => validateFile(imageFile({ contentType: "application/pdf" })),
    (error) => {
      assert.match(error.errors.join("\n"), /contentType/);
      return true;
    },
  );
});

test("rejects malformed attachments", () => {
  assert.throws(
    () => validateFile(imageFile({ _attachments: { index: { data: "x" } } })),
    (error) => {
      assert.match(error.errors.join("\n"), /_attachments/);
      return true;
    },
  );
});
