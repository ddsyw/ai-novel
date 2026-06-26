import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { openDatabase } from '../../src/server/db/database';
import { createArtifactStore } from '../../src/server/storage/artifactStore';

describe('artifact store', () => {
  it('writes a ready version and updates the accepted file', () => {
    const root = mkdtempSync(join(tmpdir(), 'novel-store-'));
    const db = openDatabase(':memory:');
    const store = createArtifactStore({ db, projectRoot: root });

    const version = store.writeArtifact({
      projectId: 'project_abc',
      projectSlug: 'demo',
      artifactType: 'storyBible',
      artifactKey: 'story-bible',
      content: '{"title":"demo"}',
      source: 'ai',
      parentVersionId: null,
      accept: true
    });

    expect(version.state).toBe('ready');
    expect(existsSync(join(root, 'demo', 'story-bible.json'))).toBe(true);
    expect(readFileSync(join(root, 'demo', 'story-bible.json'), 'utf8')).toContain('demo');
  });

  it('detects orphan files during reconciliation', () => {
    const root = mkdtempSync(join(tmpdir(), 'novel-store-'));
    const db = openDatabase(':memory:');
    const store = createArtifactStore({ db, projectRoot: root });
    store.writeRawProjectFile('demo/orphan.md', 'orphan');

    expect(store.reconcileProject('demo').orphanFiles).toContain('demo/orphan.md');
  });

  it('marks a version failed and leaves the accepted pointer untouched when the accepted write fails', () => {
    const root = mkdtempSync(join(tmpdir(), 'novel-store-'));
    const db = openDatabase(':memory:');
    const store = createArtifactStore({
      db,
      projectRoot: root,
      writeFile: (path, content) => {
        if (path.endsWith('story-bible.json')) throw new Error('accepted write failed');
        writeFileSync(path, content);
      }
    });

    expect(() =>
      store.writeArtifact({
        projectId: 'project_abc',
        projectSlug: 'demo',
        artifactType: 'storyBible',
        artifactKey: 'story-bible',
        content: '{"title":"demo"}',
        source: 'ai',
        parentVersionId: null,
        accept: true
      })
    ).toThrow(/accepted write failed/);

    expect(db.prepare("SELECT state FROM versions WHERE artifact_key = 'story-bible'").get()).toEqual({ state: 'failed' });
    expect(db.prepare('SELECT COUNT(*) as count FROM accepted_versions').get()).toEqual({ count: 0 });
  });
});
