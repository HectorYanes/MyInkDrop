(function (global) {
  "use strict";

  function mount(context) {
    const { elements, store, actions, reportError } = context;
    const { element } = global.noteworthyDom;

    function render() {
      const state = store.get();
      const note = state.selectedNote;
      elements.noteTags.replaceChildren(
        ...(note?.tags ?? []).map((tagId) => {
          const tag = state.tags.find((candidate) => candidate._id === tagId);
          const chip = element("button", {
            className: "tag",
            type: "button",
            text: tag ? tag.name : tagId,
            title: "Remove tag",
          });
          chip.addEventListener("click", () => {
            actions.removeTag(tagId).catch(reportError);
          });
          return chip;
        }),
      );
    }

    elements.tagInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        actions.addTagFromInput().catch(reportError);
      }
    });

    return { render };
  }

  const api = { mount };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (global) {
    global.noteworthyTagsView = api;
  }
})(typeof window !== "undefined" ? window : undefined);
