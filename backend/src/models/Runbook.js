const mongoose = require('mongoose');

const runbookStepSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    command: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500,
    },
    isCritical: {
      type: Boolean,
      default: false,
    },
  },
  { _id: true }
);

const runbookSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: true,
      index: true,
    },
    triggerSymptom: {
      type: String,
      default: '',
      trim: true,
      maxlength: 300,
    },
    steps: {
      type: [runbookStepSchema],
      default: [],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Runbook', runbookSchema);
