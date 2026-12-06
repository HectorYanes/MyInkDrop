(function (global) {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";

  function element(tag, { className, text, type, title, dataset, attrs } = {}) {
    const node = document.createElement(tag);
    if (className !== undefined) {
      node.className = className;
    }
    if (text !== undefined) {
      node.textContent = text;
    }
    if (type !== undefined) {
      node.type = type;
    }
    if (title !== undefined) {
      node.title = title;
    }
    if (dataset) {
      for (const [key, value] of Object.entries(dataset)) {
        node.dataset[key] = value;
      }
    }
    if (attrs) {
      for (const [key, value] of Object.entries(attrs)) {
        node.setAttribute(key, value);
      }
    }
    return node;
  }

  function svg(tag, attrs = {}) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [key, value] of Object.entries(attrs)) {
      node.setAttribute(key, value);
    }
    return node;
  }

  const api = { element, svg };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (global) {
    global.noteworthyDom = api;
  }
})(typeof window !== "undefined" ? window : undefined);
