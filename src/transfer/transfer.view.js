(function (global) {
  "use strict";

  function mount(context) {
    const { elements, actions, reportError } = context;

    elements.exportSelect.addEventListener("change", () => {
      const kind = elements.exportSelect.value;
      elements.exportSelect.value = "";
      if (kind) {
        actions.exportNote(kind).catch(reportError);
      }
    });

    return {};
  }

  const api = { mount };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (global) {
    global.noteworthyTransferView = api;
  }
})(typeof window !== "undefined" ? window : undefined);
