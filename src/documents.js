const { createHash, randomUUID } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");

const DOCUMENT_TYPES = ["note", "book", "tag", "file"];

const NOTE_STATUSES = ["none", "active", "onHold", "completed", "dropped"];
const NOTE_SHARES = ["private", "public"];
const NOTE_DOCTYPES = ["markdown"];
const BOOK_ID_PATTERN = "^(book:|trash$|template$)";
const TAG_COLORS = [
  "default",
  "red",
  "orange",
  "yellow",
  "olive",
  "green",
  "teal",
  "blue",
  "violet",
  "purple",
  "pink",
  "brown",
  "grey",
  "black",
];
const IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/svg+xml",
  "image/gif",
  "image/heic",
  "image/heif",
];

const MAX_BODY_LENGTH = 1_048_576;
const MAX_FILE_LENGTH = 10_485_760;
const MAX_ICON_LENGTH = 262_144;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  body TEXT NOT NULL,
  rev TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS documents_by_type ON documents (type, deleted);
CREATE TABLE IF NOT EXISTS changes (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  id TEXT NOT NULL,
  rev TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);
`;

class DocumentValidationError extends Error {
  constructor(id, errors) {
    super(`Invalid document${id ? ` ${id}` : ""}: ${errors.join("; ")}`);
    this.name = "DocumentValidationError";
    this.errors = errors;
  }
}

class RevisionConflictError extends Error {
  constructor(id, currentRev) {
    super(`Revision conflict for ${id}`);
    this.name = "RevisionConflictError";
    this.id = id;
    this.currentRev = currentRev;
  }
}

class DocumentNotFoundError extends Error {
  constructor(id) {
    super(`Document not found: ${id}`);
    this.name = "DocumentNotFoundError";
    this.id = id;
  }
}

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function requireFields(errors, doc, fields) {
  for (const field of fields) {
    if (doc[field] === undefined) {
      errors.push(`${field} is required`);
    }
  }
}

function checkString(errors, doc, field, { minLength, maxLength, pattern } = {}) {
  const value = doc[field];
  if (value === undefined) {
    return;
  }
  if (typeof value !== "string") {
    errors.push(`${field} must be a string`);
    return;
  }
  if (minLength !== undefined && value.length < minLength) {
    errors.push(`${field} must be at least ${minLength} characters`);
  }
  if (maxLength !== undefined && value.length > maxLength) {
    errors.push(`${field} must be at most ${maxLength} characters`);
  }
  if (pattern !== undefined && !new RegExp(pattern).test(value)) {
    errors.push(`${field} does not match ${pattern}`);
  }
}

function checkNumber(errors, doc, field, { max } = {}) {
  const value = doc[field];
  if (value === undefined) {
    return;
  }
  if (typeof value !== "number" || !Number.isFinite(value)) {
    errors.push(`${field} must be a number`);
    return;
  }
  if (max !== undefined && value > max) {
    errors.push(`${field} must be at most ${max}`);
  }
}

function checkBoolean(errors, doc, field) {
  if (doc[field] !== undefined && typeof doc[field] !== "boolean") {
    errors.push(`${field} must be a boolean`);
  }
}

function checkEnum(errors, doc, field, allowed) {
  const value = doc[field];
  if (value === undefined) {
    return;
  }
  if (!allowed.includes(value)) {
    errors.push(`${field} must be one of ${allowed.join(", ")}`);
  }
}

function checkStringArray(errors, doc, field) {
  const value = doc[field];
  if (value === undefined) {
    return;
  }
  if (!Array.isArray(value)) {
    errors.push(`${field} must be an array`);
    return;
  }
  if (!value.every((item) => typeof item === "string")) {
    errors.push(`${field} must contain only strings`);
    return;
  }
  if (new Set(value).size !== value.length) {
    errors.push(`${field} must contain unique items`);
  }
}

function checkDocumentId(errors, doc, type) {
  const id = doc._id;
  if (typeof id !== "string") {
    errors.push("_id must be a string");
    return;
  }
  if (id.length < 6 || id.length > 128) {
    errors.push("_id must be between 6 and 128 characters");
  }
  if (!id.startsWith(`${type}:`)) {
    errors.push(`_id must start with ${type}:`);
  }
}

function validateNote(errors, doc) {
  requireFields(errors, doc, [
    "_id",
    "bookId",
    "title",
    "doctype",
    "body",
    "updatedAt",
    "createdAt",
    "timestamp",
  ]);
  checkString(errors, doc, "bookId", {
    minLength: 5,
    maxLength: 128,
    pattern: BOOK_ID_PATTERN,
  });
  checkString(errors, doc, "title", { maxLength: 256 });
  checkEnum(errors, doc, "doctype", NOTE_DOCTYPES);
  checkString(errors, doc, "body", { maxLength: MAX_BODY_LENGTH });
  checkNumber(errors, doc, "updatedAt");
  checkNumber(errors, doc, "createdAt");
  checkNumber(errors, doc, "timestamp");
  checkNumber(errors, doc, "numOfTasks");
  checkNumber(errors, doc, "numOfCheckedTasks");
  checkStringArray(errors, doc, "tags");
  checkEnum(errors, doc, "status", NOTE_STATUSES);
  checkEnum(errors, doc, "share", NOTE_SHARES);
  checkBoolean(errors, doc, "pinned");
  checkString(errors, doc, "sourceTemplateId", { pattern: "^note:" });
  checkString(errors, doc, "migratedBy", { maxLength: 128 });
  checkStringArray(errors, doc, "_conflicts");
}

function validateIcon(errors, doc) {
  const icon = doc.icon;
  if (icon === undefined) {
    return;
  }
  if (!isPlainObject(icon)) {
    errors.push("icon must be an object");
    return;
  }
  if (icon.type === "inline") {
    if (typeof icon.svg !== "string") {
      errors.push("icon.svg must be a string");
    } else if (icon.svg.length > MAX_ICON_LENGTH) {
      errors.push(`icon.svg must be at most ${MAX_ICON_LENGTH} characters`);
    }
    return;
  }
  if (icon.type === "file") {
    if (
      typeof icon.docId !== "string" ||
      icon.docId.length < 6 ||
      icon.docId.length > 128 ||
      !icon.docId.startsWith("file:")
    ) {
      errors.push("icon.docId must be a file: document id");
    }
    return;
  }
  errors.push('icon.type must be "inline" or "file"');
}

function validateBook(errors, doc) {
  requireFields(errors, doc, ["_id", "name", "updatedAt", "createdAt"]);
  checkString(errors, doc, "name", { minLength: 1, maxLength: 64 });
  checkNumber(errors, doc, "updatedAt");
  checkNumber(errors, doc, "createdAt");
  checkNumber(errors, doc, "order");
  if (doc.parentBookId !== undefined && doc.parentBookId !== null) {
    if (typeof doc.parentBookId !== "string") {
      errors.push("parentBookId must be a string or null");
    }
  }
  validateIcon(errors, doc);
}

function validateTag(errors, doc) {
  requireFields(errors, doc, ["_id", "name", "updatedAt", "createdAt"]);
  checkString(errors, doc, "name", { maxLength: 64 });
  checkEnum(errors, doc, "color", TAG_COLORS);
  checkNumber(errors, doc, "updatedAt");
  checkNumber(errors, doc, "createdAt");
}

function validateAttachments(errors, doc) {
  const attachments = doc._attachments;
  if (!isPlainObject(attachments)) {
    errors.push("_attachments must be an object");
    return;
  }
  const index = attachments.index;
  if (!isPlainObject(index)) {
    errors.push("_attachments.index must be an object");
    return;
  }
  if (!IMAGE_TYPES.includes(index.content_type)) {
    errors.push("_attachments.index.content_type must be an image MIME type");
  }
  const data = index.data;
  if (!(typeof data === "string" || isPlainObject(data))) {
    errors.push("_attachments.index.data must be a string or object");
  }
}

function validateFile(errors, doc) {
  requireFields(errors, doc, [
    "_id",
    "name",
    "createdAt",
    "contentType",
    "contentLength",
    "publicIn",
    "_attachments",
  ]);
  checkString(errors, doc, "name", { minLength: 1, maxLength: 128 });
  checkNumber(errors, doc, "createdAt");
  checkEnum(errors, doc, "contentType", IMAGE_TYPES);
  checkNumber(errors, doc, "contentLength", { max: MAX_FILE_LENGTH });
  checkStringArray(errors, doc, "publicIn");
  validateAttachments(errors, doc);
}

function validateDocument(doc) {
  if (!isPlainObject(doc)) {
    throw new DocumentValidationError(undefined, ["document must be an object"]);
  }
  const type =
    typeof doc._id === "string" ? doc._id.slice(0, doc._id.indexOf(":")) : undefined;
  if (!type || !DOCUMENT_TYPES.includes(type)) {
    throw new DocumentValidationError(doc._id, [
      `unsupported document type in _id: ${String(doc._id)}`,
    ]);
  }

  const errors = [];
  checkDocumentId(errors, doc, type);
  checkString(errors, doc, "_rev");

  if (type === "note") {
    validateNote(errors, doc);
  } else if (type === "book") {
    validateBook(errors, doc);
  } else if (type === "tag") {
    validateTag(errors, doc);
  } else {
    validateFile(errors, doc);
  }

  if (errors.length > 0) {
    throw new DocumentValidationError(doc._id, errors);
  }
  return doc;
}

function nextRevision(doc, previousRev) {
  const generation = previousRev
    ? Number.parseInt(previousRev.split("-")[0], 10) + 1
    : 1;
  const { _rev, ...rest } = doc;
  const digest = createHash("sha256")
    .update(JSON.stringify(rest))
    .digest("hex")
    .slice(0, 16);
  return `${generation}-${digest}`;
}

function newDocumentId(type) {
  if (!DOCUMENT_TYPES.includes(type)) {
    throw new Error(`unsupported document type: ${type}`);
  }
  return `${type}:${randomUUID()}`;
}

class DocumentStore {
  constructor({ path: databasePath = ":memory:" } = {}) {
    if (databasePath !== ":memory:") {
      fs.mkdirSync(path.dirname(databasePath), { recursive: true });
    }
    this.db = new DatabaseSync(databasePath);
    this.db.exec(SCHEMA);
    this.selectDocument = this.db.prepare(
      "SELECT id, type, body, rev, deleted FROM documents WHERE id = ?",
    );
    this.selectByType = this.db.prepare(
      "SELECT body FROM documents WHERE type = ? AND deleted = 0 ORDER BY id",
    );
    this.insertDocument = this.db.prepare(
      "INSERT INTO documents (id, type, body, rev, deleted) VALUES (?, ?, ?, ?, ?)",
    );
    this.updateDocument = this.db.prepare(
      "UPDATE documents SET body = ?, rev = ?, deleted = ? WHERE id = ?",
    );
    this.insertChange = this.db.prepare(
      "INSERT INTO changes (id, rev, deleted) VALUES (?, ?, ?)",
    );
    this.selectChanges = this.db.prepare(
      "SELECT seq, id, rev, deleted FROM changes WHERE seq > ? ORDER BY seq ASC LIMIT ?",
    );
  }

  _row(id) {
    const row = this.selectDocument.get(id);
    if (!row) {
      return undefined;
    }
    return { ...row, deleted: Boolean(row.deleted) };
  }

  _write(id, type, body, rev, deleted) {
    this.db.exec("BEGIN");
    try {
      if (type === null) {
        this.updateDocument.run(body, rev, deleted ? 1 : 0, id);
      } else {
        this.insertDocument.run(id, type, body, rev, deleted ? 1 : 0);
      }
      this.insertChange.run(id, rev, deleted ? 1 : 0);
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  put(doc) {
    validateDocument(doc);
    const id = doc._id;
    const type = id.slice(0, id.indexOf(":"));
    const existing = this._row(id);

    if (existing) {
      if (doc._rev !== existing.rev) {
        throw new RevisionConflictError(id, existing.rev);
      }
    } else if (doc._rev !== undefined) {
      throw new RevisionConflictError(id, undefined);
    }

    const stored = { ...doc, _rev: nextRevision(doc, existing?.rev) };
    this._write(id, existing ? null : type, JSON.stringify(stored), stored._rev, false);
    return stored;
  }

  get(id, { includeDeleted = false } = {}) {
    const row = this._row(id);
    if (!row || (row.deleted && !includeDeleted)) {
      return undefined;
    }
    return JSON.parse(row.body);
  }

  remove(id, { rev } = {}) {
    const row = this._row(id);
    if (!row || row.deleted) {
      throw new DocumentNotFoundError(id);
    }
    if (rev !== undefined && rev !== row.rev) {
      throw new RevisionConflictError(id, row.rev);
    }
    const doc = JSON.parse(row.body);
    const tombstone = { ...doc, _deleted: true };
    const nextRev = nextRevision(tombstone, row.rev);
    const stored = { ...tombstone, _rev: nextRev };
    this._write(id, null, JSON.stringify(stored), nextRev, true);
    return stored;
  }

  all(type) {
    if (!DOCUMENT_TYPES.includes(type)) {
      throw new Error(`unsupported document type: ${type}`);
    }
    return this.selectByType.all(type).map((row) => JSON.parse(row.body));
  }

  changes({ since = 0, limit } = {}) {
    const rows = this.selectChanges.all(since, limit ?? -1);
    const results = rows.map((row) => ({
      seq: row.seq,
      id: row.id,
      changes: [{ rev: row.rev }],
      ...(row.deleted ? { deleted: true } : {}),
    }));
    return {
      results,
      last_seq: results.length > 0 ? results[results.length - 1].seq : since,
    };
  }

  close() {
    this.db.close();
  }
}

module.exports = {
  DocumentStore,
  DocumentValidationError,
  RevisionConflictError,
  DocumentNotFoundError,
  newDocumentId,
  validateDocument,
};
