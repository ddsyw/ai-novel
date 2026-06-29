import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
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

  it('saves user artifact edits as accepted versions through the API', async () => {
    const root = mkdtempSync(join(tmpdir(), 'novel-runtime-edit-'));
    const runtime = createInMemoryWorkbenchRuntime({ projectRoot: root });
    const app = buildServer({ runtime });
    const createResponse = await app.inject({ method: 'POST', url: '/api/projects', payload: projectPayload });
    const project = createResponse.json() as { id: string; slug: string };

    const saveResponse = await app.inject({
      method: 'PUT',
      url: `/api/projects/${project.id}/artifacts/story-bible`,
      payload: { content: '{"text":"人工改过的故事圣经"}' }
    });
    expect(saveResponse.statusCode).toBe(200);
    expect(saveResponse.json().source).toBe('user');

    const readResponse = await app.inject({
      method: 'GET',
      url: `/api/projects/${project.id}/artifacts/story-bible`
    });
    expect(readResponse.body).toContain('人工改过的故事圣经');
  });

  it('pauses generation for user confirmation in auto-with-pauses mode and resumes after accepting artifacts', async () => {
    const root = mkdtempSync(join(tmpdir(), 'novel-runtime-pauses-'));
    const runtime = createInMemoryWorkbenchRuntime({ projectRoot: root });
    const app = buildServer({ runtime });
    const createResponse = await app.inject({
      method: 'POST',
      url: '/api/projects',
      payload: { ...projectPayload, automationMode: 'autoWithPauses' }
    });
    const project = createResponse.json() as { id: string };

    const firstStart = await app.inject({ method: 'POST', url: `/api/projects/${project.id}/tasks/generate` });
    const firstTaskId = (firstStart.json() as { taskId: string }).taskId;
    let firstTask = { state: 'queued', currentStep: 'story-bible' };
    for (let attempt = 0; attempt < 50; attempt += 1) {
      const response = await app.inject({ method: 'GET', url: `/api/tasks/${firstTaskId}` });
      firstTask = response.json() as { state: string; currentStep: string };
      if (firstTask.state === 'paused') break;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    expect(firstTask).toMatchObject({ state: 'paused', currentStep: 'story-bible' });

    await app.inject({
      method: 'POST',
      url: `/api/tasks/${firstTaskId}/resume`,
      payload: { acceptedArtifactKey: 'story-bible' }
    });
    let secondTask = { state: 'queued', currentStep: 'outline' };
    for (let attempt = 0; attempt < 50; attempt += 1) {
      const response = await app.inject({ method: 'GET', url: `/api/tasks/${firstTaskId}` });
      secondTask = response.json() as { state: string; currentStep: string };
      if (secondTask.state === 'paused' && secondTask.currentStep === 'outline') break;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    expect(secondTask).toMatchObject({ state: 'paused', currentStep: 'outline' });
  });

  it('can cancel a paused task and retry a failed task from accepted artifacts', async () => {
    const root = mkdtempSync(join(tmpdir(), 'novel-runtime-task-controls-'));
    const runtime = createInMemoryWorkbenchRuntime({ projectRoot: root });
    const app = buildServer({ runtime });
    const createResponse = await app.inject({
      method: 'POST',
      url: '/api/projects',
      payload: { ...projectPayload, automationMode: 'autoWithPauses' }
    });
    const project = createResponse.json() as { id: string };

    const startResponse = await app.inject({ method: 'POST', url: `/api/projects/${project.id}/tasks/generate` });
    const taskId = (startResponse.json() as { taskId: string }).taskId;
    for (let attempt = 0; attempt < 50; attempt += 1) {
      const response = await app.inject({ method: 'GET', url: `/api/tasks/${taskId}` });
      if ((response.json() as { state: string }).state === 'paused') break;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }

    const cancelResponse = await app.inject({ method: 'POST', url: `/api/tasks/${taskId}/cancel` });
    expect(cancelResponse.statusCode).toBe(200);
    expect(cancelResponse.json().state).toBe('cancelled');

    const retryResponse = await app.inject({ method: 'POST', url: `/api/tasks/${taskId}/retry` });
    expect(retryResponse.statusCode).toBe(409);
  });

  it('exposes review reports and can rerun review for an accepted chapter', async () => {
    const root = mkdtempSync(join(tmpdir(), 'novel-runtime-review-'));
    const runtime = createInMemoryWorkbenchRuntime({ projectRoot: root });
    const app = buildServer({ runtime });
    const createResponse = await app.inject({ method: 'POST', url: '/api/projects', payload: projectPayload });
    const project = createResponse.json() as { id: string };

    const generateResponse = await app.inject({ method: 'POST', url: `/api/projects/${project.id}/tasks/generate` });
    const taskId = (generateResponse.json() as { taskId: string }).taskId;
    for (let attempt = 0; attempt < 50; attempt += 1) {
      const taskResponse = await app.inject({ method: 'GET', url: `/api/tasks/${taskId}` });
      if ((taskResponse.json() as { state: string }).state === 'succeeded') break;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }

    const reviewResponse = await app.inject({
      method: 'GET',
      url: `/api/projects/${project.id}/reviews/chapter-001`
    });
    expect(reviewResponse.statusCode).toBe(200);
    expect(reviewResponse.json().accepted).toBe(true);

    const rerunResponse = await app.inject({
      method: 'POST',
      url: `/api/projects/${project.id}/reviews/chapter-001/rerun`
    });
    expect(rerunResponse.statusCode).toBe(200);
    expect(rerunResponse.json().chapterNumber).toBe(1);
  });

  it('enters read-only repair mode when a persisted project has orphan files on startup', async () => {
    const root = mkdtempSync(join(tmpdir(), 'novel-runtime-repair-'));
    const databasePath = join(root, 'workbench.sqlite');
    const runtime = createWorkbenchRuntime({ projectRoot: root, databasePath });
    const created = runtime.createProject(projectPayload);
    mkdirSync(join(root, created.slug), { recursive: true });
    writeFileSync(join(root, created.slug, 'orphan.md'), 'orphan');

    const reopened = createWorkbenchRuntime({ projectRoot: root, databasePath });
    expect(reopened.isRepairMode()).toBe(true);
    expect(() => reopened.startGeneration(created.id)).toThrow(/read-only repair mode/);
    expect(reopened.repairProject(created.id).removedOrphans).toEqual([`${created.slug}/orphan.md`]);
    expect(reopened.isRepairMode()).toBe(false);
  });
});
