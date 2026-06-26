import { describe, expect, it } from 'vitest';
import {
  ProjectConfigSchema,
  ReviewSeveritySchema,
  TaskStateSchema,
  VersionStateSchema
} from '../../src/shared/schemas';

describe('shared schemas', () => {
  it('validates the default project config shape', () => {
    const parsed = ProjectConfigSchema.parse({
      title: '逆天改命从杂役开始',
      genre: 'web爽文',
      targetAudience: '男频升级流读者',
      premise: '杂役觉醒残卷系统，在宗门大比前逆袭。',
      protagonistPreference: '隐忍但不憋屈',
      powerSystem: '残卷推演功法',
      tabooItems: ['仿写特定作者', '照搬已有作品'],
      chapterCount: 3,
      defaultChapterLength: 3000,
      automationMode: 'autoWithPauses',
      modelProvider: 'mock',
      modelName: 'mock-writer',
      budgets: {
        maxTokensPerRun: 120000,
        maxCostCentsPerRun: 500,
        maxRetriesPerStep: 2,
        maxReviewRewrites: 1,
        stepTimeoutMs: 120000
      }
    });

    expect(parsed.defaultChapterLength).toBe(3000);
    expect(parsed.budgets.maxRetriesPerStep).toBe(2);
  });

  it('rejects unsupported task and version states', () => {
    expect(() => TaskStateSchema.parse('waiting')).toThrow();
    expect(() => VersionStateSchema.parse('complete')).toThrow();
  });

  it('supports the review severity levels from the spec', () => {
    expect(ReviewSeveritySchema.options).toEqual(['blocking', 'warning', 'info']);
  });
});
