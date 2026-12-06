const { newDocumentId } = require("../shared/document-store");
const { validateBook } = require("./notebook.model");

class NotebooksRepository {
  constructor({ store }) {
    this.store = store;
  }

  newId() {
    return newDocumentId("book");
  }

  put(doc) {
    validateBook(doc);
    return this.store.put(doc);
  }

  get(id) {
    return this.store.get(id);
  }

  all() {
    return this.store.all("book");
  }

  remove(id, options) {
    return this.store.remove(id, options);
  }
}

module.exports = { NotebooksRepository };
