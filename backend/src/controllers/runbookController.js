const Runbook = require('../models/Runbook');
const Service = require('../models/Service');
const AppError = require('../utils/AppError');

async function listRunbooks(req, res) {
  const filter = {};
  if (req.query.serviceId) filter.serviceId = req.query.serviceId;

  const runbooks = await Runbook.find(filter)
    .populate('serviceId', 'name slug environment')
    .sort({ updatedAt: -1 })
    .lean();

  res.json({ runbooks });
}

async function getRunbookById(req, res) {
  const runbook = await Runbook.findById(req.params.id)
    .populate('serviceId', 'name slug environment')
    .lean();

  if (!runbook) {
    throw new AppError('Runbook not found', 404, 'NOT_FOUND');
  }

  res.json({ runbook });
}

async function createRunbook(req, res) {
  const serviceExists = await Service.exists({ _id: req.body.serviceId });
  if (!serviceExists) {
    throw new AppError('Referenced service not found', 404, 'SERVICE_NOT_FOUND');
  }

  const runbook = await Runbook.create(req.body);
  await runbook.populate('serviceId', 'name slug environment');

  res.status(201).json({ runbook });
}

async function updateRunbook(req, res) {
  const runbook = await Runbook.findByIdAndUpdate(
    req.params.id,
    { $set: req.body },
    { new: true, runValidators: true }
  ).populate('serviceId', 'name slug environment');

  if (!runbook) {
    throw new AppError('Runbook not found', 404, 'NOT_FOUND');
  }

  res.json({ runbook });
}

async function deleteRunbook(req, res) {
  const runbook = await Runbook.findByIdAndDelete(req.params.id);
  if (!runbook) {
    throw new AppError('Runbook not found', 404, 'NOT_FOUND');
  }

  res.json({ deletedId: runbook._id });
}

module.exports = {
  listRunbooks,
  getRunbookById,
  createRunbook,
  updateRunbook,
  deleteRunbook,
};
