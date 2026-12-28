const request = require('supertest');
const app = require('../src/app');
const {
  toSlug,
  computeMttrMinutes,
  deriveServiceStatus,
  wouldCreateCycle,
  computeBlastRadiusMap,
} = require('../src/utils/opsLogic');

describe('opsLogic pure helpers', () => {
  test('toSlug normalizes spaces and punctuation', () => {
    expect(toSlug('Payments Gateway (v2)!')).toBe('payments-gateway-v2');
    expect(toSlug('!!!')).toBe('service');
  });

  test('computeMttrMinutes calculates rounded duration and rejects reversed dates', () => {
    expect(computeMttrMinutes('2026-12-28T10:00:00Z', '2026-12-28T10:42:30Z')).toBe(42.5);
    expect(computeMttrMinutes('2026-12-28T10:00:00Z', '2026-12-28T10:00:00Z')).toBe(0);
    expect(computeMttrMinutes('2026-12-28T11:00:00Z', '2026-12-28T10:00:00Z')).toBeNull();
  });

  test('deriveServiceStatus keeps service in outage while another SEV1 remains open', () => {
    expect(deriveServiceStatus([])).toBe('healthy');
    expect(deriveServiceStatus([{ severity: 'SEV4', status: 'open' }])).toBe('healthy');
    expect(deriveServiceStatus([{ severity: 'SEV1', status: 'mitigated' }])).toBe('degraded');
    expect(
      deriveServiceStatus([
        { severity: 'SEV1', status: 'resolved' },
        { severity: 'SEV1', status: 'open' },
      ])
    ).toBe('outage');
    expect(
      deriveServiceStatus([
        { severity: 'SEV1', status: 'resolved' },
        { severity: 'SEV2', status: 'investigating' },
      ])
    ).toBe('degraded');
  });

  test('wouldCreateCycle detects self-loops and transitive cycles but allows diamond DAGs', () => {
    const services = [
      { _id: 'auth', dependencies: [] },
      { _id: 'pay', dependencies: ['auth'] },
      { _id: 'cart', dependencies: ['auth'] },
      { _id: 'ui', dependencies: ['pay', 'cart'] },
    ];

    expect(wouldCreateCycle('auth', ['auth'], services)).toBe(true);
    expect(wouldCreateCycle('auth', ['ui'], services)).toBe(true);
    expect(wouldCreateCycle('ui', ['pay', 'cart'], services)).toBe(false);
  });

  test('computeBlastRadiusMap propagates upstream outage to downstream services', () => {
    const raw = [
      { _id: 'auth', name: 'Auth-API', slug: 'auth-api', status: 'outage', dependencies: [] },
      { _id: 'pay', name: 'Payments', slug: 'payments', status: 'healthy', dependencies: ['auth'] },
      { _id: 'ui', name: 'Checkout', slug: 'checkout', status: 'healthy', dependencies: ['pay'] },
    ];

    const enriched = computeBlastRadiusMap(raw);
    const auth = enriched.find((s) => s._id === 'auth');
    const pay = enriched.find((s) => s._id === 'pay');
    const ui = enriched.find((s) => s._id === 'ui');

    expect(auth.impactedDownstream.map((s) => s._id)).toEqual(expect.arrayContaining(['pay', 'ui']));
    expect(pay.dependencyDegraded).toBe(true);
    expect(pay.effectiveStatus).toBe('degraded');
    expect(ui.dependencyDegraded).toBe(true);
    expect(ui.affectedBy[0]._id).toBe('auth');
  });
});

describe('Express API validation & health routes', () => {
  test('GET /api/health returns 200 ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  test('unknown route returns 404 JSON error', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('ROUTE_NOT_FOUND');
  });

  test('GET /api/services/:id rejects malformed ObjectId with 400', async () => {
    const res = await request(app).get('/api/services/not-a-valid-id');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('POST /api/services rejects missing name with 400', async () => {
    const res = await request(app).post('/api/services').send({ environment: 'prod' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('POST /api/incidents rejects invalid severity enum with 400', async () => {
    const res = await request(app).post('/api/incidents').send({
      title: 'Database spike',
      serviceId: '507f1f77bcf86cd799439011',
      severity: 'SEV99',
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('PATCH /api/incidents/:id/status rejects invalid status with 400', async () => {
    const res = await request(app)
      .patch('/api/incidents/507f1f77bcf86cd799439011/status')
      .send({ status: 'closed' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});
