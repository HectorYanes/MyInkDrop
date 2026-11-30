const assert = require("node:assert/strict");
const fs = require("node:fs");
const test = require("node:test");

const { start } = require("../src/shell");

test("starting the shell opens this app's renderer", () => {
  const calls = [];
  const host = {
    createWindow(options) {
      calls.push(options);
      return {
        loadFile(file) {
          calls.push(file);
        },
      };
    },
  };

  start(host);

  assert.deepEqual(calls[0], {
    title: "My Ink Drop",
    width: 1100,
    height: 720,
  });
  const document = fs.readFileSync(calls[1], "utf8");
  assert.match(document, /id="my-ink-drop"/);
});
