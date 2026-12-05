class CommandRegistry {
  #handlers = new Map();

  register(id, handler) {
    if (typeof id !== "string" || id.trim() === "") {
      throw new Error("command id is required");
    }
    if (typeof handler !== "function") {
      throw new Error(`command ${id} needs a handler function`);
    }
    if (this.#handlers.has(id)) {
      throw new Error(`command ${id} is already registered`);
    }
    this.#handlers.set(id, handler);
  }

  has(id) {
    return this.#handlers.has(id);
  }

  execute(id, ...args) {
    const handler = this.#handlers.get(id);
    if (!handler) {
      throw new Error(`unknown command: ${id}`);
    }
    return handler(...args);
  }

  list() {
    return [...this.#handlers.keys()];
  }

  remove(id) {
    return this.#handlers.delete(id);
  }

  removeByPrefix(prefix) {
    let removed = 0;
    for (const id of this.#handlers.keys()) {
      if (id.startsWith(prefix)) {
        this.#handlers.delete(id);
        removed += 1;
      }
    }
    return removed;
  }
}

module.exports = { CommandRegistry };
