const { newDocumentId } = require("../shared/document-store");
const { validateTag } = require("./tag.model");

class TagsRepository {
  constructor({ store }) {
    this.store = store;
  }

  newId() {
    return newDocumentId("tag");
  }

  put(doc) {
    validateTag(doc);
    return this.store.put(doc);
  }

  get(id) {
    return this.store.get(id);
  }

  all() {
    return this.store.all("tag");
  }

  remove(id, options) {
    return this.store.remove(id, options);
  }
}

module.exports = { TagsRepository };
