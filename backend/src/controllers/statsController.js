const Service = require('../models/Service');
const Incident = require('../models/Incident');
const Runbook = require('../models/Runbook');
const { computeBlastRadiusMap } = require('../utils/opsLogic');

async function getStats(_req, res) {
  const [rawServices, incidents, runbookCount] = await Promise.all([
    Service.find().lean(),
    Incident.find().lean(),
    Runbook.countDocuments(),
  ]);

  const services = computeBlastRadiusMap(rawServices);
  const activeIncidents = incidents.filter((inc) => inc.status !== 'resolved');
  const resolvedWithMttr = incidents.filter(
    (inc) => inc.status === 'resolved' && typeof inc.mttrMinutes === 'number'
  );

  const avgMttrMinutes =
    resolvedWithMttr.length > 0
      ? Math.round(
          (resolvedWithMttr.reduce((sum, inc) => sum + inc.mttrMinutes, 0) /
            resolvedWithMttr.length) *
            10
        ) / 10
      : null;

  res.json({
    stats: {
      totalServices: services.length,
      healthyCount: services.filter((s) => s.effectiveStatus === 'healthy').length,
      degradedCount: services.filter((s) => s.effectiveStatus === 'degraded').length,
      outageCount: services.filter((s) => s.effectiveStatus === 'outage').length,
      dependencyDegradedCount: services.filter((s) => s.dependencyDegraded).length,
      activeIncidents: activeIncidents.length,
      activeSev1Sev2: activeIncidents.filter(
        (inc) => inc.severity === 'SEV1' || inc.severity === 'SEV2'
      ).length,
      resolvedCount: resolvedWithMttr.length,
      avgMttrMinutes,
      runbookCount,
    },
  });
}

module.exports = { getStats };
