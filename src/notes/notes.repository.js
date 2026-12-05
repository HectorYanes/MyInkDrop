const { newDocumentId } = require("../shared/document-store");
const { validateNote } = require("./note.model");

class NotesRepository {
  constructor({ store }) {
    this.store = store;
  }

  newId() {
    return newDocumentId("note");
  }

  put(doc) {
    validateNote(doc);
    return this.store.put(doc);
  }

  get(id) {
    return this.store.get(id);
  }

  all() {
    return this.store.all("note");
  }

  remove(id, options) {
    return this.store.remove(id, options);
  }
}

module.exports = { NotesRepository };
