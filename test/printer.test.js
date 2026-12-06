const assert = require("node:assert/strict");
const test = require("node:test");

const { createPrinter } = require("../src/transfer/print.adapter");

test("writes a pdf through the injected window", async () => {
  const calls = [];
  const written = new Map();
  const window = {
    loadFile: async (file) => calls.push(["load", file]),
    webContents: {
      printToPDF: async (options) => {
        calls.push(["pdf", options]);
        return Buffer.from("%PDF-1.7");
      },
    },
    destroy: () => calls.push(["destroy"]),
  };
  const printer = createPrinter({
    createWindow: () => window,
    tempDir: "/tmp/printer-test",
    randomName: () => "note.html",
    fileSystem: {
      writeFile: async (file, content) => written.set(file, content),
      rm: async () => {},
    },
  });

  await printer.exportPdf("<html>note</html>", "/tmp/out.pdf");

  assert.equal(written.get("/tmp/printer-test/note.html"), "<html>note</html>");
  assert.deepEqual(written.get("/tmp/out.pdf"), Buffer.from("%PDF-1.7"));
  assert.deepEqual(calls[0], ["load", "/tmp/printer-test/note.html"]);
  assert.deepEqual(calls[1], ["pdf", { pageSize: "A4", printBackground: true }]);
  assert.deepEqual(calls[2], ["destroy"]);
});

test("reports the print callback result", async () => {
  const window = {
    loadFile: async () => {},
    webContents: {
      print: (options, callback) => {
        assert.deepEqual(options, { printBackground: true });
        callback(true, "Print job canceled");
      },
    },
    destroy: () => {},
  };
  const printer = createPrinter({
    createWindow: () => window,
    tempDir: "/tmp/printer-test",
    randomName: () => "note.html",
    fileSystem: {
      writeFile: async () => {},
      rm: async () => {},
    },
  });

  assert.deepEqual(await printer.print("<html>note</html>"), {
    success: true,
    failureReason: "Print job canceled",
  });
});
