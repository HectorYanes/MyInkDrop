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

  const api = { MODES, normalizeMode, panels };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (global) {
    global.myInkDropEditorMode = api;
  }
})(typeof window !== "undefined" ? window : undefined);
