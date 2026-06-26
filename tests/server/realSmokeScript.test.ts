import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('real model smoke script', () => {
  it('documents its opt-in environment guard', () => {
    const source = readFileSync('scripts/smoke-real-model.ts', 'utf8');
    expect(source).toContain('RUN_REAL_MODEL_SMOKE');
    expect(source).toContain('AI_NOVEL_OPENAI_API_KEY');
    expect(source).toContain('runProjectPipeline');
    expect(source).toContain('chapter-003');
  });
});
