class DocumentValidationError extends Error {
  constructor(id, errors) {
    super(`Invalid document${id ? ` ${id}` : ""}: ${errors.join("; ")}`);
    this.name = "DocumentValidationError";
    this.errors = errors;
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

function throwIfInvalid(id, errors) {
  if (errors.length > 0) {
    throw new DocumentValidationError(id, errors);
  }
}

module.exports = {
  DocumentValidationError,
  checkBoolean,
  checkDocumentId,
  checkEnum,
  checkNumber,
  checkString,
  checkStringArray,
  isPlainObject,
  requireFields,
  throwIfInvalid,
};
