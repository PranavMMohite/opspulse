require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB } = require('./config/db');
const Service = require('./models/Service');
const Incident = require('./models/Incident');
const Runbook = require('./models/Runbook');
const { toSlug, computeMttrMinutes } = require('./utils/opsLogic');

async function seed() {
  await connectDB(process.env.MONGODB_URI);

  await Promise.all([
    Runbook.deleteMany({}),
    Incident.deleteMany({}),
    Service.deleteMany({}),
  ]);

  const authApi = await Service.create({
    name: 'Auth-API',
    slug: toSlug('Auth-API'),
    environment: 'prod',
    ownerTeam: 'Identity',
    description: 'JWT issuance, OAuth2 callback handling, and session validation.',
    status: 'healthy',
    dependencies: [],
  });

  const paymentsGateway = await Service.create({
    name: 'Payments-Gateway',
    slug: toSlug('Payments-Gateway'),
    environment: 'prod',
    ownerTeam: 'Payments Core',
    description: 'Payment intent orchestration and webhook reconciliation.',
    status: 'outage',
    dependencies: [authApi._id],
  });

  const notificationWorker = await Service.create({
    name: 'Notification-Worker',
    slug: toSlug('Notification-Worker'),
    environment: 'prod',
    ownerTeam: 'Messaging',
    description: 'Async email, SMS, and webhook alert dispatcher.',
    status: 'degraded',
    dependencies: [authApi._id],
  });

  const checkoutUi = await Service.create({
    name: 'Checkout-UI',
    slug: toSlug('Checkout-UI'),
    environment: 'prod',
    ownerTeam: 'Commerce Web',
    description: 'Customer-facing checkout SPA and order confirmation flow.',
    status: 'healthy',
    dependencies: [paymentsGateway._id, notificationWorker._id],
  });

  const analyticsPipeline = await Service.create({
    name: 'Analytics-Pipeline',
    slug: toSlug('Analytics-Pipeline'),
    environment: 'staging',
    ownerTeam: 'Data Platform',
    description: 'Near-real-time event ingestion and revenue rollups.',
    status: 'healthy',
    dependencies: [paymentsGateway._id],
  });

  const now = Date.now();
  const min = (m) => new Date(now - m * 60000);

  const authCreated = min(240);
  const authResolved = min(198);
  const checkoutCreated = min(500);
  const checkoutResolved = min(432);

  await Incident.create([
    {
      title: 'Upstream PSP webhook timeout spikes (504)',
      summary: 'Payment confirmations stalling above 12s p99 latency on ap-south-1.',
      serviceId: paymentsGateway._id,
      severity: 'SEV1',
      status: 'investigating',
      reportedBy: 'Alertmanager',
      createdAt: min(18),
      timeline: [
        {
          message: 'Incident opened with severity SEV1.',
          author: 'Alertmanager',
          statusSnapshot: 'open',
          timestamp: min(18),
        },
        {
          message: 'Confirmed 504 errors from payment provider sandbox pool; inspecting retry queue.',
          author: 'Pranav Mohite',
          statusSnapshot: 'investigating',
          timestamp: min(11),
        },
      ],
    },
    {
      title: 'SMTP delivery backlog exceeding 500 queued jobs',
      summary: 'Delayed OTP and receipt emails during burst traffic.',
      serviceId: notificationWorker._id,
      severity: 'SEV3',
      status: 'open',
      reportedBy: 'Messaging Monitor',
      createdAt: min(35),
      timeline: [
        {
          message: 'Incident opened with severity SEV3.',
          author: 'Messaging Monitor',
          statusSnapshot: 'open',
          timestamp: min(35),
        },
      ],
    },
    {
      title: 'Redis JWKS cache miss storm after node restart',
      summary: 'Short CPU spike on Auth-API pods before cache warm-up stabilized.',
      serviceId: authApi._id,
      severity: 'SEV2',
      status: 'resolved',
      reportedBy: 'Prometheus',
      createdAt: authCreated,
      resolvedAt: authResolved,
      mttrMinutes: computeMttrMinutes(authCreated, authResolved),
      timeline: [
        {
          message: 'Incident opened with severity SEV2.',
          author: 'Prometheus',
          statusSnapshot: 'open',
          timestamp: authCreated,
        },
        {
          message: 'Pre-warmed signing keys and raised cache TTL to 15m.',
          author: 'On-Call SRE',
          statusSnapshot: 'resolved',
          timestamp: authResolved,
        },
      ],
    },
    {
      title: 'Broken checkout bundle after CDN invalidation',
      summary: 'Mismatched asset manifest returned 404 for 14% of new sessions.',
      serviceId: checkoutUi._id,
      severity: 'SEV1',
      status: 'resolved',
      reportedBy: 'Synthetic Canary',
      createdAt: checkoutCreated,
      resolvedAt: checkoutResolved,
      mttrMinutes: computeMttrMinutes(checkoutCreated, checkoutResolved),
      timeline: [
        {
          message: 'Incident opened with severity SEV1.',
          author: 'Synthetic Canary',
          statusSnapshot: 'open',
          timestamp: checkoutCreated,
        },
        {
          message: 'Rolled back manifest to previous release tag and purged CDN.',
          author: 'Commerce On-Call',
          statusSnapshot: 'resolved',
          timestamp: checkoutResolved,
        },
      ],
    },
  ]);

  await Runbook.create([
    {
      title: 'Payments-Gateway 504 Timeout Triage',
      serviceId: paymentsGateway._id,
      triggerSymptom: 'HTTP 504 error rate above 2% for 3 consecutive minutes',
      steps: [
        {
          title: 'Verify gateway pod readiness and restarts',
          command: 'kubectl get pods -n prod -l app=payments-gateway',
          isCritical: true,
        },
        {
          title: 'Check upstream PSP health endpoint',
          command: 'curl -sS -o /dev/null -w "%{http_code} %{time_total}s\\n" https://payments.internal/health',
          isCritical: true,
        },
        {
          title: 'Inspect dead-letter queue depth before replaying webhooks',
          command: 'node scripts/check-dlq.js --env=prod',
          isCritical: false,
        },
      ],
    },
    {
      title: 'Auth-API Token Signing Recovery',
      serviceId: authApi._id,
      triggerSymptom: 'Elevated 401/500 responses on /oauth/token',
      steps: [
        {
          title: 'Verify JWKS endpoint serves active key ID',
          command: 'curl -sf https://auth.internal/.well-known/jwks.json | jq ".keys[].kid"',
          isCritical: true,
        },
        {
          title: 'Check Redis cache connectivity and hit ratio',
          command: 'redis-cli -u $REDIS_URL INFO stats | grep keyspace',
          isCritical: false,
        },
      ],
    },
    {
      title: 'Notification-Worker Queue Drain',
      serviceId: notificationWorker._id,
      triggerSymptom: 'Pending email jobs above 500 for > 10 minutes',
      steps: [
        {
          title: 'Check worker replica count and scale if CPU < 70%',
          command: 'kubectl scale deployment/notification-worker -n prod --replicas=4',
          isCritical: true,
        },
        {
          title: 'Tail recent SMTP provider error codes',
          command: 'kubectl logs -n prod -l app=notification-worker --tail=100 | grep -i "smtp"',
          isCritical: false,
        },
      ],
    },
    {
      title: 'Checkout-UI Rollback Procedure',
      serviceId: checkoutUi._id,
      triggerSymptom: 'Canary checkout error or missing chunk 404',
      steps: [
        {
          title: 'Roll back deployment to previous healthy revision',
          command: 'kubectl rollout undo deployment/checkout-ui -n prod',
          isCritical: true,
        },
        {
          title: 'Confirm public health route returns 200',
          command: 'curl -I https://checkout.internal/',
          isCritical: true,
        },
      ],
    },
  ]);

  console.log('Seed complete: 5 services, 4 incidents, 4 runbooks.');
}

seed()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
