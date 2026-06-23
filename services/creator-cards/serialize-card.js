function serializeLinks(links = []) {
  if (!Array.isArray(links)) {
    return [];
  }

  return links.map((link) => ({
    title: link.title,
    url: link.url,
  }));
}

function serializeServiceRates(serviceRates) {
  if (!serviceRates) {
    return serviceRates;
  }

  return {
    currency: serviceRates.currency,
    rates: (Array.isArray(serviceRates.rates) ? serviceRates.rates : []).map((rate) => ({
      name: rate.name,
      description: rate.description,
      amount: rate.amount,
    })),
  };
}

function serializeCard(card, options = {}) {
  const response = {
    id: card._id,
    title: card.title,
    description: card.description,
    slug: card.slug,
    creator_reference: card.creator_reference,
    links: serializeLinks(card.links || []),
    service_rates: serializeServiceRates(card.service_rates),
    status: card.status,
    access_type: card.access_type,
    created: card.created,
    updated: card.updated,
    deleted: card.deleted === undefined ? null : card.deleted,
  };

  if (options.includeAccessCode) {
    response.access_code = card.access_code || null;
  }

  Object.keys(response).forEach((key) => {
    if (response[key] === undefined) {
      delete response[key];
    }
  });

  return response;
}

module.exports = serializeCard;
