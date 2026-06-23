const { throwAppError, ERROR_CODE } = require('@app-core/errors');

function isAlphaNumeric(value) {
  if (!value) {
    return false;
  }

  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    const isDigit = code >= 48 && code <= 57;
    const isUppercase = code >= 65 && code <= 90;
    const isLowercase = code >= 97 && code <= 122;

    if (!isDigit && !isUppercase && !isLowercase) {
      return false;
    }
  }

  return true;
}

function isSlugCharacter(character) {
  const code = character.charCodeAt(0);
  const isDigit = code >= 48 && code <= 57;
  const isLowercase = code >= 97 && code <= 122;

  return isDigit || isLowercase || character === '-' || character === '_';
}

function normalizeWhitespaceToHyphen(value) {
  let output = '';
  let previousWasWhitespace = false;

  for (let index = 0; index < value.length; index += 1) {
    const character = value[index];
    const isWhitespace =
      character === ' ' ||
      character === '\n' ||
      character === '\t' ||
      character === '\r' ||
      character === '\f' ||
      character === '\v';

    if (isWhitespace) {
      if (!previousWasWhitespace) {
        output += '-';
      }
      previousWasWhitespace = true;
    } else {
      output += character;
      previousWasWhitespace = false;
    }
  }

  return output;
}

function slugify(title) {
  const lowerTitle = normalizeWhitespaceToHyphen(
    String(title || '')
      .trim()
      .toLowerCase()
  );
  let slug = '';

  for (let index = 0; index < lowerTitle.length; index += 1) {
    const character = lowerTitle[index];

    if (isSlugCharacter(character)) {
      slug += character;
    }
  }

  while (slug[0] === '-') {
    slug = slug.slice(1);
  }

  while (slug[slug.length - 1] === '-') {
    slug = slug.slice(0, slug.length - 1);
  }

  return slug;
}

function randomSuffix() {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let suffix = '';

  for (let index = 0; index < 6; index += 1) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }

  return suffix;
}

function isValidSlug(value) {
  if (!value || value.length < 5 || value.length > 50) {
    return false;
  }

  const lowerValue = value.toLowerCase();

  if (value !== lowerValue) {
    return false;
  }

  for (let index = 0; index < value.length; index += 1) {
    if (!isSlugCharacter(value[index])) {
      return false;
    }
  }

  return true;
}

function isValidHttpUrl(value) {
  return (
    typeof value === 'string' &&
    value.length <= 200 &&
    (value.indexOf('http://') === 0 || value.indexOf('https://') === 0)
  );
}

function isPositiveInteger(value) {
  return Number.isInteger(value) && value > 0;
}

function throwValidation(message) {
  throwAppError(message, ERROR_CODE.VALIDATIONERR);
}

module.exports = {
  isAlphaNumeric,
  isPositiveInteger,
  isValidHttpUrl,
  isValidSlug,
  randomSuffix,
  slugify,
  throwValidation,
};
