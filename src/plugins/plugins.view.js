(function (global) {
  "use strict";

  function mount(context) {
    const { api } = context;

    function list() {
      return api.listPlugins();
    }

    return { list };
  }

  const api = { mount };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (global) {
    global.noteworthyPluginsView = api;
  }
})(typeof window !== "undefined" ? window : undefined);
