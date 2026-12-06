const { DocumentStore } = require("../../src/shared/document-store");
const { NotesService } = require("../../src/core/notes-service");
const { NotesRepository } = require("../../src/notes/notes.repository");
const { NotebooksRepository } = require("../../src/notebooks/notebooks.repository");
const { TagsRepository } = require("../../src/tags/tags.repository");

function createWiredService({ store = new DocumentStore(), now = () => 1_000 } = {}) {
  const service = new NotesService({
    notes: new NotesRepository({ store }),
    notebooks: new NotebooksRepository({ store }),
    tags: new TagsRepository({ store }),
    now,
  });
  return { store, service };
}

module.exports = { createWiredService };
