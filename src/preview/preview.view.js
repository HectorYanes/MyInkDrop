(function (global) {
  "use strict";

  function mount(context) {
    const { elements } = context;
    const renderMarkdown = global.markdown?.renderMarkdown ?? ((text) => text);

    function render(body) {
      elements.preview.innerHTML = renderMarkdown(body);
    }

    return { render };
  }

  const api = { mount };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (global) {
    global.noteworthyPreviewView = api;
  }
})(typeof window !== "undefined" ? window : undefined);
