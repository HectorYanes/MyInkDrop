const fs = require("node:fs");
const path = require("node:path");

function parseVersion(value) {
  const match = String(value ?? "").trim().match(/^(\d+)\.(\d+)\.(\d+)/);
  if (!match) {
    return undefined;
  }
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function compareVersions(left, right) {
  for (let index = 0; index < 3; index += 1) {
    if (left[index] !== right[index]) {
      return left[index] < right[index] ? -1 : 1;
    }
  }
  return 0;
}

function satisfiesEngine(range, version) {
  const spec = String(range ?? "*").trim();
  if (spec === "" || spec === "*") {
    return true;
  }

  const target = parseVersion(version);
  if (!target) {
    return false;
  }

  if (spec.startsWith("^")) {
    const minimum = parseVersion(spec.slice(1));
    if (!minimum) {
      return false;
    }
    if (compareVersions(target, minimum) < 0) {
      return false;
    }
    if (minimum[0] > 0) {
      return target[0] === minimum[0];
    }
    if (minimum[1] > 0) {
      return target[0] === 0 && target[1] === minimum[1];
    }
    return target[0] === 0 && target[1] === 0 && target[2] === minimum[2];
  }

  if (spec.startsWith(">=")) {
    const minimum = parseVersion(spec.slice(2));
    return minimum ? compareVersions(target, minimum) >= 0 : false;
  }

  const exact = parseVersion(spec);
  return exact ? compareVersions(target, exact) === 0 : false;
}

class PluginHost {
  #commands;
  #appVersion;
  #logger;
  #services;
  #records = new Map();

  constructor({ commands, appVersion = "0.0.1", logger = console, services = {} }) {
    this.#commands = commands;
    this.#appVersion = appVersion;
    this.#logger = logger;
    this.#services = services;
  }

  load(plugin) {
    if (!plugin || typeof plugin !== "object") {
      throw new Error("plugin must be an object");
    }
    const { name, version, activate } = plugin;
    if (typeof name !== "string" || name.trim() === "") {
      throw new Error("plugin name is required");
    }
    if (typeof version !== "string" || version.trim() === "") {
      throw new Error(`plugin ${name} needs a version`);
    }
    if (typeof activate !== "function") {
      throw new Error(`plugin ${name} needs an activate function`);
    }
    if (this.#records.has(name)) {
      throw new Error(`plugin ${name} is already loaded`);
    }

    this.#records.set(name, {
      plugin,
      active: false,
      error: undefined,
      exports: undefined,
      commands: [],
    });
    return this;
  }

  loadFromDirectory(directory) {
    const result = { loaded: [], failed: [] };
    if (!fs.existsSync(directory)) {
      return result;
    }

    const entries = fs.readdirSync(directory, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.endsWith(".js")) {
        continue;
      }
      const file = path.join(directory, entry.name);
      try {
        const plugin = require(file);
        this.load(plugin);
        result.loaded.push(plugin.name);
      } catch (error) {
        result.failed.push({ file: entry.name, error: error.message });
      }
    }
    return result;
  }

  async activate(name) {
    const record = this.#records.get(name);
    if (!record) {
      throw new Error(`unknown plugin: ${name}`);
    }
    if (record.active) {
      return record.exports;
    }

    const { plugin } = record;
    const range = plugin.engines?.noteworthy ?? "*";
    if (!satisfiesEngine(range, this.#appVersion)) {
      record.error = `plugin ${name} requires noteworthy ${range} but this app is ${this.#appVersion}`;
      return undefined;
    }

    const context = Object.freeze({
      name,
      version: this.#appVersion,
      log: (message) => this.#logger.log(`[plugin:${name}] ${message}`),
      registerCommand: (id, handler) => {
        const commandId = `plugin:${name}:${id}`;
        this.#commands.register(commandId, handler);
        record.commands.push(commandId);
      },
      ...this.#services,
    });

    try {
      record.exports = await plugin.activate(context);
      record.active = true;
      record.error = undefined;
      return record.exports;
    } catch (error) {
      for (const commandId of record.commands) {
        this.#commands.remove(commandId);
      }
      record.commands = [];
      record.exports = undefined;
      record.active = false;
      record.error = error.message;
      return undefined;
    }
  }

  async activateAll() {
    const activated = [];
    for (const name of this.#records.keys()) {
      await this.activate(name);
      if (this.#records.get(name).active) {
        activated.push(name);
      }
    }
    return activated;
  }

  async deactivate(name) {
    const record = this.#records.get(name);
    if (!record) {
      throw new Error(`unknown plugin: ${name}`);
    }
    if (!record.active) {
      return;
    }

    try {
      await record.plugin.deactivate?.();
    } finally {
      for (const commandId of record.commands) {
        this.#commands.remove(commandId);
      }
      record.commands = [];
      record.exports = undefined;
      record.active = false;
    }
  }

  async deactivateAll() {
    for (const name of [...this.#records.keys()]) {
      await this.deactivate(name);
    }
  }

  getExports() {
    const exports = {};
    for (const [name, record] of this.#records) {
      if (record.active && record.exports !== undefined) {
        exports[name] = record.exports;
      }
    }
    return exports;
  }

  list() {
    return [...this.#records.entries()].map(([name, record]) => {
      const entry = {
        name,
        version: record.plugin.version,
        active: record.active,
      };
      if (record.error !== undefined) {
        entry.error = record.error;
      }
      return entry;
    });
  }
}

module.exports = { PluginHost, satisfiesEngine };
