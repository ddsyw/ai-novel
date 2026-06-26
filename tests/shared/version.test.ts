import { describe, expect, it } from 'vitest';
import { getAppVersionLabel } from '../../src/shared/version';

describe('getAppVersionLabel', () => {
  it('returns the MVP label', () => {
    expect(getAppVersionLabel()).toBe('ai-novel-workbench-mvp');
  });
});
