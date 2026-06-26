import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Project } from '../../src/shared/schemas';
import { openDatabase } from '../../src/server/db/database';
import { createModelGateway } from '../../src/server/model/modelGateway';
import { createMockAdapter } from '../../src/server/model/mockAdapter';
import { runProjectPipeline, transitionTask } from '../../src/server/orchestrator/pipeline';
import { createArtifactStore } from '../../src/server/storage/artifactStore';

function makeProject(id = 'project_abc'): Project {
  return {
    id,
    slug: 'demo',
    config: {
      title: 'demo',
      genre: 'web爽文',
      targetAudience: '男频升级流读者',
      premise: '杂役逆袭。',
      protagonistPreference: '隐忍但不憋屈',
      powerSystem: '残卷系统',
      tabooItems: [],
      chapterCount: 3,
      defaultChapterLength: 3000,
      automationMode: 'auto',
      modelProvider: 'mock',
      budgets: {
        maxTokensPerRun: 120000,
        maxCostCentsPerRun: 500,
        maxRetriesPerStep: 2,
        maxReviewRewrites: 1,
        stepTimeoutMs: 120000
      }
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

describe('pipeline', () => {
  it('enforces task transitions', () => {
    expect(transitionTask('queued', 'start')).toBe('running');
    expect(transitionTask('running', 'pause')).toBe('paused');
    expect(() => transitionTask('succeeded', 'start')).toThrow(/Invalid task transition/);
  });

  it('runs a mock three-chapter pipeline to exportable artifacts', async () => {
    const root = mkdtempSync(join(tmpdir(), 'novel-pipeline-'));
    const db = openDatabase(':memory:');
    const store = createArtifactStore({ db, projectRoot: root });
    const gateway = createModelGateway({
      adapters: { mock: createMockAdapter() },
      budget: {
        maxTokensPerRun: 120000,
        maxCostCentsPerRun: 500,
        maxRetriesPerStep: 2,
        maxReviewRewrites: 1,
        stepTimeoutMs: 120000
      }
    });

    const result = await runProjectPipeline({
      db,
      store,
      gateway,
      taskId: 'task_pipeline_test',
      project: makeProject()
    });

    expect(result.state).toBe('succeeded');
    expect(result.createdArtifacts).toContain('chapter-003');
    expect(result.createdArtifacts).toContain('chapter-003-review');
    expect(result.latestError).toBeNull();

    const taskRow = db.prepare('SELECT state, current_step FROM tasks WHERE id = ?').get('task_pipeline_test') as {
      state: string;
      current_step: string;
    };
    expect(taskRow.state).toBe('succeeded');
    expect(taskRow.current_step).toBe('export');

    const ledger = JSON.parse(store.readAccepted('demo', 'memory-ledger.json')) as { facts: Array<{ name: string }> };
    expect(ledger.facts.some((fact) => fact.name === '林川')).toBe(true);
  });

  it('resumes from the highest accepted chapter instead of restarting', async () => {
    const root = mkdtempSync(join(tmpdir(), 'novel-resume-'));
    const db = openDatabase(':memory:');
    const store = createArtifactStore({ db, projectRoot: root });
    const gateway = createModelGateway({
      adapters: { mock: createMockAdapter() },
      budget: {
        maxTokensPerRun: 120000,
        maxCostCentsPerRun: 500,
        maxRetriesPerStep: 2,
        maxReviewRewrites: 1,
        stepTimeoutMs: 120000
      }
    });
    const project = makeProject('project_res');

    for (const seed of [
      { artifactType: 'storyBible', artifactKey: 'story-bible', content: '{}' },
      { artifactType: 'outline', artifactKey: 'outline', content: '# Outline' },
      { artifactType: 'memoryLedger', artifactKey: 'memory-ledger', content: '{"facts":[]}' },
      { artifactType: 'chapter', artifactKey: 'chapter-001', content: '第一章已存在。' }
    ] as const) {
      store.writeArtifact({
        projectId: project.id,
        projectSlug: project.slug,
        artifactType: seed.artifactType,
        artifactKey: seed.artifactKey,
        content: seed.content,
        source: 'system',
        parentVersionId: null,
        accept: true
      });
    }

    const result = await runProjectPipeline({ db, store, gateway, project, taskId: 'task_resume' });

    expect(result.state).toBe('succeeded');
    expect(result.createdArtifacts).not.toContain('chapter-001');
    expect(result.createdArtifacts).toContain('chapter-002');
    expect(result.createdArtifacts).toContain('chapter-003');
  });
});
