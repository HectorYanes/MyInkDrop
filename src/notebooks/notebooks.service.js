class NotebooksService {
  constructor({ notebooks, now = Date.now } = {}) {
    this.notebooks = notebooks;
    this.now = now;
  }

  ensureDefaultNotebook() {
    const existing = this.notebooks.get("book:inbox");
    if (existing) {
      return existing;
    }
    const now = this.now();
    return this.notebooks.put({
      _id: "book:inbox",
      name: "Inbox",
      updatedAt: now,
      createdAt: now,
    });
  }

  listNotebooks() {
    return this.notebooks
      .all()
      .sort(
        (left, right) =>
          (left.order ?? 0) - (right.order ?? 0) || left.name.localeCompare(right.name),
      );
  }
}

module.exports = { NotebooksService };
