import { describe, expect, it } from 'vitest';
import { makeId, slugifyTitle } from '../../src/shared/ids';

describe('id helpers', () => {
  it('creates readable slugs for Chinese and English titles', () => {
    expect(slugifyTitle('逆天改命 From Zero!')).toBe('ni-tian-gai-ming-from-zero');
  });

  it('prefixes generated IDs', () => {
    expect(makeId('project', 'abc123')).toBe('project_abc123');
  });

  it('uses a deterministic fallback when a title has no latin slug tokens', () => {
    expect(slugifyTitle('纯中文标题', 'project_abc123')).toBe('project_abc123');
  });
});
