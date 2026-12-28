const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const { validate } = require('../middleware/validate');
const {
  objectIdParamSchema,
  createRunbookSchema,
  listRunbooksQuerySchema,
  updateRunbookSchema,
} = require('../validators/schemas');
const ctrl = require('../controllers/runbookController');

const router = express.Router();

router.get('/', validate({ query: listRunbooksQuerySchema }), asyncHandler(ctrl.listRunbooks));
router.get('/:id', validate({ params: objectIdParamSchema }), asyncHandler(ctrl.getRunbookById));
router.post('/', validate({ body: createRunbookSchema }), asyncHandler(ctrl.createRunbook));
router.patch(
  '/:id',
  validate({ params: objectIdParamSchema, body: updateRunbookSchema }),
  asyncHandler(ctrl.updateRunbook)
);
router.delete('/:id', validate({ params: objectIdParamSchema }), asyncHandler(ctrl.deleteRunbook));

module.exports = router;
