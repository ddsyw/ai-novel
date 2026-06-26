import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createPathPolicy } from '../../src/server/security/pathPolicy';

describe('path policy', () => {
  it('allows paths inside the project root', () => {
    const root = mkdtempSync(join(tmpdir(), 'novel-root-'));
    const policy = createPathPolicy(root);
    expect(policy.resolveInsideRoot('projects/demo/story-bible.json')).toContain(root);
  });

  it('rejects path traversal', () => {
    const root = mkdtempSync(join(tmpdir(), 'novel-root-'));
    const policy = createPathPolicy(root);
    expect(() => policy.resolveInsideRoot('../outside.txt')).toThrow(/outside project root/);
  });
});
