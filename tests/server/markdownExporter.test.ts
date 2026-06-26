import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { exportMarkdownProject } from '../../src/server/export/markdownExporter';

describe('markdown exporter', () => {
  it('exports accepted artifacts without versions by default', () => {
    const root = mkdtempSync(join(tmpdir(), 'novel-export-'));
    const output = exportMarkdownProject({
      projectRoot: root,
      projectSlug: 'demo',
      artifacts: {
        storyBible: '{"title":"demo"}',
        outline: '# Outline',
        memoryLedger: '{"facts":[]}',
        chapters: ['# Chapter 1', '# Chapter 2', '# Chapter 3'],
        reviews: ['# Review 1', '# Review 2', '# Review 3']
      }
    });

    expect(existsSync(join(output, 'story-bible.json'))).toBe(true);
    expect(existsSync(join(output, 'versions'))).toBe(false);
  });
});
