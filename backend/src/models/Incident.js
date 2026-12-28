const mongoose = require('mongoose');

const timelineEntrySchema = new mongoose.Schema(
  {
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    author: {
      type: String,
      default: 'On-Call Engineer',
      trim: true,
      maxlength: 80,
    },
    statusSnapshot: {
      type: String,
      enum: ['open', 'investigating', 'mitigated', 'resolved'],
      required: true,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const incidentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    summary: {
      type: String,
      default: '',
      trim: true,
      maxlength: 1000,
    },
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: true,
      index: true,
    },
    severity: {
      type: String,
      enum: ['SEV1', 'SEV2', 'SEV3', 'SEV4'],
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['open', 'investigating', 'mitigated', 'resolved'],
      default: 'open',
      index: true,
    },
    reportedBy: {
      type: String,
      default: 'On-Call Engineer',
      trim: true,
      maxlength: 80,
    },
    timeline: [timelineEntrySchema],
    resolvedAt: {
      type: Date,
      default: null,
    },
    mttrMinutes: {
      type: Number,
      default: null,
      min: 0,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Incident', incidentSchema);
