const Service = require('../models/Service');
const Incident = require('../models/Incident');
const Runbook = require('../models/Runbook');
const AppError = require('../utils/AppError');
const {
  toSlug,
  deriveServiceStatus,
  wouldCreateCycle,
  computeBlastRadiusMap,
} = require('../utils/opsLogic');

async function recomputeServiceStatus(serviceId) {
  const openIncidents = await Incident.find(
    { serviceId, status: { $ne: 'resolved' } },
    { severity: 1, status: 1 }
  ).lean();

  const nextStatus = deriveServiceStatus(openIncidents);
  return Service.findByIdAndUpdate(
    serviceId,
    { status: nextStatus },
    { new: true, runValidators: true }
  );
}

async function listServices(_req, res) {
  const rawServices = await Service.find().sort({ name: 1 }).lean();
  const activeIncidentCounts = await Incident.aggregate([
    { $match: { status: { $ne: 'resolved' } } },
    { $group: { _id: '$serviceId', count: { $sum: 1 } } },
  ]);
  const countMap = new Map(activeIncidentCounts.map((c) => [String(c._id), c.count]));

  const enriched = computeBlastRadiusMap(rawServices).map((svc) => ({
    ...svc,
    activeIncidentCount: countMap.get(String(svc._id)) || 0,
  }));

  res.json({ services: enriched });
}

async function getServiceById(req, res) {
  const rawServices = await Service.find().lean();
  const enriched = computeBlastRadiusMap(rawServices);
  const service = enriched.find((s) => String(s._id) === req.params.id);

  if (!service) {
    throw new AppError('Service not found', 404, 'NOT_FOUND');
  }

  const [incidents, runbooks] = await Promise.all([
    Incident.find({ serviceId: service._id }).sort({ createdAt: -1 }).lean(),
    Runbook.find({ serviceId: service._id }).sort({ updatedAt: -1 }).lean(),
  ]);

  res.json({ service, incidents, runbooks });
}

async function createService(req, res) {
  const uniqueDeps = [...new Set((req.body.dependencies || []).map(String))];

  if (uniqueDeps.length > 0) {
    const foundCount = await Service.countDocuments({ _id: { $in: uniqueDeps } });
    if (foundCount !== uniqueDeps.length) {
      throw new AppError('One or more dependency service IDs do not exist', 400, 'INVALID_DEPENDENCY');
    }
  }

  const slug = toSlug(req.body.name);
  const service = await Service.create({
    name: req.body.name,
    slug,
    environment: req.body.environment,
    ownerTeam: req.body.ownerTeam,
    description: req.body.description,
    dependencies: uniqueDeps,
  });

  res.status(201).json({ service });
}

async function updateService(req, res) {
  const existing = await Service.findById(req.params.id);
  if (!existing) {
    throw new AppError('Service not found', 404, 'NOT_FOUND');
  }

  if (req.body.dependencies !== undefined) {
    const uniqueDeps = [...new Set(req.body.dependencies.map(String))];
    if (uniqueDeps.length > 0) {
      const foundCount = await Service.countDocuments({ _id: { $in: uniqueDeps } });
      if (foundCount !== uniqueDeps.length) {
        throw new AppError('One or more dependency service IDs do not exist', 400, 'INVALID_DEPENDENCY');
      }
      const allServices = await Service.find({}, { _id: 1, dependencies: 1 }).lean();
      if (wouldCreateCycle(existing._id.toString(), uniqueDeps, allServices)) {
        throw new AppError('Circular service dependency detected', 400, 'CYCLIC_DEPENDENCY');
      }
    }
    existing.dependencies = uniqueDeps;
  }

  if (req.body.name !== undefined) {
    existing.name = req.body.name;
    existing.slug = toSlug(req.body.name);
  }
  if (req.body.environment !== undefined) existing.environment = req.body.environment;
  if (req.body.ownerTeam !== undefined) existing.ownerTeam = req.body.ownerTeam;
  if (req.body.description !== undefined) existing.description = req.body.description;

  await existing.save();
  res.json({ service: existing });
}

async function deleteService(req, res) {
  const service = await Service.findByIdAndDelete(req.params.id);
  if (!service) {
    throw new AppError('Service not found', 404, 'NOT_FOUND');
  }

  // Cascade cleanup: detach from other services' dependencies and remove child records
  await Promise.all([
    Service.updateMany({ dependencies: service._id }, { $pull: { dependencies: service._id } }),
    Incident.deleteMany({ serviceId: service._id }),
    Runbook.deleteMany({ serviceId: service._id }),
  ]);

  res.json({ deletedId: service._id });
}

module.exports = {
  recomputeServiceStatus,
  listServices,
  getServiceById,
  createService,
  updateService,
  deleteService,
};
