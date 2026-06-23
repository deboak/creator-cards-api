const validator = require('@app-core/validator');
const { throwAppError, ERROR_CODE } = require('@app-core/errors');
const CreatorCard = require('@app/repository/creator-card');
const { CreatorCardMessages } = require('@app/messages');
const serializeCard = require('./serialize-card');

const getCardSpec = `root {
  slug string<trim|lengthBetween:5,50>
  access_code? string<trim|length:6>
}`;

const parsedGetCardSpec = validator.parse(getCardSpec);

async function getCard(serviceData) {
  const data = validator.validate(serviceData, parsedGetCardSpec);
  const card = await CreatorCard.findOne({ query: { slug: data.slug, deleted: null } });

  if (!card) {
    throwAppError(CreatorCardMessages.NOT_FOUND, ERROR_CODE.NF01);
  }

  if (card.status === 'draft') {
    throwAppError(CreatorCardMessages.NOT_FOUND, ERROR_CODE.NF02);
  }

  if (card.access_type === 'private' && !data.access_code) {
    throwAppError(CreatorCardMessages.PRIVATE_ACCESS_REQUIRED, ERROR_CODE.AC03);
  }

  if (card.access_type === 'private' && data.access_code !== card.access_code) {
    throwAppError(CreatorCardMessages.INVALID_ACCESS_CODE, ERROR_CODE.AC04);
  }

  return serializeCard(card);
}

module.exports = getCard;
