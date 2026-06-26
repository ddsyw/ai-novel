import { describe, expect, it } from 'vitest';
import { openDatabase } from '../../src/server/db/database';
import { createModelGateway } from '../../src/server/model/modelGateway';
import { createSqliteModelCallLogger } from '../../src/server/model/modelCallLogger';
import { createMockAdapter } from '../../src/server/model/mockAdapter';
import type { ModelAdapter } from '../../src/server/model/types';

describe('model gateway', () => {
  it('returns deterministic mock output and records usage', async () => {
    const gateway = createModelGateway({
      adapters: { mock: createMockAdapter() },
      budget: {
        maxTokensPerRun: 1000,
        maxCostCentsPerRun: 100,
        maxRetriesPerStep: 2,
        maxReviewRewrites: 1,
        stepTimeoutMs: 10000
      }
    });

    const result = await gateway.generate({
      provider: 'mock',
      model: 'mock-writer',
      projectId: 'project_abc',
      taskId: 'task_abc',
      promptTemplateVersion: 'planner.v1',
      inputArtifactVersions: [],
      messages: [{ role: 'user', content: 'Generate story bible' }],
      params: { temperature: 0.2, maxTokens: 500 }
    });

    expect(result.text).toContain('mock-writer');
    expect(result.usage.tokensIn).toBeGreaterThan(0);
    expect(result.usage.estimatedCostCents).toBe(0);
  });

  it('stops before calling a model when token budget is exhausted', async () => {
    const gateway = createModelGateway({
      adapters: { mock: createMockAdapter() },
      budget: {
        maxTokensPerRun: 1,
        maxCostCentsPerRun: 100,
        maxRetriesPerStep: 2,
        maxReviewRewrites: 1,
        stepTimeoutMs: 10000
      }
    });

    await expect(
      gateway.generate({
        provider: 'mock',
        model: 'mock-writer',
        projectId: 'project_abc',
        taskId: 'task_abc',
        promptTemplateVersion: 'planner.v1',
        inputArtifactVersions: [],
        messages: [{ role: 'user', content: 'This request is over budget' }],
        params: { temperature: 0.2, maxTokens: 500 }
      })
    ).rejects.toThrow(/token budget/);
  });

  it('persists model call logs with prompt version, artifacts, params, usage, and errors', async () => {
    const db = openDatabase(':memory:');
    const gateway = createModelGateway({
      adapters: { mock: createMockAdapter() },
      budget: {
        maxTokensPerRun: 1000,
        maxCostCentsPerRun: 100,
        maxRetriesPerStep: 2,
        maxReviewRewrites: 1,
        stepTimeoutMs: 10000
      },
      logger: createSqliteModelCallLogger(db)
    });

    await gateway.generate({
      provider: 'mock',
      model: 'mock-writer',
      projectId: 'project_abc',
      taskId: 'task_abc',
      promptTemplateVersion: 'chapter-writer.v1',
      inputArtifactVersions: ['version_story', 'version_outline'],
      messages: [{ role: 'user', content: 'Generate chapter' }],
      params: { temperature: 0.3, maxTokens: 500 }
    });

    const row = db.prepare('SELECT prompt_template_version, input_artifact_versions_json, params_json, error_type FROM model_calls').get() as {
      prompt_template_version: string;
      input_artifact_versions_json: string;
      params_json: string;
      error_type: string | null;
    };
    expect(row.prompt_template_version).toBe('chapter-writer.v1');
    expect(JSON.parse(row.input_artifact_versions_json)).toEqual(['version_story', 'version_outline']);
    expect(JSON.parse(row.params_json)).toEqual({ temperature: 0.3, maxTokens: 500 });
    expect(row.error_type).toBeNull();
  });

  it('retries transient provider errors up to maxRetriesPerStep', async () => {
    let calls = 0;
    const flaky: ModelAdapter = {
      async generate() {
        calls += 1;
        if (calls < 3) throw new Error('upstream rate limit (429)');
        return { text: 'ok', usage: { tokensIn: 1, tokensOut: 1, estimatedCostCents: 0, durationMs: 1 }, rawSummary: '' };
      }
    };
    const gateway = createModelGateway({
      adapters: { flaky },
      budget: { maxTokensPerRun: 1000, maxCostCentsPerRun: 100, maxRetriesPerStep: 2, maxReviewRewrites: 1, stepTimeoutMs: 10000 }
    });

    const result = await gateway.generate({
      provider: 'flaky',
      model: 'm',
      projectId: 'project_abc',
      taskId: 'task_abc',
      promptTemplateVersion: 'planner.v1',
      inputArtifactVersions: [],
      messages: [{ role: 'user', content: 'go' }],
      params: { temperature: 0.2, maxTokens: 10 }
    });

    expect(result.text).toBe('ok');
    expect(calls).toBe(3);
  });

  it('estimates cost from a configured price table when the adapter reports zero', async () => {
    const paid: ModelAdapter = {
      async generate() {
        return { text: 'ok', usage: { tokensIn: 2000, tokensOut: 1000, estimatedCostCents: 0, durationMs: 1 }, rawSummary: '' };
      }
    };
    const gateway = createModelGateway({
      adapters: { paid },
      budget: { maxTokensPerRun: 100000, maxCostCentsPerRun: 100000, maxRetriesPerStep: 0, maxReviewRewrites: 0, stepTimeoutMs: 10000 },
      prices: { 'paid/m': { inCentsPer1k: 2, outCentsPer1k: 6 } }
    });

    const result = await gateway.generate({
      provider: 'paid',
      model: 'm',
      projectId: 'project_abc',
      taskId: 'task_abc',
      promptTemplateVersion: 'planner.v1',
      inputArtifactVersions: [],
      messages: [{ role: 'user', content: 'go' }],
      params: { temperature: 0.2, maxTokens: 10 }
    });

    expect(result.usage.estimatedCostCents).toBe(10);
  });
});
