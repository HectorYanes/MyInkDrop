(function (global) {
  "use strict";

  const MODE_STORAGE_KEY = "noteworthy-editor-mode";

  function mount(context) {
    const { elements, store, actions, reportError } = context;
    const editorMode = global.noteworthyEditorMode;
    const appMenu = global.noteworthyAppMenu;
    const helpers = global.noteworthyNotes;
    let lastField;

    function applyMode(mode, { persist = true } = {}) {
      const normalized = editorMode.normalizeMode(mode);
      store.set({ editorMode: normalized });
      elements.splitView.dataset.mode = normalized;

      for (const button of elements.modeButtons) {
        button.setAttribute("aria-pressed", String(button.dataset.mode === normalized));
      }

      if (persist) {
        try {
          localStorage.setItem(MODE_STORAGE_KEY, normalized);
        } catch {}
      }

      return normalized;
    }

    function populate(note) {
      elements.editorEmpty.hidden = true;
      elements.editorPanel.hidden = false;
      elements.noteTitle.value = note.title;
      elements.noteBody.value = note.body;
      elements.statusSelect.value = note.status;
      setPin(note.pinned);
      renderMeta(note);
    }

    function read() {
      return { title: elements.noteTitle.value, body: elements.noteBody.value };
    }

    function setPin(pinned) {
      elements.pinToggle.setAttribute("aria-pressed", String(Boolean(pinned)));
      elements.pinToggle.textContent = pinned ? "Pinned" : "Pin";
    }

    function renderMeta(note) {
      const state = store.get();
      const book = state.notebooks.find((item) => item._id === note.bookId);
      elements.noteBook.textContent = book ? book.name : (note.bookId ?? "");
      elements.noteCreated.textContent = helpers.formatDateTime(note.createdAt);
      elements.noteUpdated.textContent = helpers.formatDateTime(note.updatedAt);
      elements.statusSelect.dataset.status = note.status;
    }

    function field() {
      return lastField ?? elements.noteBody;
    }

    function exec(command) {
      const target = field();
      target.focus();
      document.execCommand(command);
    }

    function selectAll() {
      const target = field();
      target.focus();
      target.select();
    }

    function formatSelection(prefix, suffix, placeholder) {
      const target = elements.noteBody;
      target.focus();
      const result = appMenu.applyFormat(
        target.value,
        target.selectionStart,
        target.selectionEnd,
        prefix,
        suffix,
        placeholder,
      );
      target.value = result.value;
      target.setSelectionRange(result.selectionStart, result.selectionEnd);
      target.dispatchEvent(new Event("input"));
    }

    for (const button of elements.modeButtons) {
      button.addEventListener("click", () => {
        applyMode(button.dataset.mode);
      });
    }
    elements.pinToggle.addEventListener("click", () => {
      actions.togglePin().catch(reportError);
    });
    elements.statusSelect.addEventListener("change", () => {
      actions.changeStatus().catch(reportError);
    });
    elements.noteTitle.addEventListener("input", () => {
      actions.scheduleSave();
    });
    elements.noteBody.addEventListener("input", () => {
      actions.onBodyInput();
    });
    for (const target of [elements.noteTitle, elements.noteBody]) {
      target.addEventListener("focus", () => {
        lastField = target;
      });
    }

    return {
      applyMode,
      exec,
      field,
      formatSelection,
      populate,
      read,
      renderMeta,
      selectAll,
      setPin,
    };
  }

  const api = { MODE_STORAGE_KEY, mount };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (global) {
    global.noteworthyEditorView = api;
  }
})(typeof window !== "undefined" ? window : undefined);
