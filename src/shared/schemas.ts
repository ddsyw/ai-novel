import { z } from 'zod';

export const ReviewSeveritySchema = z.enum(['blocking', 'warning', 'info']);
export type ReviewSeverity = z.infer<typeof ReviewSeveritySchema>;

export const TaskStateSchema = z.enum(['queued', 'running', 'paused', 'failed', 'succeeded', 'cancelled']);
export type TaskState = z.infer<typeof TaskStateSchema>;

export const VersionStateSchema = z.enum(['writing', 'ready', 'failed']);
export type VersionState = z.infer<typeof VersionStateSchema>;

export const ArtifactTypeSchema = z.enum([
  'projectBrief',
  'storyBible',
  'outline',
  'memoryLedger',
  'chapter',
  'review',
  'export'
]);
export type ArtifactType = z.infer<typeof ArtifactTypeSchema>;

export const AutomationModeSchema = z.enum(['auto', 'autoWithPauses']);
export type AutomationMode = z.infer<typeof AutomationModeSchema>;

export const BudgetSchema = z.object({
  maxTokensPerRun: z.number().int().positive(),
  maxCostCentsPerRun: z.number().int().positive(),
  maxRetriesPerStep: z.number().int().min(0).max(5),
  maxReviewRewrites: z.number().int().min(0).max(3),
  stepTimeoutMs: z.number().int().min(1000)
});
export type Budget = z.infer<typeof BudgetSchema>;

export const ProjectConfigSchema = z.object({
  title: z.string().min(1),
  genre: z.string().min(1),
  targetAudience: z.string().min(1),
  premise: z.string().min(1),
  protagonistPreference: z.string().min(1),
  powerSystem: z.string().min(1),
  tabooItems: z.array(z.string().min(1)),
  chapterCount: z.literal(3),
  defaultChapterLength: z.number().int().min(2400).max(3600),
  automationMode: AutomationModeSchema,
  modelProvider: z.string().min(1),
  modelName: z.string().min(1).optional(),
  budgets: BudgetSchema
});
export type ProjectConfig = z.infer<typeof ProjectConfigSchema>;

export const ProjectSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  config: ProjectConfigSchema,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime()
});
export type Project = z.infer<typeof ProjectSchema>;

export const VersionRecordSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  artifactType: ArtifactTypeSchema,
  artifactKey: z.string().min(1),
  versionNumber: z.number().int().positive(),
  state: VersionStateSchema,
  source: z.enum(['ai', 'user', 'system']),
  parentVersionId: z.string().min(1).nullable(),
  filePath: z.string().min(1),
  createdAt: z.string().datetime()
});
export type VersionRecord = z.infer<typeof VersionRecordSchema>;

export const ReviewIssueSchema = z.object({
  severity: ReviewSeveritySchema,
  code: z.string().min(1),
  message: z.string().min(1),
  suggestion: z.string().min(1)
});
export type ReviewIssue = z.infer<typeof ReviewIssueSchema>;

export const ReviewReportSchema = z.object({
  chapterNumber: z.number().int().min(1).max(3).optional(),
  issues: z.array(ReviewIssueSchema),
  accepted: z.boolean()
});
export type ReviewReport = z.infer<typeof ReviewReportSchema>;

export const TaskSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  state: TaskStateSchema,
  currentStep: z.string().min(1),
  latestError: z.string().nullable(),
  retryCount: z.number().int().min(0),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime()
});
export type Task = z.infer<typeof TaskSchema>;
