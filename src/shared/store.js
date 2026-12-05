(function (global) {
  "use strict";

  function createStore(initial = {}) {
    let state = { ...initial };
    const listeners = new Set();

    function get() {
      return state;
    }

    function set(patch) {
      const next = typeof patch === "function" ? patch(state) : patch;
      state = { ...state, ...next };
      for (const listener of listeners) {
        listener(state);
      }
      return state;
    }

    function subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }

    return { get, set, subscribe };
  }

  const api = { createStore };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (global) {
    global.noteworthyStore = api;
  }
})(typeof window !== "undefined" ? window : undefined);
