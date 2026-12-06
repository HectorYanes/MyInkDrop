const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const { THEME_MODES, normalizeThemeMode, resolveTheme } = require("../src/renderer/lib/theme");

test("normalizes unknown theme modes to system", () => {
  assert.deepEqual(THEME_MODES, ["system", "light", "dark"]);
  assert.equal(normalizeThemeMode("dark"), "dark");
  assert.equal(normalizeThemeMode("light"), "light");
  assert.equal(normalizeThemeMode("system"), "system");
  assert.equal(normalizeThemeMode("solarized"), "system");
  assert.equal(normalizeThemeMode(null), "system");
});

test("resolves explicit modes regardless of the system preference", () => {
  assert.equal(resolveTheme("light", true), "light");
  assert.equal(resolveTheme("dark", false), "dark");
});

test("follows the system preference in system mode", () => {
  assert.equal(resolveTheme("system", true), "dark");
  assert.equal(resolveTheme("system", false), "light");
  assert.equal(resolveTheme(undefined, true), "dark");
});

test("applies the theme before the stylesheet loads", () => {
  const html = fs.readFileSync(
    path.join(__dirname, "..", "src", "renderer", "index.html"),
    "utf8",
  );

  const themeModule = html.indexOf("./lib/theme.js");
  const preferencesModule = html.indexOf("../shared/preferences.js");
  const inlineTheme = html.indexOf("noteworthy-theme");
  const stylesheet = html.indexOf("styles.css");

  assert.ok(themeModule > -1, "renderer loads theme.js");
  assert.ok(preferencesModule > -1, "renderer loads preferences.js");
  assert.ok(inlineTheme > -1, "renderer applies the stored theme inline");
  assert.ok(stylesheet > -1, "renderer loads the stylesheet");
  assert.ok(themeModule < inlineTheme, "theme.js loads before the inline theme script");
  assert.ok(
    preferencesModule > themeModule && preferencesModule < inlineTheme,
    "preferences.js loads between the theme and the inline script",
  );
  assert.ok(inlineTheme < stylesheet, "the theme is applied before the stylesheet loads");
});
