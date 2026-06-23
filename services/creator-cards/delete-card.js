const validator = require('@app-core/validator');
const { throwAppError, ERROR_CODE } = require('@app-core/errors');
const CreatorCard = require('@app/repository/creator-card');
const { CreatorCardMessages } = require('@app/messages');
const serializeCard = require('./serialize-card');

const deleteCardSpec = `root {
  slug string<trim|lengthBetween:5,50>
  creator_reference string<trim|length:20>
}`;

const parsedDeleteCardSpec = validator.parse(deleteCardSpec);

async function deleteCard(serviceData) {
  const data = validator.validate(serviceData, parsedDeleteCardSpec);
  const card = await CreatorCard.findOne({
    query: {
      slug: data.slug,
      creator_reference: data.creator_reference,
      deleted: null,
    },
  });

  if (!card) {
    throwAppError(CreatorCardMessages.NOT_FOUND, ERROR_CODE.NF01);
  }

  const deletedAt = Date.now();
  const rawModel = CreatorCard.raw();

  if (rawModel.findOneAndUpdate) {
    const updatedCard = await rawModel.findOneAndUpdate(
      { slug: data.slug, creator_reference: data.creator_reference, deleted: null },
      { deleted: deletedAt, updated: deletedAt },
      { new: true, lean: true }
    );

    return serializeCard(
      { ...updatedCard, ...card, deleted: deletedAt, updated: deletedAt },
      {
        includeAccessCode: true,
      }
    );
  }

  await CreatorCard.updateOne({
    query: { slug: data.slug, creator_reference: data.creator_reference, deleted: null },
    updateValues: { deleted: deletedAt, updated: deletedAt },
  });

  return serializeCard(
    { ...card, deleted: deletedAt, updated: deletedAt },
    { includeAccessCode: true }
  );
}

module.exports = deleteCard;
