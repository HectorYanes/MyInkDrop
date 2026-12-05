const api = window.noteworthy;
const renderMarkdown = window.markdown?.renderMarkdown ?? ((text) => text);
const view = window.noteworthyNotes;
const editorModeApi = window.noteworthyEditorMode;
const shortcuts = window.noteworthyShortcuts;
const preferences = window.noteworthyPreferences;
const appMenuApi = window.noteworthyAppMenu;
const isMac = /Mac|iPhone|iPad|iPod/.test(navigator.platform ?? "");

const STATUS_ITEMS = [
  { value: "active", label: "Active" },
  { value: "onHold", label: "On Hold" },
  { value: "completed", label: "Completed" },
  { value: "dropped", label: "Dropped" },
];

const elements = {
  app: document.getElementById("noteworthy"),
  allNotes: document.getElementById("all-notes"),
  allNotesCount: document.getElementById("all-notes-count"),
  notebooks: document.getElementById("notebooks"),
  statusList: document.getElementById("status-list"),
  tagList: document.getElementById("tag-list"),
  notes: document.getElementById("notes"),
  notebookTitle: document.getElementById("notebook-title"),
  noteCount: document.getElementById("note-count"),
  noteSearch: document.getElementById("note-search"),
  editorEmpty: document.getElementById("editor-empty"),
  editorPanel: document.getElementById("editor-panel"),
  splitView: document.getElementById("split-view"),
  noteTitle: document.getElementById("note-title"),
  noteBody: document.getElementById("note-body"),
  preview: document.getElementById("preview"),
  noteBook: document.getElementById("note-book"),
  noteCreated: document.getElementById("note-created"),
  noteUpdated: document.getElementById("note-updated"),
  modeButtons: Array.from(document.querySelectorAll(".mode-toggle button")),
  pinToggle: document.getElementById("pin-toggle"),
  statusSelect: document.getElementById("note-status"),
  noteTags: document.getElementById("note-tags"),
  tagInput: document.getElementById("tag-input"),
  newNote: document.getElementById("new-note"),
  importSelect: document.getElementById("import-select"),
  exportSelect: document.getElementById("export-select"),
  themeSelect: document.getElementById("theme-select"),
  statusLine: document.getElementById("status-line"),
  menuButton: document.getElementById("menu-button"),
  appMenu: document.getElementById("app-menu"),
  infoDialog: document.getElementById("info-dialog"),
  infoDialogTitle: document.getElementById("info-dialog-title"),
  infoDialogBody: document.getElementById("info-dialog-body"),
};

const state = {
  notebooks: [],
  allNotes: [],
  tags: [],
  filter: { kind: "all", value: undefined },
  query: "",
  editorMode: "split",
  selectedNote: undefined,
  saveTimer: undefined,
};

let saving = Promise.resolve();
let lastField;
const menuState = { plugins: [] };

function reportError(error) {
  setStatus(error?.message ?? String(error), "error");
}

function setStatus(message, kind = "info") {
  elements.statusLine.textContent = message;
  elements.statusLine.dataset.kind = kind;
}

const THEME_STORAGE_KEY = "noteworthy-theme";
const MODE_STORAGE_KEY = "noteworthy-editor-mode";
const LEGACY_MODE_STORAGE_KEY = "myinkdrop-editor-mode";
const themeApi = window.noteworthyTheme;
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

function applyEditorMode(mode, { persist = true } = {}) {
  const normalized = editorModeApi.normalizeMode(mode);
  state.editorMode = normalized;
  elements.splitView.dataset.mode = normalized;

  for (const button of elements.modeButtons) {
    button.setAttribute("aria-pressed", String(button.dataset.mode === normalized));
  }

  if (persist) {
    try {
      localStorage.setItem(MODE_STORAGE_KEY, normalized);
    } catch {}
  }
}

function renderNoteMeta(note) {
  const book = state.notebooks.find((item) => item._id === note.bookId);
  elements.noteBook.textContent = book ? book.name : (note.bookId ?? "");
  elements.noteCreated.textContent = view.formatDateTime(note.createdAt);
  elements.noteUpdated.textContent = view.formatDateTime(note.updatedAt);
  elements.statusSelect.dataset.status = note.status;
}

function toggleDistractionFree() {
  elements.app.classList.toggle("distraction");
}

function buildMenuModel() {
  return appMenuApi.buildMenu({
    isMac,
    editorMode: state.editorMode,
    themeMode: currentThemeMode(),
    distractionFree: elements.app.classList.contains("distraction"),
    hasNote: Boolean(state.selectedNote),
    filterKind: state.filter.kind,
    filterValue: state.filter.value,
    notebooks: state.notebooks,
    plugins: menuState.plugins,
  });
}

function menuCheck() {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("menu-check");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", "M3.5 8.5l3 3 6-7");
  svg.append(path);
  return svg;
}

function renderMenuEntry(entry) {
  if (entry.type === "separator") {
    const separator = document.createElement("div");
    separator.className = "menu-separator";
    separator.setAttribute("role", "separator");
    return separator;
  }

  const wrapper = document.createElement("div");
  wrapper.className = "menu-entry";

  const button = document.createElement("button");
  button.type = "button";
  button.className = "menu-item";
  button.setAttribute("role", "menuitem");

  if (entry.checked !== undefined) {
    const mark = document.createElement("span");
    mark.className = "menu-mark";
    if (entry.checked) {
      mark.append(menuCheck());
    }
    button.append(mark);
  }

  const label = document.createElement("span");
  label.className = "menu-label";
  label.textContent = entry.label ?? "";
  button.append(label);

  if (entry.shortcut) {
    const shortcut = document.createElement("span");
    shortcut.className = "menu-shortcut";
    shortcut.textContent = entry.shortcut;
    button.append(shortcut);
  }

  if (entry.disabled) {
    button.disabled = true;
  } else if (entry.id && !entry.submenu) {
    button.dataset.menuId = entry.id;
  }

  if (entry.submenu) {
    button.setAttribute("aria-haspopup", "true");

    const chevron = document.createElement("span");
    chevron.className = "menu-chevron";
    chevron.setAttribute("aria-hidden", "true");
    chevron.textContent = "›";
    button.append(chevron);

    const submenu = document.createElement("div");
    submenu.className = "menu-submenu";
    submenu.setAttribute("role", "menu");
    submenu.append(...entry.submenu.map(renderMenuEntry));

    wrapper.append(button, submenu);
    return wrapper;
  }

  wrapper.append(button);
  return wrapper;
}

function renderMenu() {
  elements.appMenu.replaceChildren(
    ...buildMenuModel().map((group) =>
      renderMenuEntry({
        id: group.id,
        label: group.label,
        submenu: group.items,
      }),
    ),
  );
}

async function openMenu() {
  try {
    menuState.plugins = await api.listPlugins();
  } catch {
    menuState.plugins = [];
  }
  renderMenu();
  elements.appMenu.hidden = false;
  elements.menuButton.setAttribute("aria-expanded", "true");
}

function closeMenu() {
  elements.appMenu.hidden = true;
  elements.menuButton.setAttribute("aria-expanded", "false");
}

function toggleMenu() {
  if (elements.appMenu.hidden) {
    openMenu().catch(reportError);
  } else {
    closeMenu();
  }
}

function editorField() {
  return lastField ?? elements.noteBody;
}

function execField(command) {
  const field = editorField();
  field.focus();
  document.execCommand(command);
}

function formatSelection(prefix, suffix, placeholder) {
  const field = elements.noteBody;
  field.focus();
  const result = appMenuApi.applyFormat(
    field.value,
    field.selectionStart,
    field.selectionEnd,
    prefix,
    suffix,
    placeholder,
  );
  field.value = result.value;
  field.setSelectionRange(result.selectionStart, result.selectionEnd);
  field.dispatchEvent(new Event("input"));
}

function showInfoDialog(title, nodes) {
  elements.infoDialogTitle.textContent = title;
  elements.infoDialogBody.replaceChildren(...nodes);
  if (typeof elements.infoDialog.showModal === "function") {
    elements.infoDialog.showModal();
  }
}

function showShortcuts() {
  const list = document.createElement("dl");
  list.className = "shortcut-list";

  const rows = [
    ["Toggle editor/preview", isMac ? "⌘E" : "Ctrl+E"],
    ["Split view", isMac ? "⌘P" : "Ctrl+P"],
    ["Distraction-free", isMac ? "⇧⌘D" : "Ctrl+Shift+D"],
  ];
  for (const [label, keys] of rows) {
    const term = document.createElement("dt");
    term.textContent = label;
    const value = document.createElement("dd");
    value.textContent = keys;
    list.append(term, value);
  }

  showInfoDialog("Keyboard Shortcuts", [list]);
}

async function showAbout() {
  const info = await api.getAppInfo();
  const line = document.createElement("p");
  line.textContent = `${info.name} ${info.version}`;
  const muted = document.createElement("p");
  muted.className = "dialog-muted";
  muted.textContent = "A local-first Markdown notebook.";
  showInfoDialog("About Noteworthy", [line, muted]);
}

async function runMenuAction(id) {
  switch (id) {
    case "new-note":
      return createNote();
    case "import-markdown":
      return importNotes("markdown");
    case "import-html":
      return importNotes("html");
    case "export-markdown":
      return exportNote("markdown");
    case "export-html":
      return exportNote("html");
    case "export-pdf":
      return exportNote("pdf");
    case "print-note":
      return exportNote("print");
    case "undo":
      return execField("undo");
    case "redo":
      return execField("redo");
    case "cut":
      return execField("cut");
    case "copy":
      return execField("copy");
    case "select-all": {
      const field = editorField();
      field.focus();
      field.select();
      return undefined;
    }
    case "format-bold":
      return formatSelection("**", "**", "bold text");
    case "format-italic":
      return formatSelection("_", "_", "italic text");
    case "format-code":
      return formatSelection("`", "`", "code");
    case "format-link":
      return formatSelection("[", "](url)", "text");
    case "mode-edit":
      return applyEditorMode("edit");
    case "mode-split":
      return applyEditorMode("split");
    case "mode-view":
      return applyEditorMode("view");
    case "toggle-mode":
      return applyEditorMode(editorModeApi.toggleMode(state.editorMode));
    case "distraction-free":
      return toggleDistractionFree();
    case "theme-system":
      return applyTheme("system");
    case "theme-light":
      return applyTheme("light");
    case "theme-dark":
      return applyTheme("dark");
    case "navigate-all":
      return selectFilter("all", undefined);
    case "window-minimize":
      return api.windowCommand("minimize");
    case "window-toggle-devtools":
      return api.windowCommand("toggle-devtools");
    case "window-reload":
      return api.windowCommand("reload");
    case "window-close":
      return api.windowCommand("close");
    case "help-shortcuts":
      return showShortcuts();
    case "help-about":
      return showAbout();
    default:
      if (id.startsWith("navigate-book:")) {
        return selectFilter("book", id.slice("navigate-book:".length));
      }
      return undefined;
  }
}

function visibleNotes() {
  return view
    .filterNotes(state.allNotes, {
      query: state.query,
      bookId: state.filter.kind === "book" ? state.filter.value : undefined,
      status: state.filter.kind === "status" ? state.filter.value : undefined,
      tagId: state.filter.kind === "tag" ? state.filter.value : undefined,
    })
    .sort(view.compareNotes);
}

function filterLabel() {
  if (state.filter.kind === "book") {
    const book = state.notebooks.find((item) => item._id === state.filter.value);
    return book ? book.name : "Notebook";
  }
  if (state.filter.kind === "status") {
    const status = STATUS_ITEMS.find((item) => item.value === state.filter.value);
    return status ? status.label : "Status";
  }
  if (state.filter.kind === "tag") {
    const tag = state.tags.find((item) => item._id === state.filter.value);
    return tag ? `#${tag.name}` : "Tag";
  }
  return "All Notes";
}

function makeSidebarItem(label, count) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "sidebar-item";

  const name = document.createElement("span");
  name.className = "sidebar-label";
  name.textContent = label;

  const total = document.createElement("span");
  total.className = "sidebar-count";
  total.textContent = String(count);

  button.append(name, total);
  return button;
}

function isActiveFilter(kind, value) {
  return state.filter.kind === kind && state.filter.value === value;
}

function renderSidebar() {
  const byBook = view.countByBook(state.allNotes);
  const byStatus = view.countByStatus(state.allNotes);
  const byTag = view.countByTag(state.allNotes);

  elements.allNotes.classList.toggle("active", state.filter.kind === "all");
  elements.allNotesCount.textContent = String(state.allNotes.length);

  elements.notebooks.replaceChildren(
    ...state.notebooks.map((book) => {
      const button = makeSidebarItem(book.name, byBook[book._id] ?? 0);
      button.classList.toggle("active", isActiveFilter("book", book._id));
      button.addEventListener("click", () => {
        selectFilter("book", book._id).catch(reportError);
      });
      return button;
    }),
  );

  elements.statusList.replaceChildren(
    ...STATUS_ITEMS.map((status) => {
      const button = makeSidebarItem(status.label, byStatus[status.value] ?? 0);
      button.dataset.status = status.value;
      button.classList.toggle("active", isActiveFilter("status", status.value));
      button.addEventListener("click", () => {
        selectFilter("status", status.value).catch(reportError);
      });
      return button;
    }),
  );

  elements.tagList.replaceChildren(
    ...state.tags.map((tag) => {
      const button = makeSidebarItem(tag.name, byTag[tag._id] ?? 0);
      button.classList.toggle("active", isActiveFilter("tag", tag._id));
      button.addEventListener("click", () => {
        selectFilter("tag", tag._id).catch(reportError);
      });
      return button;
    }),
  );
}

function renderNotes() {
  const notes = visibleNotes();
  elements.notebookTitle.textContent = filterLabel();
  elements.noteCount.textContent = String(notes.length);

  elements.notes.replaceChildren(
    ...notes.map((note) => {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.className = note._id === state.selectedNote?._id ? "note active" : "note";

      const title = document.createElement("span");
      title.className = "note-title";
      title.textContent = note.title || "Untitled";
      button.append(title);

      const preview = view.excerpt(note.body, 90);
      if (preview) {
        const excerpt = document.createElement("span");
        excerpt.className = "note-excerpt";
        excerpt.textContent = preview;
        button.append(excerpt);
      }

      const meta = document.createElement("span");
      meta.className = "note-meta";

      const time = document.createElement("span");
      time.className = "note-time";
      time.textContent = view.relativeTime(note.updatedAt);
      meta.append(time);

      const firstTag = (note.tags ?? [])
        .map((tagId) => state.tags.find((tag) => tag._id === tagId))
        .find(Boolean);
      if (firstTag) {
        const tag = document.createElement("span");
        tag.className = "note-tag";
        tag.textContent = firstTag.name;
        meta.append(tag);
      }

      if (note.pinned) {
        const pin = document.createElement("span");
        pin.className = "note-pin";
        pin.textContent = "Pinned";
        meta.append(pin);
      }

      button.append(meta);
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

function updateNoteInList(note) {
  const index = state.allNotes.findIndex((item) => item._id === note._id);
  if (index >= 0) {
    state.allNotes[index] = note;
  }
  if (state.selectedNote && state.selectedNote._id === note._id) {
    state.selectedNote = note;
    renderNoteMeta(note);
  }
  renderSidebar();
  renderNotes();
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
  renderNoteMeta(note);
  renderPreview();
  renderTags();
  renderNotes();
}

async function selectFilter(kind, value) {
  await flushSave();
  state.filter = { kind, value };
  renderSidebar();
  renderNotes();
}

async function createNote() {
  await flushSave();
  const bookId =
    state.filter.kind === "book"
      ? state.filter.value
      : (state.notebooks[0]?._id ?? "book:inbox");
  const note = await api.createNote({ bookId });
  state.allNotes.unshift(note);
  if (!isActiveFilter("book", bookId)) {
    state.filter = { kind: "book", value: bookId };
  }
  renderSidebar();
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

async function refreshLibrary() {
  state.allNotes = await api.listNotes({});
  state.tags = await api.listTags();
}

async function importNotes(kind) {
  await flushSave();
  const bookId = state.filter.kind === "book" ? state.filter.value : "book:inbox";
  const notes =
    kind === "html"
      ? await api.importHtml({ bookId })
      : await api.importMarkdown({ bookId });

  if (notes.length === 0) {
    setStatus("Import canceled", "info");
    return;
  }

  await refreshLibrary();
  state.filter = { kind: "book", value: bookId };
  renderSidebar();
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
  let storedMode = "split";
  try {
    storedMode =
      preferences?.readPreference(localStorage, MODE_STORAGE_KEY, LEGACY_MODE_STORAGE_KEY) ??
      storedMode;
  } catch {}
  applyEditorMode(storedMode, { persist: false });

  state.notebooks = await api.listNotebooks();
  await refreshLibrary();
  renderSidebar();
  renderNotes();
}

elements.noteBody.addEventListener("input", () => {
  renderPreview();
  scheduleSave();
});
elements.noteTitle.addEventListener("input", scheduleSave);
elements.noteSearch.addEventListener("input", () => {
  state.query = elements.noteSearch.value;
  renderNotes();
});
elements.allNotes.addEventListener("click", () => {
  selectFilter("all", undefined).catch(reportError);
});
for (const button of elements.modeButtons) {
  button.addEventListener("click", () => {
    applyEditorMode(button.dataset.mode);
  });
}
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
elements.menuButton.addEventListener("click", toggleMenu);
elements.appMenu.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-menu-id]");
  if (!button || button.disabled) {
    return;
  }
  const id = button.dataset.menuId;
  closeMenu();
  runMenuAction(id).catch(reportError);
});
for (const field of [elements.noteTitle, elements.noteBody]) {
  field.addEventListener("focus", () => {
    lastField = field;
  });
}
document.addEventListener("pointerdown", (event) => {
  if (elements.appMenu.hidden) {
    return;
  }
  if (elements.appMenu.contains(event.target) || elements.menuButton.contains(event.target)) {
    return;
  }
  closeMenu();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !elements.appMenu.hidden) {
    closeMenu();
    elements.menuButton.focus();
    return;
  }
  const action = shortcuts.resolveShortcut(event, { isMac });
  if (!action) {
    return;
  }
  event.preventDefault();

  if (action === shortcuts.ACTIONS.toggleMode) {
    applyEditorMode(editorModeApi.toggleMode(state.editorMode));
  } else if (action === shortcuts.ACTIONS.split) {
    applyEditorMode("split");
  } else if (action === shortcuts.ACTIONS.distractionFree) {
    toggleDistractionFree();
  }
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
