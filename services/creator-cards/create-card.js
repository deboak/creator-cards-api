const validator = require('@app-core/validator');
const { throwAppError, ERROR_CODE } = require('@app-core/errors');
const CreatorCard = require('@app/repository/creator-card');
const { CreatorCardMessages } = require('@app/messages');
const serializeCard = require('./serialize-card');
const {
  isAlphaNumeric,
  isPositiveInteger,
  isValidHttpUrl,
  isValidSlug,
  randomSuffix,
  slugify,
  throwValidation,
} = require('./helpers');

const createCardSpec = `root {
  title string<trim|lengthBetween:3,100>
  description? string<trim|maxLength:500>
  slug? string<trim|lengthBetween:5,50>
  creator_reference string<trim|length:20>
  links[]? {
    title string<trim|lengthBetween:1,100>
    url string<trim|maxLength:200>
  }
  service_rates? {
    currency string(NGN|USD|GBP|GHS)
    rates[] {
      name string<trim|lengthBetween:3,100>
      description string<trim|maxLength:250>
      amount number<min:1>
    }
  }
  status string(draft|published)
  access_type? string(public|private)
  access_code? string<trim|length:6>
}`;

const parsedCreateCardSpec = validator.parse(createCardSpec);

function validateLinks(links = []) {
  links.forEach((link) => {
    if (!isValidHttpUrl(link.url)) {
      throwValidation(
        'links.url must start with http:// or https:// and be at most 200 characters'
      );
    }
  });
}

function validateServiceRates(serviceRates) {
  if (!serviceRates) {
    return;
  }

  if (!Array.isArray(serviceRates.rates) || serviceRates.rates.length === 0) {
    throwValidation('service_rates.rates must be a non-empty array');
  }

  serviceRates.rates.forEach((rate) => {
    if (!isPositiveInteger(rate.amount)) {
      throwValidation('service_rates.rates.amount must be a positive integer');
    }
  });
}

async function slugExists(slug) {
  const existingCard = await CreatorCard.findOne({ query: { slug } });

  return Boolean(existingCard);
}

async function createAvailableSlug(baseSlug) {
  const slug = `${baseSlug || 'card'}-${randomSuffix()}`;

  if (await slugExists(slug)) {
    return createAvailableSlug(baseSlug);
  }

  return slug;
}

async function createUniqueSlug(title, requestedSlug) {
  if (requestedSlug) {
    const slug = requestedSlug.toLowerCase();

    if (!isValidSlug(slug)) {
      throwValidation('slug must contain only lowercase letters, numbers, hyphens and underscores');
    }

    if (await slugExists(slug)) {
      throwAppError(CreatorCardMessages.SLUG_TAKEN, ERROR_CODE.SL02);
    }

    return slug;
  }

  let slug = slugify(title);

  if (slug.length < 5 || (await slugExists(slug))) {
    slug = await createAvailableSlug(slug);
  }

  return slug;
}

async function createCard(serviceData) {
  const data = validator.validate(serviceData, parsedCreateCardSpec);
  const accessType = data.access_type || 'public';

  validateLinks(data.links);
  validateServiceRates(data.service_rates);

  if (accessType === 'private' && !data.access_code) {
    throwAppError(CreatorCardMessages.ACCESS_CODE_REQUIRED, ERROR_CODE.AC01);
  }

  if (accessType === 'public' && data.access_code) {
    throwAppError(CreatorCardMessages.ACCESS_CODE_PUBLIC, ERROR_CODE.AC05);
  }

  if (data.access_code && !isAlphaNumeric(data.access_code)) {
    throwValidation('access_code must be exactly 6 alphanumeric characters');
  }

  const slug = await createUniqueSlug(data.title, data.slug);

  const card = await CreatorCard.create({
    title: data.title,
    description: data.description,
    slug,
    creator_reference: data.creator_reference,
    links: data.links || [],
    service_rates: data.service_rates,
    status: data.status,
    access_type: accessType,
    access_code: accessType === 'private' ? data.access_code : null,
    deleted: null,
  });

  return serializeCard(card, { includeAccessCode: true });
}

module.exports = createCard;
