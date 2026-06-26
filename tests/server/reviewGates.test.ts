import { describe, expect, it } from 'vitest';
import { reviewChapterDraft } from '../../src/server/review/reviewGates';

describe('review gates', () => {
  it('blocks malformed or refused drafts', () => {
    const report = reviewChapterDraft({
      chapterNumber: 1,
      draft: 'I cannot write that.',
      tabooItems: ['照搬已有作品'],
      memoryConflicts: []
    });

    expect(report.accepted).toBe(false);
    expect(report.issues.some((issue) => issue.severity === 'blocking')).toBe(true);
  });

  it('marks weak hooks as warnings', () => {
    const report = reviewChapterDraft({
      chapterNumber: 1,
      draft: '主角醒来，吃饭，走路，睡觉。'.repeat(200),
      tabooItems: [],
      memoryConflicts: []
    });

    expect(report.issues.some((issue) => issue.severity === 'warning')).toBe(true);
  });

  it('records style observations as info without blocking acceptance', () => {
    const report = reviewChapterDraft({
      chapterNumber: 1,
      draft: '林川在青云宗还是杂役弟子。地点：青云宗。突然，残卷系统提示响起，林川抓住机会反手破局。'.repeat(120),
      tabooItems: [],
      memoryConflicts: []
    });

    expect(report.accepted).toBe(true);
    expect(report.issues.some((issue) => issue.severity === 'info')).toBe(true);
  });
});
