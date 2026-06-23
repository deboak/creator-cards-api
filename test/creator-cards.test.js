const { expect } = require('chai');
const { MockModelStubs } = require('@app/mock-models');
const createCard = require('@app/services/creator-cards/create-card');
const getCard = require('@app/services/creator-cards/get-card');
const deleteCard = require('@app/services/creator-cards/delete-card');
const createMockServer = require('@app-core/mock-server');
const createCardEndpoint = require('../endpoints/creator-cards/create-card');
const getCardEndpoint = require('../endpoints/creator-cards/get-card');
const deleteCardEndpoint = require('../endpoints/creator-cards/delete-card');

const CreatorCardStub = MockModelStubs.CreatorCard;

function restore(stub) {
  if (stub) {
    stub.revert();
  }
}

function notFoundStub() {
  return CreatorCardStub.configureStubs({
    method: 'findOne',
    mockNull: true,
  });
}

function existingCardStub(card) {
  return CreatorCardStub.configureStubs({
    method: 'findOne',
    docConfig: card,
  });
}

describe('Creator Cards', () => {
  afterEach(() => {
    process.env.NO_SINGLE_ERRORS = '';
  });

  it('creates a full public creator card with id and no _id in the response', async () => {
    const findOneStub = notFoundStub();

    const card = await createCard({
      title: 'George Cooks',
      description: 'Weekly cooking podcast',
      slug: 'george-cooks',
      creator_reference: 'crt_8f2k1m9x4p7w3q5z',
      links: [{ title: 'YouTube', url: 'https://youtube.com/@georgecooks' }],
      service_rates: {
        currency: 'NGN',
        rates: [{ name: 'IG Story Post', description: 'One story mention', amount: 5000000 }],
      },
      status: 'published',
    });

    expect(card).to.include({
      title: 'George Cooks',
      slug: 'george-cooks',
      creator_reference: 'crt_8f2k1m9x4p7w3q5z',
      access_type: 'public',
      access_code: null,
      deleted: null,
    });
    expect(card).to.have.property('id');
    expect(card).to.not.have.property('_id');

    restore(findOneStub);
  });

  it('auto-generates a slug when omitted', async () => {
    const findOneStub = notFoundStub();

    const card = await createCard({
      title: 'Ada Designs Things',
      creator_reference: 'crt_a1b2c3d4e5f6g7h8',
      status: 'published',
    });

    expect(card.slug).to.equal('ada-designs-things');
    expect(card.access_type).to.equal('public');

    restore(findOneStub);
  });

  it('creates a private card and returns access_code only on creation', async () => {
    const findOneStub = notFoundStub();

    const card = await createCard({
      title: 'VIP Rate Card',
      creator_reference: 'crt_x9y8z7w6v5u4t3s2',
      status: 'published',
      access_type: 'private',
      access_code: 'A1B2C3',
    });

    expect(card.access_type).to.equal('private');
    expect(card.access_code).to.equal('A1B2C3');

    restore(findOneStub);
  });

  it('retrieves a public published card without leaking access_code', async () => {
    const findOneStub = existingCardStub({
      _id: '01JG8XYZA2B3C4D5E6F7G8H9J0',
      title: 'George Cooks',
      slug: 'george-cooks',
      creator_reference: 'crt_8f2k1m9x4p7w3q5z',
      status: 'published',
      access_type: 'public',
      access_code: 'A1B2C3',
      deleted: null,
    });

    const card = await getCard({ slug: 'george-cooks' });

    expect(card.id).to.equal('01JG8XYZA2B3C4D5E6F7G8H9J0');
    expect(card).to.not.have.property('access_code');
    expect(card).to.not.have.property('_id');

    restore(findOneStub);
  });

  it('retrieves a private card with a correct access code without leaking access_code', async () => {
    const findOneStub = existingCardStub({
      slug: 'vip-rate-card',
      status: 'published',
      access_type: 'private',
      access_code: 'A1B2C3',
      deleted: null,
    });

    const card = await getCard({ slug: 'vip-rate-card', access_code: 'A1B2C3' });

    expect(card.access_type).to.equal('private');
    expect(card).to.not.have.property('access_code');

    restore(findOneStub);
  });

  it('soft deletes a card and returns the deleted card in creation response format', async () => {
    const findOneStub = existingCardStub({
      _id: '01JG8XYZA2B3C4D5E6F7G8H9J0',
      title: 'Ada Designs Things',
      slug: 'ada-designs-things',
      creator_reference: 'crt_a1b2c3d4e5f6g7h8',
      status: 'published',
      access_type: 'private',
      access_code: 'A1B2C3',
      deleted: null,
    });

    const card = await deleteCard({
      slug: 'ada-designs-things',
      creator_reference: 'crt_a1b2c3d4e5f6g7h8',
    });

    expect(card.id).to.equal('01JG8XYZA2B3C4D5E6F7G8H9J0');
    expect(card.access_code).to.equal('A1B2C3');
    expect(card.deleted).to.be.a('number');

    restore(findOneStub);
  });

  it('returns SL02 for duplicate client-provided slugs', async () => {
    let error;

    try {
      await createCard({
        title: 'Another George',
        slug: 'george-cooks',
        creator_reference: 'crt_m1n2b3v4c5x6z7l8',
        status: 'published',
      });
    } catch (err) {
      error = err;
    }

    expect(error).to.not.equal(undefined);
    expect(error.errorCode).to.equal('SL02');
  });

  it('returns custom error code in HTTP error responses', async () => {
    const server = createMockServer(['endpoints/creator-cards']);
    const response = await server.post('/creator-cards', {
      body: {
        title: 'Another George',
        slug: 'george-cooks',
        creator_reference: 'crt_m1n2b3v4c5x6z7l8',
        status: 'published',
      },
    });

    expect(response.statusCode).to.equal(400);
    expect(response.data).to.include({
      message: 'Slug is already taken',
      errorCode: 'SL02',
      statusCode: 400,
    });
    expect(response.data).to.not.have.property('error');
    expect(response.data).to.not.have.property('status');
  });

  it('returns validation error codes in HTTP error responses', async () => {
    const server = createMockServer(['endpoints/creator-cards']);
    const response = await server.post('/creator-cards', {
      body: {
        title: 'Bad Status Card',
        creator_reference: 'crt_q1w2e3r4t5y6u7i8',
        status: 'archived',
      },
    });

    expect(response.statusCode).to.equal(400);
    expect(response.data.errorCode).to.equal('SPCL_VALIDATION');
    expect(response.data.statusCode).to.equal(400);
    expect(response.data).to.not.have.property('error');
    expect(response.data).to.not.have.property('status');
  });

  it('returns a JSON 404 response for missing routes', async () => {
    const server = createMockServer(['endpoints/creator-cards']);
    const response = await server.get('/missing-route');

    expect(response.statusCode).to.equal(404);
    expect(response.data).to.include({
      message: 'Resource not found.',
      errorCode: 'RESOURCE_NOT_FOUND',
      statusCode: 404,
    });
    expect(response.data).to.not.have.property('error');
    expect(response.data).to.not.have.property('status');
  });

  it('returns NF01 in the required HTTP error response format', async () => {
    const findOneStub = notFoundStub();
    const server = createMockServer(['endpoints/creator-cards']);
    const response = await server.get('/creator-cards/does-not-exist-123');

    expect(response.statusCode).to.equal(404);
    expect(response.data).to.include({
      message: 'Creator card not found',
      errorCode: 'NF01',
      statusCode: 404,
    });
    expect(response.data).to.not.have.property('error');
    expect(response.data).to.not.have.property('status');

    restore(findOneStub);
  });

  it('returns AC01 when private cards omit access_code', async () => {
    const findOneStub = notFoundStub();
    let error;

    try {
      await createCard({
        title: 'Secret Card',
        creator_reference: 'crt_q1w2e3r4t5y6u7i8',
        status: 'published',
        access_type: 'private',
      });
    } catch (err) {
      error = err;
    }

    expect(error).to.not.equal(undefined);
    expect(error.errorCode).to.equal('AC01');

    restore(findOneStub);
  });

  it('returns AC05 when public cards include access_code', async () => {
    const findOneStub = notFoundStub();
    let error;

    try {
      await createCard({
        title: 'Public Card',
        creator_reference: 'crt_q1w2e3r4t5y6u7i8',
        status: 'published',
        access_type: 'public',
        access_code: 'A1B2C3',
      });
    } catch (err) {
      error = err;
    }

    expect(error).to.not.equal(undefined);
    expect(error.errorCode).to.equal('AC05');

    restore(findOneStub);
  });

  it('returns validation errors for invalid framework fields and business fields', async () => {
    let badStatusError;
    let badUrlError;

    try {
      await createCard({
        title: 'Bad Status Card',
        creator_reference: 'crt_q1w2e3r4t5y6u7i8',
        status: 'archived',
      });
    } catch (err) {
      badStatusError = err;
    }

    const findOneStub = notFoundStub();

    try {
      await createCard({
        title: 'Bad Link Card',
        creator_reference: 'crt_q1w2e3r4t5y6u7i8',
        status: 'published',
        links: [{ title: 'Bad', url: 'ftp://example.com' }],
      });
    } catch (err) {
      badUrlError = err;
    }

    expect(badStatusError.errorCode).to.equal('SPCL_VALIDATION');
    expect(badUrlError.errorCode).to.equal('VALIDATION_ERROR');

    restore(findOneStub);
  });

  it('applies retrieval errors in the required order', async () => {
    const missingStub = notFoundStub();
    let missingError;

    try {
      await getCard({ slug: 'does-not-exist-123' });
    } catch (err) {
      missingError = err;
    }

    restore(missingStub);

    const draftStub = existingCardStub({
      slug: 'my-draft-card',
      status: 'draft',
      access_type: 'public',
      deleted: null,
    });
    let draftError;

    try {
      await getCard({ slug: 'my-draft-card' });
    } catch (err) {
      draftError = err;
    }

    restore(draftStub);

    const privateStub = existingCardStub({
      slug: 'vip-rate-card',
      status: 'published',
      access_type: 'private',
      access_code: 'A1B2C3',
      deleted: null,
    });
    let noPinError;
    let wrongPinError;

    try {
      await getCard({ slug: 'vip-rate-card' });
    } catch (err) {
      noPinError = err;
    }

    try {
      await getCard({ slug: 'vip-rate-card', access_code: 'WRONG1' });
    } catch (err) {
      wrongPinError = err;
    }

    expect(missingError.errorCode).to.equal('NF01');
    expect(draftError.errorCode).to.equal('NF02');
    expect(noPinError.errorCode).to.equal('AC03');
    expect(wrongPinError.errorCode).to.equal('AC04');

    restore(privateStub);
  });

  it('returns NF01 when deleting a non-existent card', async () => {
    const findOneStub = notFoundStub();
    let error;

    try {
      await deleteCard({
        slug: 'does-not-exist-123',
        creator_reference: 'crt_q1w2e3r4t5y6u7i8',
      });
    } catch (err) {
      error = err;
    }

    expect(error).to.not.equal(undefined);
    expect(error.errorCode).to.equal('NF01');

    restore(findOneStub);
  });

  it('keeps endpoint status and messages aligned with the brief', async () => {
    const findOneStub = notFoundStub();
    const createResponse = await createCardEndpoint.handler(
      {
        body: {
          title: 'Ada Designs Things',
          creator_reference: 'crt_a1b2c3d4e5f6g7h8',
          status: 'published',
        },
      },
      { http_statuses: { HTTP_200_OK: 200 } }
    );

    expect(createResponse.status).to.equal(200);
    expect(createResponse.message).to.equal('Creator Card Created Successfully.');
    expect(createResponse.data.slug).to.equal('ada-designs-things');

    restore(findOneStub);

    const getStub = existingCardStub({
      slug: 'ada-designs-things',
      status: 'published',
      access_type: 'public',
      deleted: null,
    });
    const getResponse = await getCardEndpoint.handler(
      {
        params: { slug: 'ada-designs-things' },
        query: {},
      },
      { http_statuses: { HTTP_200_OK: 200 } }
    );

    expect(getResponse.message).to.equal('Creator Card Retrieved Successfully.');

    const deleteResponse = await deleteCardEndpoint.handler(
      {
        params: { slug: 'ada-designs-things' },
        body: { creator_reference: 'crt_a1b2c3d4e5f6g7h8' },
      },
      { http_statuses: { HTTP_200_OK: 200 } }
    );

    expect(deleteResponse.message).to.equal('Creator Card Deleted Successfully.');

    restore(getStub);
  });
});
