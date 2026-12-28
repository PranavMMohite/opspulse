const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const { validate } = require('../middleware/validate');
const {
  objectIdParamSchema,
  createServiceSchema,
  updateServiceSchema,
} = require('../validators/schemas');
const ctrl = require('../controllers/serviceController');

const router = express.Router();

router.get('/', asyncHandler(ctrl.listServices));
router.get('/:id', validate({ params: objectIdParamSchema }), asyncHandler(ctrl.getServiceById));
router.post('/', validate({ body: createServiceSchema }), asyncHandler(ctrl.createService));
router.patch(
  '/:id',
  validate({ params: objectIdParamSchema, body: updateServiceSchema }),
  asyncHandler(ctrl.updateService)
);
router.delete('/:id', validate({ params: objectIdParamSchema }), asyncHandler(ctrl.deleteService));

module.exports = router;
