import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ProjectConfig } from '../../src/shared/schemas';
import { buildServer } from '../../src/server/api/server';
import { createInMemoryWorkbenchRuntime, createWorkbenchRuntime } from '../../src/server/runtime/workbenchRuntime';

const projectPayload = {
  title: '逆天改命从杂役开始',
  genre: 'web爽文',
  targetAudience: '男频升级流读者',
  premise: '杂役觉醒残卷系统，在宗门大比前逆袭。',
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
} satisfies ProjectConfig;

describe('runtime API', () => {
  it('creates, starts generation, polls status, reads, and exports a project', async () => {
    const root = mkdtempSync(join(tmpdir(), 'novel-runtime-'));
    const runtime = createInMemoryWorkbenchRuntime({ projectRoot: root });
    const app = buildServer({ runtime });

    const createResponse = await app.inject({
      method: 'POST',
      url: '/api/projects',
      payload: projectPayload
    });
    expect(createResponse.statusCode).toBe(201);
    const project = createResponse.json() as { id: string; slug: string };

    const generateResponse = await app.inject({
      method: 'POST',
      url: `/api/projects/${project.id}/tasks/generate`
    });
    expect(generateResponse.statusCode).toBe(202);
    const started = generateResponse.json() as { taskId: string; state: string };
    expect(['queued', 'running']).toContain(started.state);

    let task: { state: string } = started;
    for (let attempt = 0; attempt < 50; attempt += 1) {
      const taskResponse = await app.inject({ method: 'GET', url: `/api/tasks/${started.taskId}` });
      expect(taskResponse.statusCode).toBe(200);
      task = taskResponse.json() as { state: string };
      if (['succeeded', 'paused', 'failed', 'cancelled'].includes(task.state)) break;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    expect(task.state).toBe('succeeded');

    const chapterResponse = await app.inject({
      method: 'GET',
      url: `/api/projects/${project.id}/artifacts/chapter-003`
    });
    expect(chapterResponse.statusCode).toBe(200);
    expect(chapterResponse.body).toContain('第 3 章');

    const exportResponse = await app.inject({
      method: 'POST',
      url: `/api/projects/${project.id}/exports/markdown`
    });
    expect(exportResponse.statusCode).toBe(201);
    expect(existsSync(join(exportResponse.json().outputPath, 'story-bible.json'))).toBe(true);
  });

  it('uses persistent SQLite runtime by default when no test runtime is injected', async () => {
    const root = mkdtempSync(join(tmpdir(), 'novel-runtime-persistent-'));
    const databasePath = join(root, 'workbench.sqlite');
    const runtime = createWorkbenchRuntime({ projectRoot: root, databasePath });
    const created = runtime.createProject(projectPayload);

    const reopened = createWorkbenchRuntime({ projectRoot: root, databasePath });
    expect(reopened.listProjects().map((project) => project.id)).toContain(created.id);
  });
});
