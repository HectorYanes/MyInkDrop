const assert = require("node:assert/strict");
const test = require("node:test");

const { MODES, normalizeMode, panels, toggleMode } = require("../src/renderer/lib/editor-mode");

test("offers edit, split, and view modes in order", () => {
  assert.deepEqual(MODES, ["edit", "split", "view"]);
});

test("normalizes unknown modes to split", () => {
  assert.equal(normalizeMode("edit"), "edit");
  assert.equal(normalizeMode("view"), "view");
  assert.equal(normalizeMode("split"), "split");
  assert.equal(normalizeMode("preview"), "split");
  assert.equal(normalizeMode(undefined), "split");
  assert.equal(normalizeMode(""), "split");
});

test("each mode shows only its panels", () => {
  assert.deepEqual(panels("edit"), { mode: "edit", editor: true, preview: false });
  assert.deepEqual(panels("split"), { mode: "split", editor: true, preview: true });
  assert.deepEqual(panels("view"), { mode: "view", editor: false, preview: true });
  assert.deepEqual(panels("nope"), { mode: "split", editor: true, preview: true });
});

test("toggle switches between edit and view", () => {
  assert.equal(toggleMode("edit"), "view");
  assert.equal(toggleMode("view"), "edit");
  assert.equal(toggleMode("split"), "edit");
  assert.equal(toggleMode("nope"), "edit");
});
