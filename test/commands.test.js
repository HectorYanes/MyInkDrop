const assert = require("node:assert/strict");
const test = require("node:test");

const { CommandRegistry } = require("../src/plugins/commands");

test("registers and executes commands", () => {
  const registry = new CommandRegistry();
  registry.register("hello", (name) => `hi ${name}`);

  assert.equal(registry.execute("hello", "you"), "hi you");
  assert.deepEqual(registry.list(), ["hello"]);
  assert.equal(registry.has("hello"), true);
});

test("rejects duplicate and invalid commands", () => {
  const registry = new CommandRegistry();
  registry.register("hello", () => "hi");

  assert.throws(() => registry.register("hello", () => "again"), /already registered/);
  assert.throws(() => registry.register("", () => {}), /command id is required/);
  assert.throws(() => registry.register("empty", "not a function"), /needs a handler/);
});

test("throws for unknown commands", () => {
  const registry = new CommandRegistry();
  assert.throws(() => registry.execute("missing"), /unknown command: missing/);
});

test("removes commands by id and prefix", () => {
  const registry = new CommandRegistry();
  registry.register("hello:a", () => {});
  registry.register("hello:b", () => {});
  registry.register("other:a", () => {});

  assert.equal(registry.remove("hello:a"), true);
  assert.equal(registry.remove("hello:a"), false);
  assert.equal(registry.removeByPrefix("hello:"), 1);
  assert.deepEqual(registry.list(), ["other:a"]);
});
