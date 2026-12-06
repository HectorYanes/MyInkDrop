class NotesService {
  constructor({ notes, now = Date.now } = {}) {
    this.notes = notes;
    this.now = now;
  }

  listNotes({ bookId } = {}) {
    return this.notes
      .all()
      .filter((note) => !bookId || note.bookId === bookId)
      .sort(
        (left, right) =>
          Number(right.pinned ?? false) - Number(left.pinned ?? false) ||
          right.updatedAt - left.updatedAt,
      );
  }

  getNote(id) {
    const note = this.notes.get(id);
    if (!note) {
      throw new Error(`Note not found: ${id}`);
    }
    return note;
  }

  createNote({ bookId = "book:inbox", title = "Untitled", body = "" } = {}) {
    const now = this.now();
    return this.notes.put({
      _id: this.notes.newId(),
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
    return this.notes.put({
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
}

module.exports = { NotesService };
