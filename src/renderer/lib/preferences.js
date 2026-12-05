(function (global) {
  "use strict";

  function readPreference(storage, key, legacyKey) {
    if (!storage) {
      return undefined;
    }

    try {
      const current = storage.getItem(key);
      if (current !== null && current !== undefined) {
        return current;
      }

      if (!legacyKey) {
        return undefined;
      }

      const legacy = storage.getItem(legacyKey);
      if (legacy === null || legacy === undefined) {
        return undefined;
      }

      storage.setItem(key, legacy);
      return legacy;
    } catch {
      return undefined;
    }
  }

  const api = { readPreference };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (global) {
    global.noteworthyPreferences = api;
  }
})(typeof window !== "undefined" ? window : undefined);
