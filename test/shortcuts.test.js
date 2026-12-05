const assert = require("node:assert/strict");
const test = require("node:test");

const { ACTIONS, resolveShortcut } = require("../src/renderer/lib/shortcuts");

test("uses the platform modifier for editor mode shortcuts", () => {
  assert.equal(resolveShortcut({ key: "e", metaKey: true }, { isMac: true }), ACTIONS.toggleMode);
  assert.equal(resolveShortcut({ key: "E", metaKey: true }, { isMac: true }), ACTIONS.toggleMode);
  assert.equal(resolveShortcut({ key: "p", metaKey: true }, { isMac: true }), ACTIONS.split);

  assert.equal(resolveShortcut({ key: "e", ctrlKey: true }, { isMac: false }), ACTIONS.toggleMode);
  assert.equal(resolveShortcut({ key: "p", ctrlKey: true }, { isMac: false }), ACTIONS.split);

  assert.equal(resolveShortcut({ key: "e", ctrlKey: true }, { isMac: true }), null);
  assert.equal(resolveShortcut({ key: "e", metaKey: true }, { isMac: false }), null);
});

test("requires shift for distraction-free and ignores alt", () => {
  assert.equal(
    resolveShortcut({ key: "d", ctrlKey: true, shiftKey: true }, { isMac: false }),
    ACTIONS.distractionFree,
  );
  assert.equal(
    resolveShortcut({ key: "D", metaKey: true, shiftKey: true }, { isMac: true }),
    ACTIONS.distractionFree,
  );
  assert.equal(resolveShortcut({ key: "d", ctrlKey: true }, { isMac: false }), null);
  assert.equal(resolveShortcut({ key: "e", ctrlKey: true, altKey: true }, { isMac: false }), null);
  assert.equal(
    resolveShortcut({ key: "e", ctrlKey: true, shiftKey: true }, { isMac: false }),
    null,
  );
});

test("ignores plain keys and missing input", () => {
  assert.equal(resolveShortcut({ key: "e" }, { isMac: false }), null);
  assert.equal(resolveShortcut({ key: "p" }, { isMac: true }), null);
  assert.equal(resolveShortcut(undefined, { isMac: false }), null);
  assert.equal(resolveShortcut({}, { isMac: false }), null);
});
