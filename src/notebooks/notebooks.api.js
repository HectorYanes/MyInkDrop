(function (global) {
  "use strict";

  function bridge() {
    return global.noteworthy;
  }

  const api = {
    listNotebooks() {
      return bridge().listNotebooks();
    },
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (global) {
    global.noteworthyNotebooksApi = api;
  }
})(typeof window !== "undefined" ? window : undefined);
