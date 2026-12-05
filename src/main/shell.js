const fs = require("node:fs");
const path = require("node:path");

function rendererPath() {
  return path.join(__dirname, "..", "renderer", "index.html");
}

function loadShell() {
  const file = rendererPath();
  return {
    title: "Noteworthy",
    rendererPath: file,
    rendererDocument: fs.readFileSync(file, "utf8"),
  };
}

function start(host) {
  const shell = loadShell();
  const window = host.createWindow({
    title: shell.title,
    width: 1100,
    height: 720,
  });
  window.loadFile(shell.rendererPath);
  return window;
}

module.exports = { loadShell, start };
