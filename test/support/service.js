const { DocumentStore } = require("../../src/shared/document-store");
const { NotesService } = require("../../src/notes/notes.service");
const { NotebooksService } = require("../../src/notebooks/notebooks.service");
const { TagsService } = require("../../src/tags/tags.service");
const { NotesRepository } = require("../../src/notes/notes.repository");
const { NotebooksRepository } = require("../../src/notebooks/notebooks.repository");
const { TagsRepository } = require("../../src/tags/tags.repository");

function createWiredService({ store = new DocumentStore(), now = () => 1_000 } = {}) {
  const notes = new NotesRepository({ store });
  const notebooks = new NotebooksRepository({ store });
  const tags = new TagsRepository({ store });
  const service = new NotesService({ notes, now });
  const notebooksService = new NotebooksService({ notebooks, now });
  const tagsService = new TagsService({ notes, tags, now });
  return { store, service, notebooksService, tagsService };
}

module.exports = { createWiredService };
