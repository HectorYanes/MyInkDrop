const assert = require("node:assert/strict");
const test = require("node:test");

const { validateTag } = require("../../src/tags/tag.model");

const NOW = 1_700_000_000_000;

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

test("accepts a tag with a known color", () => {
  assert.doesNotThrow(() => validateTag(tag()));
});

test("rejects a tag with an unknown color", () => {
  assert.throws(
    () => validateTag(tag({ color: "neon" })),
    (error) => {
      assert.match(error.errors.join("\n"), /color/);
      return true;
    },
  );
});
