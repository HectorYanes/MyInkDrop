const { newDocumentId } = require("./documents");

class NotesService {
  constructor({ store, now = Date.now } = {}) {
    this.store = store;
    this.now = now;
  }

  ensureDefaultNotebook() {
    const existing = this.store.get("book:inbox");
    if (existing) {
      return existing;
    }
    const now = this.now();
    return this.store.put({
      _id: "book:inbox",
      name: "Inbox",
      updatedAt: now,
      createdAt: now,
    });
  }

  listNotebooks() {
    return this.store
      .all("book")
      .sort(
        (left, right) =>
          (left.order ?? 0) - (right.order ?? 0) || left.name.localeCompare(right.name),
      );
  }

  listNotes({ bookId } = {}) {
    return this.store
      .all("note")
      .filter((note) => !bookId || note.bookId === bookId)
      .sort(
        (left, right) =>
          Number(right.pinned ?? false) - Number(left.pinned ?? false) ||
          right.updatedAt - left.updatedAt,
      );
  }

  getNote(id) {
    const note = this.store.get(id);
    if (!note) {
      throw new Error(`Note not found: ${id}`);
    }
    return note;
  }

  createNote({ bookId = "book:inbox", title = "Untitled", body = "" } = {}) {
    const now = this.now();
    return this.store.put({
      _id: newDocumentId("note"),
      bookId,
      title,
      doctype: "markdown",
      body,
      updatedAt: now,
      createdAt: now,
      timestamp: now,
      tags: [],
      pinned: false,
      status: "none",
      share: "private",
    });
  }

  saveNote(note) {
    const now = this.now();
    return this.store.put({
      ...note,
      updatedAt: now,
      timestamp: now,
    });
  }

  setPinned(id, pinned) {
    return this.saveNote({ ...this.getNote(id), pinned: Boolean(pinned) });
  }

  setStatus(id, status) {
    return this.saveNote({ ...this.getNote(id), status });
  }

  listTags() {
    return this.store.all("tag").sort((left, right) => left.name.localeCompare(right.name));
  }

  addTag(noteId, name) {
    const note = this.getNote(noteId);
    const trimmed = name.trim();
    if (!trimmed) {
      throw new Error("tag name is required");
    }

    let tag = this.store.all("tag").find((candidate) => candidate.name === trimmed);
    if (!tag) {
      const now = this.now();
      tag = this.store.put({
        _id: newDocumentId("tag"),
        name: trimmed,
        color: "default",
        updatedAt: now,
        createdAt: now,
      });
    }

    if (note.tags.includes(tag._id)) {
      return note;
    }
    return this.saveNote({ ...note, tags: [...note.tags, tag._id] });
  }

  removeTag(noteId, tagId) {
    const note = this.getNote(noteId);
    return this.saveNote({
      ...note,
      tags: note.tags.filter((id) => id !== tagId),
    });
  }
}

module.exports = { NotesService };
