const assert = require("node:assert/strict");
const fs = require("node:fs");
const test = require("node:test");
const vm = require("node:vm");

const { escapeHtml, renderMarkdown } = require("../src/shared/markdown");

test("escapes raw HTML instead of passing it through", () => {
  assert.equal(escapeHtml('<script>alert("x")</script>'), "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");
  assert.equal(renderMarkdown("<b>bold</b>"), "<p>&lt;b&gt;bold&lt;/b&gt;</p>");
});

test("renders headings and paragraphs", () => {
  assert.equal(renderMarkdown("# Title"), "<h1>Title</h1>");
  assert.equal(renderMarkdown("### Deep"), "<h3>Deep</h3>");
  assert.equal(
    renderMarkdown("first line\nsecond line\n\nnext paragraph"),
    "<p>first line second line</p>\n<p>next paragraph</p>",
  );
});

test("renders emphasis and strong text", () => {
  assert.equal(renderMarkdown("**bold** and *italic*"), "<p><strong>bold</strong> and <em>italic</em></p>");
  assert.equal(renderMarkdown("__bold__ and _italic_"), "<p><strong>bold</strong> and <em>italic</em></p>");
});

test("keeps inline code literal", () => {
  assert.equal(
    renderMarkdown("use `**not bold**` here"),
    "<p>use <code>**not bold**</code> here</p>",
  );
  assert.equal(renderMarkdown("`<b>`"), "<p><code>&lt;b&gt;</code></p>");
});

test("renders fenced code blocks", () => {
  assert.equal(
    renderMarkdown("```js\nconst x = 1 < 2;\n```"),
    '<pre><code class="language-js">const x = 1 &lt; 2;</code></pre>',
  );
  assert.equal(
    renderMarkdown("```\nplain <code>\n```"),
    "<pre><code>plain &lt;code&gt;</code></pre>",
  );
});

test("renders unordered and ordered lists", () => {
  assert.equal(
    renderMarkdown("- one\n- two"),
    "<ul><li>one</li><li>two</li></ul>",
  );
  assert.equal(
    renderMarkdown("1. first\n2. second"),
    "<ol><li>first</li><li>second</li></ol>",
  );
});

test("renders safe links and drops unsafe schemes", () => {
  assert.equal(
    renderMarkdown("[Inkdrop](https://inkdrop.app)"),
    '<p><a href="https://inkdrop.app" rel="noreferrer noopener">Inkdrop</a></p>',
  );
  assert.equal(
    renderMarkdown("[click](javascript:alert(1))"),
    "<p>[click](javascript:alert(1))</p>",
  );
});

test("renders blockquotes and horizontal rules", () => {
  assert.equal(renderMarkdown("> quoted"), "<blockquote><p>quoted</p></blockquote>");
  assert.equal(renderMarkdown("---"), "<hr>");
});

test("handles empty input", () => {
  assert.equal(renderMarkdown(""), "");
  assert.equal(renderMarkdown(undefined), "");
});

test("exposes only window.markdown when loaded as a classic script", () => {
  const source = fs.readFileSync(require.resolve("../src/shared/markdown"), "utf8");
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox);

  assert.equal("api" in sandbox, false);
  assert.equal("renderMarkdown" in sandbox, false);
  assert.equal(typeof sandbox.window.markdown.renderMarkdown, "function");
});
