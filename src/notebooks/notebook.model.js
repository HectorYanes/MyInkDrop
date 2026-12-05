const {
  DocumentValidationError,
  checkDocumentId,
  checkNumber,
  checkString,
  isPlainObject,
  requireFields,
  throwIfInvalid,
} = require("../shared/validation");

const MAX_ICON_LENGTH = 262_144;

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

function validateBook(doc) {
  if (!isPlainObject(doc)) {
    throw new DocumentValidationError(undefined, ["document must be an object"]);
  }

  const errors = [];
  checkDocumentId(errors, doc, "book");
  checkString(errors, doc, "_rev");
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

  throwIfInvalid(doc._id, errors);
  return doc;
}

module.exports = { MAX_ICON_LENGTH, validateBook, validateIcon };
