const { z } = require('zod');

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, 'Must be a valid 24-character MongoDB ObjectId');

const objectIdParamSchema = z.object({
  id: objectIdSchema,
});

const envEnum = z.enum(['prod', 'staging']);
const severityEnum = z.enum(['SEV1', 'SEV2', 'SEV3', 'SEV4']);
const incidentStatusEnum = z.enum(['open', 'investigating', 'mitigated', 'resolved']);

const createServiceSchema = z.object({
  name: z.string().trim().min(2, 'Service name must be at least 2 characters').max(80),
  environment: envEnum.optional().default('prod'),
  ownerTeam: z.string().trim().min(1).max(80).optional().default('Platform Engineering'),
  description: z.string().trim().max(300).optional().default(''),
  dependencies: z.array(objectIdSchema).optional().default([]),
});

const updateServiceSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    environment: envEnum.optional(),
    ownerTeam: z.string().trim().min(1).max(80).optional(),
    description: z.string().trim().max(300).optional(),
    dependencies: z.array(objectIdSchema).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update',
  });

const createIncidentSchema = z.object({
  title: z.string().trim().min(4, 'Incident title must be at least 4 characters').max(140),
  summary: z.string().trim().max(1000).optional().default(''),
  serviceId: objectIdSchema,
  severity: severityEnum,
  reportedBy: z.string().trim().min(1).max(80).optional().default('On-Call Engineer'),
});

const listIncidentsQuerySchema = z.object({
  status: incidentStatusEnum.optional(),
  severity: severityEnum.optional(),
  serviceId: objectIdSchema.optional(),
});

const updateIncidentStatusSchema = z.object({
  status: incidentStatusEnum,
  note: z.string().trim().max(500).optional(),
  author: z.string().trim().min(1).max(80).optional().default('On-Call Engineer'),
});

const addTimelineNoteSchema = z.object({
  message: z.string().trim().min(2, 'Note cannot be empty').max(500),
  author: z.string().trim().min(1).max(80).optional().default('On-Call Engineer'),
});

const runbookStepSchema = z.object({
  title: z.string().trim().min(2, 'Step title is required').max(200),
  command: z.string().trim().max(500).optional().default(''),
  isCritical: z.boolean().optional().default(false),
});

const createRunbookSchema = z.object({
  title: z.string().trim().min(3, 'Runbook title must be at least 3 characters').max(140),
  serviceId: objectIdSchema,
  triggerSymptom: z.string().trim().max(300).optional().default(''),
  steps: z.array(runbookStepSchema).min(1, 'Include at least one recovery step'),
});

const listRunbooksQuerySchema = z.object({
  serviceId: objectIdSchema.optional(),
});

const updateRunbookSchema = z
  .object({
    title: z.string().trim().min(3).max(140).optional(),
    triggerSymptom: z.string().trim().max(300).optional(),
    steps: z.array(runbookStepSchema).min(1).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update',
  });

module.exports = {
  objectIdParamSchema,
  createServiceSchema,
  updateServiceSchema,
  createIncidentSchema,
  listIncidentsQuerySchema,
  updateIncidentStatusSchema,
  addTimelineNoteSchema,
  createRunbookSchema,
  listRunbooksQuerySchema,
  updateRunbookSchema,
};
