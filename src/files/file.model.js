const {
  DocumentValidationError,
  checkDocumentId,
  checkEnum,
  checkNumber,
  checkString,
  checkStringArray,
  isPlainObject,
  requireFields,
  throwIfInvalid,
} = require("../shared/validation");

const IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/svg+xml",
  "image/gif",
  "image/heic",
  "image/heif",
];

const MAX_FILE_LENGTH = 10_485_760;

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

function validateFile(doc) {
  if (!isPlainObject(doc)) {
    throw new DocumentValidationError(undefined, ["document must be an object"]);
  }

  const errors = [];
  checkDocumentId(errors, doc, "file");
  checkString(errors, doc, "_rev");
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

  throwIfInvalid(doc._id, errors);
  return doc;
}

module.exports = { IMAGE_TYPES, MAX_FILE_LENGTH, validateAttachments, validateFile };
