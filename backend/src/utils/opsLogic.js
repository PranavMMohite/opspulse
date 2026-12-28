function toSlug(name) {
  const base = String(name)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || 'service';
}

function computeMttrMinutes(createdAt, resolvedAt) {
  const start = new Date(createdAt).getTime();
  const end = new Date(resolvedAt).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) {
    return null;
  }
  return Math.round(((end - start) / 60000) * 10) / 10;
}

/**
 * Direct service health derived purely from non-resolved incidents:
 * - Active (open/investigating) SEV1 => 'outage'
 * - Mitigated SEV1, or active/mitigated SEV2/SEV3 => 'degraded'
 * - Otherwise (only SEV4 or none) => 'healthy'
 */
function deriveServiceStatus(incidents = []) {
  const active = incidents.filter((inc) => inc.status !== 'resolved');

  if (
    active.some(
      (inc) =>
        inc.severity === 'SEV1' &&
        (inc.status === 'open' || inc.status === 'investigating')
    )
  ) {
    return 'outage';
  }

  if (
    active.some(
      (inc) =>
        inc.severity === 'SEV1' ||
        inc.severity === 'SEV2' ||
        inc.severity === 'SEV3'
    )
  ) {
    return 'degraded';
  }

  return 'healthy';
}

/**
 * Detects whether setting `serviceId.dependencies = candidateDeps` introduces
 * a self-loop or transitive cycle in the dependency graph.
 */
function wouldCreateCycle(serviceId, candidateDeps, allServices) {
  const target = String(serviceId);
  const deps = candidateDeps.map(String);

  if (deps.includes(target)) {
    return true;
  }

  const graph = new Map();
  for (const svc of allServices) {
    graph.set(String(svc._id), (svc.dependencies || []).map(String));
  }
  graph.set(target, deps);

  const visited = new Set();
  const stack = [...deps];

  while (stack.length > 0) {
    const current = stack.pop();
    if (current === target) {
      return true;
    }
    if (visited.has(current)) continue;
    visited.add(current);

    const nextDeps = graph.get(current) || [];
    for (const next of nextDeps) {
      if (!visited.has(next)) {
        stack.push(next);
      }
    }
  }

  return false;
}

/**
 * Enriches each service with:
 * - directStatus: status from its own incidents
 * - effectiveStatus: worst of directStatus and transitive upstream health
 * - dependencyDegraded: true when healthy/degraded service is affected by upstream issues
 * - affectedBy: unhealthy upstream services [{ _id, name, status }]
 * - impactedDownstream: services that transitively depend on this service [{ _id, name, slug }]
 */
function computeBlastRadiusMap(services) {
  const byId = new Map();
  const dependents = new Map(); // upstreamId -> Set<downstreamId>

  for (const svc of services) {
    const id = String(svc._id);
    byId.set(id, svc);
    if (!dependents.has(id)) dependents.set(id, new Set());
  }

  for (const svc of services) {
    const id = String(svc._id);
    for (const depRaw of svc.dependencies || []) {
      const depId = String(depRaw._id || depRaw);
      if (byId.has(depId)) {
        dependents.get(depId).add(id);
      }
    }
  }

  return services.map((svc) => {
    const id = String(svc._id);

    // BFS upstream to find unhealthy dependencies
    const seenUp = new Set([id]);
    const upQueue = (svc.dependencies || []).map((d) => String(d._id || d));
    const affectedBy = [];

    while (upQueue.length > 0) {
      const depId = upQueue.shift();
      if (seenUp.has(depId) || !byId.has(depId)) continue;
      seenUp.add(depId);

      const depSvc = byId.get(depId);
      if (depSvc.status === 'outage' || depSvc.status === 'degraded') {
        affectedBy.push({
          _id: depSvc._id,
          name: depSvc.name,
          slug: depSvc.slug,
          status: depSvc.status,
        });
      }
      for (const nextDep of depSvc.dependencies || []) {
        const nextId = String(nextDep._id || nextDep);
        if (!seenUp.has(nextId)) upQueue.push(nextId);
      }
    }

    // BFS downstream to find impacted services
    const seenDown = new Set([id]);
    const downQueue = [...(dependents.get(id) || [])];
    const impactedDownstream = [];

    while (downQueue.length > 0) {
      const childId = downQueue.shift();
      if (seenDown.has(childId) || !byId.has(childId)) continue;
      seenDown.add(childId);

      const childSvc = byId.get(childId);
      impactedDownstream.push({
        _id: childSvc._id,
        name: childSvc.name,
        slug: childSvc.slug,
      });
      for (const nextChild of dependents.get(childId) || []) {
        if (!seenDown.has(nextChild)) downQueue.push(nextChild);
      }
    }

    const directStatus = svc.status || 'healthy';
    const dependencyDegraded = affectedBy.length > 0;
    let effectiveStatus = directStatus;
    if (directStatus === 'healthy' && dependencyDegraded) {
      effectiveStatus = 'degraded';
    }

    return {
      ...svc,
      directStatus,
      effectiveStatus,
      dependencyDegraded,
      affectedBy,
      impactedDownstream,
    };
  });
}

module.exports = {
  toSlug,
  computeMttrMinutes,
  deriveServiceStatus,
  wouldCreateCycle,
  computeBlastRadiusMap,
};
