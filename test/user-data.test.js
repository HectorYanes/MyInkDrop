const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const { copyMissingUserData } = require("../src/main/user-data");

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "noteworthy-user-data-"));
}

test("copies the database and plugins into an empty directory", () => {
  const root = tempDir();
  const fromDir = path.join(root, "old");
  const toDir = path.join(root, "new");
  fs.mkdirSync(path.join(fromDir, "plugins"), { recursive: true });
  fs.writeFileSync(path.join(fromDir, "documents.db"), "old db");
  fs.writeFileSync(path.join(fromDir, "plugins", "hello.js"), "// plugin");

  const copied = copyMissingUserData({ fromDir, toDir });

  assert.deepEqual(copied.sort(), ["documents.db", "plugins"]);
  assert.equal(fs.readFileSync(path.join(toDir, "documents.db"), "utf8"), "old db");
  assert.equal(fs.readFileSync(path.join(toDir, "plugins", "hello.js"), "utf8"), "// plugin");
});

test("keeps data that already exists in the new directory", () => {
  const root = tempDir();
  const fromDir = path.join(root, "old");
  const toDir = path.join(root, "new");
  fs.mkdirSync(fromDir, { recursive: true });
  fs.mkdirSync(toDir, { recursive: true });
  fs.writeFileSync(path.join(fromDir, "documents.db"), "old db");
  fs.writeFileSync(path.join(toDir, "documents.db"), "new db");

  assert.deepEqual(copyMissingUserData({ fromDir, toDir }), []);
  assert.equal(fs.readFileSync(path.join(toDir, "documents.db"), "utf8"), "new db");
});

test("does nothing when directories match or the source is missing", () => {
  const root = tempDir();
  assert.deepEqual(copyMissingUserData({ fromDir: root, toDir: root }), []);
  assert.deepEqual(
    copyMissingUserData({ fromDir: path.join(root, "missing"), toDir: path.join(root, "new") }),
    [],
  );
  assert.equal(fs.existsSync(path.join(root, "new")), false);
});
