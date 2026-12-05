const assert = require("node:assert/strict");
const test = require("node:test");

const views = {
  editor: require("../../src/editor/editor.view"),
  library: require("../../src/library/library.view"),
  menu: require("../../src/menu/menu.view"),
  notes: require("../../src/notes/notes.view"),
  preview: require("../../src/preview/preview.view"),
  tags: require("../../src/tags/tags.view"),
  transfer: require("../../src/transfer/transfer.view"),
};

test("every renderer feature view exposes a mount contract", () => {
  for (const [name, view] of Object.entries(views)) {
    assert.equal(typeof view.mount, "function", `${name} exposes mount`);
  }
});

test("the library view owns the status filter labels", () => {
  assert.deepEqual(
    views.library.STATUS_ITEMS.map((item) => item.value),
    ["active", "onHold", "completed", "dropped"],
  );
});
