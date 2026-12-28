const Incident = require('../models/Incident');
const Service = require('../models/Service');
const AppError = require('../utils/AppError');
const { computeMttrMinutes } = require('../utils/opsLogic');
const { recomputeServiceStatus } = require('./serviceController');

async function listIncidents(req, res) {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.severity) filter.severity = req.query.severity;
  if (req.query.serviceId) filter.serviceId = req.query.serviceId;

  const incidents = await Incident.find(filter)
    .populate('serviceId', 'name slug environment status')
    .sort({ createdAt: -1 })
    .lean();

  res.json({ incidents });
}

async function getIncidentById(req, res) {
  const incident = await Incident.findById(req.params.id)
    .populate('serviceId', 'name slug environment status')
    .lean();

  if (!incident) {
    throw new AppError('Incident not found', 404, 'NOT_FOUND');
  }

  res.json({ incident });
}

async function createIncident(req, res) {
  const serviceExists = await Service.exists({ _id: req.body.serviceId });
  if (!serviceExists) {
    throw new AppError('Referenced service not found', 404, 'SERVICE_NOT_FOUND');
  }

  const incident = await Incident.create({
    title: req.body.title,
    summary: req.body.summary,
    serviceId: req.body.serviceId,
    severity: req.body.severity,
    reportedBy: req.body.reportedBy,
    status: 'open',
    timeline: [
      {
        message: `Incident opened with severity ${req.body.severity}.`,
        author: req.body.reportedBy,
        statusSnapshot: 'open',
      },
    ],
  });

  const updatedService = await recomputeServiceStatus(req.body.serviceId);
  await incident.populate('serviceId', 'name slug environment status');

  res.status(201).json({ incident, serviceStatus: updatedService.status });
}

async function updateIncidentStatus(req, res) {
  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    throw new AppError('Incident not found', 404, 'NOT_FOUND');
  }

  const prevStatus = incident.status;
  const nextStatus = req.body.status;

  if (nextStatus === 'resolved') {
    if (!incident.resolvedAt) {
      incident.resolvedAt = new Date();
    }
    incident.mttrMinutes = computeMttrMinutes(incident.createdAt, incident.resolvedAt);
  } else if (prevStatus === 'resolved') {
    // Reopening resets resolution metadata so MTTR stays accurate
    incident.resolvedAt = null;
    incident.mttrMinutes = null;
  }

  incident.status = nextStatus;
  incident.timeline.push({
    message: req.body.note || `Status changed from ${prevStatus} to ${nextStatus}.`,
    author: req.body.author,
    statusSnapshot: nextStatus,
  });

  await incident.save();
  const updatedService = await recomputeServiceStatus(incident.serviceId);
  await incident.populate('serviceId', 'name slug environment status');

  res.json({ incident, serviceStatus: updatedService.status });
}

async function addTimelineNote(req, res) {
  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    throw new AppError('Incident not found', 404, 'NOT_FOUND');
  }

  incident.timeline.push({
    message: req.body.message,
    author: req.body.author,
    statusSnapshot: incident.status,
  });

  await incident.save();
  await incident.populate('serviceId', 'name slug environment status');

  res.status(201).json({ incident });
}

async function deleteIncident(req, res) {
  const incident = await Incident.findByIdAndDelete(req.params.id);
  if (!incident) {
    throw new AppError('Incident not found', 404, 'NOT_FOUND');
  }

  const updatedService = await recomputeServiceStatus(incident.serviceId);
  res.json({ deletedId: incident._id, serviceStatus: updatedService?.status || null });
}

module.exports = {
  listIncidents,
  getIncidentById,
  createIncident,
  updateIncidentStatus,
  addTimelineNote,
  deleteIncident,
};
