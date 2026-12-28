const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const { validate } = require('../middleware/validate');
const {
  objectIdParamSchema,
  createIncidentSchema,
  listIncidentsQuerySchema,
  updateIncidentStatusSchema,
  addTimelineNoteSchema,
} = require('../validators/schemas');
const ctrl = require('../controllers/incidentController');

const router = express.Router();

router.get('/', validate({ query: listIncidentsQuerySchema }), asyncHandler(ctrl.listIncidents));
router.get('/:id', validate({ params: objectIdParamSchema }), asyncHandler(ctrl.getIncidentById));
router.post('/', validate({ body: createIncidentSchema }), asyncHandler(ctrl.createIncident));
router.patch(
  '/:id/status',
  validate({ params: objectIdParamSchema, body: updateIncidentStatusSchema }),
  asyncHandler(ctrl.updateIncidentStatus)
);
router.post(
  '/:id/timeline',
  validate({ params: objectIdParamSchema, body: addTimelineNoteSchema }),
  asyncHandler(ctrl.addTimelineNote)
);
router.delete('/:id', validate({ params: objectIdParamSchema }), asyncHandler(ctrl.deleteIncident));

module.exports = router;
