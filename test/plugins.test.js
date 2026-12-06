const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const { CommandRegistry } = require("../src/plugins/commands");
const { PluginHost, satisfiesEngine } = require("../src/plugins/plugins.host");

function createHost(appVersion = "1.4.0") {
  const commands = new CommandRegistry();
  const host = new PluginHost({ commands, appVersion, logger: { log() {} } });
  return { commands, host };
}

test("checks engine ranges against the app version", () => {
  assert.equal(satisfiesEngine("*", "1.4.0"), true);
  assert.equal(satisfiesEngine("^1.2.0", "1.4.0"), true);
  assert.equal(satisfiesEngine("^1.2.0", "2.0.0"), false);
  assert.equal(satisfiesEngine("^0.0.1", "0.0.1"), true);
  assert.equal(satisfiesEngine("^0.0.1", "0.1.0"), false);
  assert.equal(satisfiesEngine(">=1.0.0", "1.4.0"), true);
  assert.equal(satisfiesEngine(">=1.0.0", "0.9.0"), false);
  assert.equal(satisfiesEngine("1.4.0", "1.4.0"), true);
  assert.equal(satisfiesEngine("1.4.0", "1.4.1"), false);
  assert.equal(satisfiesEngine(undefined, "1.4.0"), true);
});

test("activates a plugin and namespaces its commands", async () => {
  const { commands, host } = createHost();
  let deactivations = 0;

  host.load({
    name: "greeter",
    version: "1.0.0",
    engines: { noteworthy: "^1.0.0" },
    activate(context) {
      assert.equal(context.name, "greeter");
      assert.equal(context.version, "1.4.0");
      context.registerCommand("hello", (name) => `hi ${name}`);
      return { greet: (name) => `hi ${name}` };
    },
    deactivate() {
      deactivations += 1;
    },
  });

  await host.activate("greeter");

  assert.equal(commands.execute("plugin:greeter:hello", "you"), "hi you");
  assert.equal(host.getExports().greeter.greet("you"), "hi you");
  assert.deepEqual(host.list(), [
    { name: "greeter", version: "1.0.0", active: true },
  ]);

  await host.deactivate("greeter");

  assert.equal(deactivations, 1);
  assert.equal(commands.has("plugin:greeter:hello"), false);
  assert.deepEqual(host.getExports(), {});
});

test("refuses plugins whose engine range excludes this app", async () => {
  const { commands, host } = createHost("1.4.0");

  host.load({
    name: "future",
    version: "1.0.0",
    engines: { noteworthy: "^2.0.0" },
    activate(context) {
      context.registerCommand("run", () => "ran");
    },
  });

  await host.activate("future");

  const [entry] = host.list();
  assert.equal(entry.active, false);
  assert.match(entry.error, /requires noteworthy \^2\.0\.0/);
  assert.equal(commands.list().length, 0);
  assert.deepEqual(host.getExports(), {});
});

test("isolates activation failures and rolls back their commands", async () => {
  const { commands, host } = createHost();

  host.load({
    name: "broken",
    version: "1.0.0",
    activate(context) {
      context.registerCommand("half", () => "half");
      throw new Error("boom");
    },
  });
  host.load({
    name: "healthy",
    version: "1.0.0",
    activate() {
      return { ok: true };
    },
  });

  await host.activate("broken");
  await host.activate("healthy");

  const broken = host.list().find((entry) => entry.name === "broken");
  assert.equal(broken.active, false);
  assert.match(broken.error, /boom/);
  assert.equal(commands.has("plugin:broken:half"), false);
  assert.equal(host.getExports().healthy.ok, true);
});

test("rejects duplicate plugin names", () => {
  const { host } = createHost();
  const plugin = { name: "same", version: "1.0.0", activate() {} };

  host.load(plugin);
  assert.throws(() => host.load(plugin), /already loaded/);
});

test("deactivates every active plugin", async () => {
  const { commands, host } = createHost();
  const stopped = [];

  for (const name of ["one", "two"]) {
    host.load({
      name,
      version: "1.0.0",
      activate(context) {
        context.registerCommand("run", () => name);
      },
      deactivate() {
        stopped.push(name);
      },
    });
  }

  await host.activateAll();
  await host.deactivateAll();

  assert.deepEqual(stopped, ["one", "two"]);
  assert.deepEqual(commands.list(), []);
  assert.deepEqual(host.getExports(), {});
});

test("loads plugins from a directory and reports broken files", async () => {
  const { host } = createHost("1.4.0");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "noteworthy-plugins-"));

  try {
    fs.writeFileSync(
      path.join(dir, "greeter.js"),
      "module.exports = { name: 'greeter', version: '1.0.0', activate(ctx) { ctx.registerCommand('hello', () => 'hi'); } };",
    );
    fs.writeFileSync(path.join(dir, "broken.js"), "throw new Error('bad module');");
    fs.writeFileSync(path.join(dir, "notes.txt"), "not a plugin");

    const result = host.loadFromDirectory(dir);

    assert.deepEqual(result.loaded, ["greeter"]);
    assert.equal(result.failed.length, 1);
    assert.match(result.failed[0].error, /bad module/);

    const activated = await host.activateAll();
    assert.deepEqual(activated, ["greeter"]);
    assert.equal(host.getExports().greeter, undefined);
    assert.equal(host.list().some((entry) => entry.name === "greeter" && entry.active), true);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("returns no plugins for a missing directory", () => {
  const { host } = createHost();
  assert.deepEqual(host.loadFromDirectory("/nonexistent/noteworthy-plugins"), {
    loaded: [],
    failed: [],
  });
});
