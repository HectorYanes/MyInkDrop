(function (global) {
  "use strict";

  function mount(context) {
    const { elements, store, actions, reportError } = context;
    const { element } = global.noteworthyDom;
    const helpers = global.noteworthyNotes;

    function statusItems() {
      return global.noteworthyLibraryView.STATUS_ITEMS;
    }

    function visibleNotes() {
      const state = store.get();
      return helpers
        .filterNotes(state.allNotes, {
          query: state.query,
          bookId: helpers.bookIdForFilter(state.filter),
          status: state.filter.kind === "status" ? state.filter.value : undefined,
          tagId: state.filter.kind === "tag" ? state.filter.value : undefined,
        })
        .sort(helpers.compareNotes);
    }

    function filterLabel() {
      const state = store.get();
      if (state.filter.kind === "book") {
        const book = state.notebooks.find((item) => item._id === state.filter.value);
        return book ? book.name : "Notebook";
      }
      if (state.filter.kind === "trash") {
        return "Trash";
      }
      if (state.filter.kind === "template") {
        return "Note Templates";
      }
      if (state.filter.kind === "status") {
        const status = statusItems().find((item) => item.value === state.filter.value);
        return status ? status.label : "Status";
      }
      if (state.filter.kind === "tag") {
        const tag = state.tags.find((item) => item._id === state.filter.value);
        return tag ? `#${tag.name}` : "Tag";
      }
      return "All Notes";
    }

    function render() {
      const state = store.get();
      const notes = visibleNotes();
      elements.notebookTitle.textContent = filterLabel();
      elements.noteCount.textContent = String(notes.length);
      elements.emptyTrash.hidden = !(state.filter.kind === "trash" && notes.length > 0);

      elements.notes.replaceChildren(
        ...notes.map((note) => {
          const item = document.createElement("li");
          const button = element("button", {
            className: note._id === state.selectedNote?._id ? "note active" : "note",
            type: "button",
          });
          button.append(
            element("span", { className: "note-title", text: note.title || "Untitled" }),
          );

          const preview = helpers.excerpt(note.body, 90);
          if (preview) {
            button.append(element("span", { className: "note-excerpt", text: preview }));
          }

          const meta = element("span", { className: "note-meta" });
          meta.append(
            element("span", {
              className: "note-time",
              text: helpers.relativeTime(note.updatedAt),
            }),
          );

          const firstTag = (note.tags ?? [])
            .map((tagId) => state.tags.find((tag) => tag._id === tagId))
            .find(Boolean);
          if (firstTag) {
            meta.append(element("span", { className: "note-tag", text: firstTag.name }));
          }

          if (note.pinned) {
            meta.append(element("span", { className: "note-pin", text: "Pinned" }));
          }

          button.append(meta);
          button.addEventListener("click", () => {
            actions.openNote(note._id).catch(reportError);
          });
          item.append(button);
          return item;
        }),
      );
    }

    elements.noteSearch.addEventListener("input", () => {
      store.set({ query: elements.noteSearch.value });
      render();
    });
    elements.newNote.addEventListener("click", () => {
      actions.createNote().catch(reportError);
    });
    elements.emptyTrash.addEventListener("click", () => {
      actions.emptyTrash().catch(reportError);
    });

    return { render };
  }

  const api = { mount };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (global) {
    global.noteworthyNotesView = api;
  }
})(typeof window !== "undefined" ? window : undefined);
