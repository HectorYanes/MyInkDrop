(function (global) {
  "use strict";

  const THEME_MODES = ["system", "light", "dark"];

  function normalizeThemeMode(mode) {
    return THEME_MODES.includes(mode) ? mode : "system";
  }

  function resolveTheme(mode, prefersDark) {
    const normalized = normalizeThemeMode(mode);
    if (normalized === "light") {
      return "light";
    }
    if (normalized === "dark") {
      return "dark";
    }
    return prefersDark ? "dark" : "light";
  }

  const api = { THEME_MODES, normalizeThemeMode, resolveTheme };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (global) {
    global.noteworthyTheme = api;
  }
})(typeof window !== "undefined" ? window : undefined);
