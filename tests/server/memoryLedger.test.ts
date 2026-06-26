import { describe, expect, it } from 'vitest';
import { extractFactsFromAcceptedChapter, mergeAcceptedFacts } from '../../src/server/memory/memoryLedger';

describe('memory ledger', () => {
  it('extracts facts only from accepted chapter text', () => {
    const facts = extractFactsFromAcceptedChapter('第一章：林川获得残卷系统。地点：青云宗。');
    expect(facts).toContainEqual({ kind: 'character', name: '林川', value: '获得残卷系统' });
    expect(facts).toContainEqual({ kind: 'location', name: '青云宗', value: 'mentioned' });
  });

  it('keeps conflicting facts pending', () => {
    const result = mergeAcceptedFacts(
      [{ kind: 'character', name: '林川', value: '杂役弟子' }],
      [{ kind: 'character', name: '林川', value: '外门长老' }]
    );

    expect(result.readyFacts).toHaveLength(1);
    expect(result.pendingConflicts).toHaveLength(1);
  });
});
