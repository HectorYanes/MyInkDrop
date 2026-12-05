(function (global) {
  "use strict";

  const MODES = ["edit", "split", "view"];

  function normalizeMode(mode) {
    return MODES.includes(mode) ? mode : "split";
  }

  function panels(mode) {
    const normalized = normalizeMode(mode);
    return {
      mode: normalized,
      editor: normalized !== "view",
      preview: normalized !== "edit",
    };
  }

  function toggleMode(mode) {
    return normalizeMode(mode) === "edit" ? "view" : "edit";
  }

  const api = { MODES, normalizeMode, panels, toggleMode };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (global) {
    global.noteworthyEditorMode = api;
  }
})(typeof window !== "undefined" ? window : undefined);
