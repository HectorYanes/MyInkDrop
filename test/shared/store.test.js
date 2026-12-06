const assert = require("node:assert/strict");
const test = require("node:test");

const { createStore } = require("../../src/shared/store");

test("creates a store with the initial state", () => {
  const store = createStore({ count: 1 });
  assert.deepEqual(store.get(), { count: 1 });
});

test("merges patches into the current state", () => {
  const store = createStore({ count: 1, label: "a" });
  store.set({ count: 2 });
  assert.deepEqual(store.get(), { count: 2, label: "a" });

  store.set((state) => ({ count: state.count + 1 }));
  assert.equal(store.get().count, 3);
});

test("notifies subscribers and supports unsubscribe", () => {
  const store = createStore({ count: 0 });
  const seen = [];
  const unsubscribe = store.subscribe((state) => seen.push(state.count));

  store.set({ count: 1 });
  store.set({ count: 2 });
  unsubscribe();
  store.set({ count: 3 });

  assert.deepEqual(seen, [1, 2]);
});
