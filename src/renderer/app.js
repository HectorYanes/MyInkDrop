const api = window.myInkDrop;
const renderMarkdown = window.markdown?.renderMarkdown ?? ((text) => text);

const elements = {
  notebooks: document.getElementById("notebooks"),
  notes: document.getElementById("notes"),
  notebookTitle: document.getElementById("notebook-title"),
  editorEmpty: document.getElementById("editor-empty"),
  editorPanel: document.getElementById("editor-panel"),
  noteTitle: document.getElementById("note-title"),
  noteBody: document.getElementById("note-body"),
  preview: document.getElementById("preview"),
  pinToggle: document.getElementById("pin-toggle"),
  statusSelect: document.getElementById("note-status"),
  noteTags: document.getElementById("note-tags"),
  tagInput: document.getElementById("tag-input"),
  newNote: document.getElementById("new-note"),
  importSelect: document.getElementById("import-select"),
  exportSelect: document.getElementById("export-select"),
  themeSelect: document.getElementById("theme-select"),
  statusLine: document.getElementById("status-line"),
};

const state = {
  notebooks: [],
  notes: [],
  tags: [],
  selectedBookId: undefined,
  selectedNote: undefined,
  saveTimer: undefined,
};

let saving = Promise.resolve();

function reportError(error) {
  setStatus(error?.message ?? String(error), "error");
}

function setStatus(message, kind = "info") {
  elements.statusLine.textContent = message;
  elements.statusLine.dataset.kind = kind;
}

const THEME_STORAGE_KEY = "myinkdrop-theme";
const themeApi = window.myInkDropTheme;
const colorScheme = window.matchMedia("(prefers-color-scheme: dark)");

function currentThemeMode() {
  return themeApi.normalizeThemeMode(document.documentElement.dataset.themeMode);
}

function applyTheme(mode, { persist = true } = {}) {
  const normalized = themeApi.normalizeThemeMode(mode);
  const resolved = themeApi.resolveTheme(normalized, colorScheme.matches);

  document.documentElement.dataset.theme = resolved;
  document.documentElement.dataset.themeMode = normalized;

  if (persist) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, normalized);
    } catch {}
  }

  elements.themeSelect.value = normalized;
}

function sortNotes() {
  state.notes.sort(
    (left, right) =>
      Number(right.pinned ?? false) - Number(left.pinned ?? false) ||
      right.updatedAt - left.updatedAt,
  );
}

function updateNoteInList(note) {
  const index = state.notes.findIndex((item) => item._id === note._id);
  if (index >= 0) {
    state.notes[index] = note;
  }
  sortNotes();
  renderNotes();
}

function renderNotebooks() {
  elements.notebooks.replaceChildren(
    ...state.notebooks.map((book) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = book._id === state.selectedBookId ? "notebook active" : "notebook";
      button.textContent = book.name;
      button.addEventListener("click", () => {
        selectNotebook(book._id).catch(reportError);
      });
      return button;
    }),
  );
}

function renderNotes() {
  elements.notes.replaceChildren(
    ...state.notes.map((note) => {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.className = note._id === state.selectedNote?._id ? "note active" : "note";

      const title = document.createElement("span");
      title.className = "note-title";
      title.textContent = note.title || "Untitled";
      button.append(title);

      if (note.pinned) {
        const pin = document.createElement("span");
        pin.className = "note-pin";
        pin.textContent = "Pinned";
        button.append(pin);
      }

      button.addEventListener("click", () => {
        openNote(note._id).catch(reportError);
      });
      item.append(button);
      return item;
    }),
  );
}

function renderPreview() {
  elements.preview.innerHTML = renderMarkdown(elements.noteBody.value);
}

function renderTags() {
  const note = state.selectedNote;
  elements.noteTags.replaceChildren(
    ...(note?.tags ?? []).map((tagId) => {
      const tag = state.tags.find((candidate) => candidate._id === tagId);
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "tag";
      chip.textContent = tag ? tag.name : tagId;
      chip.title = "Remove tag";
      chip.addEventListener("click", () => {
        removeTag(tagId).catch(reportError);
      });
      return chip;
    }),
  );
}

function enqueueSave(noteId, title, body) {
  saving = saving
    .then(async () => {
      const current =
        state.selectedNote && state.selectedNote._id === noteId
          ? state.selectedNote
          : await api.getNote(noteId);
      const saved = await api.saveNote({ ...current, title, body });
      if (state.selectedNote && state.selectedNote._id === noteId) {
        state.selectedNote = saved;
      }
      updateNoteInList(saved);
    })
    .catch(reportError);
  return saving;
}

function scheduleSave() {
  if (!state.selectedNote) {
    return;
  }
  clearTimeout(state.saveTimer);
  const noteId = state.selectedNote._id;
  const title = elements.noteTitle.value;
  const body = elements.noteBody.value;
  state.saveTimer = setTimeout(() => {
    state.saveTimer = undefined;
    enqueueSave(noteId, title, body);
  }, 400);
}

async function flushSave() {
  if (state.saveTimer) {
    clearTimeout(state.saveTimer);
    state.saveTimer = undefined;
    if (state.selectedNote) {
      enqueueSave(state.selectedNote._id, elements.noteTitle.value, elements.noteBody.value);
    }
  }
  await saving;
}

function closeEditor() {
  state.selectedNote = undefined;
  elements.editorEmpty.hidden = false;
  elements.editorPanel.hidden = true;
}

async function openNote(id) {
  await flushSave();
  const note = await api.getNote(id);
  state.selectedNote = note;
  elements.editorEmpty.hidden = true;
  elements.editorPanel.hidden = false;
  elements.noteTitle.value = note.title;
  elements.noteBody.value = note.body;
  elements.statusSelect.value = note.status;
  elements.pinToggle.setAttribute("aria-pressed", String(Boolean(note.pinned)));
  elements.pinToggle.textContent = note.pinned ? "Pinned" : "Pin";
  renderPreview();
  renderTags();
  renderNotes();
}

async function selectNotebook(bookId) {
  await flushSave();
  state.selectedBookId = bookId;
  const book = state.notebooks.find((item) => item._id === bookId);
  elements.notebookTitle.textContent = book ? book.name : "";
  renderNotebooks();

  state.notes = await api.listNotes({ bookId });
  sortNotes();
  renderNotes();

  if (state.selectedNote && !state.notes.some((note) => note._id === state.selectedNote._id)) {
    closeEditor();
  }
}

async function createNote() {
  await flushSave();
  const note = await api.createNote({ bookId: state.selectedBookId ?? "book:inbox" });
  state.notes.unshift(note);
  sortNotes();
  renderNotes();
  await openNote(note._id);
}

async function togglePin() {
  if (!state.selectedNote) {
    return;
  }
  await flushSave();
  const updated = await api.setPinned(state.selectedNote._id, !state.selectedNote.pinned);
  state.selectedNote = updated;
  elements.pinToggle.setAttribute("aria-pressed", String(updated.pinned));
  elements.pinToggle.textContent = updated.pinned ? "Pinned" : "Pin";
  updateNoteInList(updated);
}

async function changeStatus() {
  if (!state.selectedNote) {
    return;
  }
  await flushSave();
  const updated = await api.setStatus(state.selectedNote._id, elements.statusSelect.value);
  state.selectedNote = updated;
  updateNoteInList(updated);
}

async function addTagFromInput() {
  const name = elements.tagInput.value.trim();
  if (!name || !state.selectedNote) {
    return;
  }
  await flushSave();
  const updated = await api.addTag(state.selectedNote._id, name);
  state.selectedNote = updated;
  elements.tagInput.value = "";
  state.tags = await api.listTags();
  updateNoteInList(updated);
  renderTags();
}

async function removeTag(tagId) {
  if (!state.selectedNote) {
    return;
  }
  await flushSave();
  const updated = await api.removeTag(state.selectedNote._id, tagId);
  state.selectedNote = updated;
  updateNoteInList(updated);
  renderTags();
}

async function importNotes(kind) {
  await flushSave();
  const bookId = state.selectedBookId ?? "book:inbox";
  const notes =
    kind === "html"
      ? await api.importHtml({ bookId })
      : await api.importMarkdown({ bookId });

  if (notes.length === 0) {
    setStatus("Import canceled", "info");
    return;
  }

  await selectNotebook(bookId);
  await openNote(notes[0]._id);
  setStatus(`Imported ${notes.length} note${notes.length === 1 ? "" : "s"}`, "info");
}

async function exportNote(kind) {
  if (!state.selectedNote) {
    setStatus("Select a note first", "info");
    return;
  }
  await flushSave();
  const noteId = state.selectedNote._id;

  if (kind === "print") {
    const result = await api.printNote(noteId);
    setStatus(
      result.printed ? "Sent to printer" : `Print failed: ${result.failureReason ?? "unknown"}`,
      result.printed ? "info" : "error",
    );
    return;
  }

  const result =
    kind === "html"
      ? await api.exportHtml(noteId)
      : kind === "pdf"
        ? await api.exportPdf(noteId)
        : await api.exportMarkdown(noteId);

  setStatus(result.saved ? `Saved to ${result.filePath}` : "Export canceled", "info");
}

async function init() {
  state.notebooks = await api.listNotebooks();
  state.tags = await api.listTags();
  renderNotebooks();

  const first = state.notebooks[0];
  if (first) {
    await selectNotebook(first._id);
  } else {
    elements.notebookTitle.textContent = "Inbox";
  }
}

elements.noteBody.addEventListener("input", () => {
  renderPreview();
  scheduleSave();
});
elements.noteTitle.addEventListener("input", scheduleSave);
elements.pinToggle.addEventListener("click", () => {
  togglePin().catch(reportError);
});
elements.statusSelect.addEventListener("change", () => {
  changeStatus().catch(reportError);
});
elements.tagInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    addTagFromInput().catch(reportError);
  }
});
elements.newNote.addEventListener("click", () => {
  createNote().catch(reportError);
});
elements.importSelect.addEventListener("change", () => {
  const kind = elements.importSelect.value;
  elements.importSelect.value = "";
  if (kind) {
    importNotes(kind).catch(reportError);
  }
});
elements.exportSelect.addEventListener("change", () => {
  const kind = elements.exportSelect.value;
  elements.exportSelect.value = "";
  if (kind) {
    exportNote(kind).catch(reportError);
  }
});
elements.themeSelect.addEventListener("change", () => {
  applyTheme(elements.themeSelect.value);
});

const onColorSchemeChange = () => {
  if (currentThemeMode() === "system") {
    applyTheme("system", { persist: false });
  }
};
if (typeof colorScheme.addEventListener === "function") {
  colorScheme.addEventListener("change", onColorSchemeChange);
} else {
  colorScheme.addListener(onColorSchemeChange);
}

applyTheme(currentThemeMode(), { persist: false });

init().catch(reportError);
