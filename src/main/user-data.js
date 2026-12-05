const fs = require("node:fs");
const path = require("node:path");

const DURABLE_ENTRIES = ["documents.db", "plugins"];

function copyMissingUserData({ fromDir, toDir }) {
  if (!fromDir || !toDir) {
    return [];
  }

  const source = path.resolve(fromDir);
  const target = path.resolve(toDir);
  if (source === target || !fs.existsSync(source)) {
    return [];
  }

  const copied = [];
  for (const name of DURABLE_ENTRIES) {
    const from = path.join(source, name);
    const to = path.join(target, name);
    if (!fs.existsSync(from) || fs.existsSync(to)) {
      continue;
    }

    fs.mkdirSync(target, { recursive: true });
    fs.cpSync(from, to, { recursive: true });
    copied.push(name);
  }

  return copied;
}

module.exports = { copyMissingUserData };
