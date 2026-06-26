import { describe, expect, it } from 'vitest';
import { buildServer } from '../../src/server/api/server';
import { createInMemoryWorkbenchRuntime } from '../../src/server/runtime/workbenchRuntime';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

function buildTestServer() {
  const projectRoot = mkdtempSync(join(tmpdir(), 'novel-api-'));
  return buildServer({ runtime: createInMemoryWorkbenchRuntime({ projectRoot }) });
}

describe('local API', () => {
  it('reports health', async () => {
    const app = buildTestServer();
    const response = await app.inject({ method: 'GET', url: '/health' });
    expect(response.statusCode).toBe(200);
    expect(response.json().ok).toBe(true);
  });

  it('creates a project', async () => {
    const app = buildTestServer();
    const response = await app.inject({
      method: 'POST',
      url: '/api/projects',
      payload: {
        title: 'demo',
        genre: 'web爽文',
        targetAudience: '男频升级流读者',
        premise: '杂役逆袭。',
        protagonistPreference: '隐忍但不憋屈',
        powerSystem: '残卷系统',
        tabooItems: [],
        chapterCount: 3,
        defaultChapterLength: 3000,
        automationMode: 'autoWithPauses',
        modelProvider: 'mock',
        budgets: {
          maxTokensPerRun: 120000,
          maxCostCentsPerRun: 500,
          maxRetriesPerStep: 2,
          maxReviewRewrites: 1,
          stepTimeoutMs: 120000
        }
      }
    });

    expect(response.statusCode).toBe(201);
    expect(response.json().slug).toBe('demo');
  });

  it('allows only the configured local workbench origin', async () => {
    const app = buildTestServer();
    const allowed = await app.inject({
      method: 'OPTIONS',
      url: '/api/projects',
      headers: {
        origin: 'http://127.0.0.1:5173',
        'access-control-request-method': 'POST'
      }
    });
    expect(allowed.headers['access-control-allow-origin']).toBe('http://127.0.0.1:5173');

    const blocked = await app.inject({
      method: 'OPTIONS',
      url: '/api/projects',
      headers: {
        origin: 'http://evil.local',
        'access-control-request-method': 'POST'
      }
    });
    expect(blocked.headers['access-control-allow-origin']).toBeUndefined();
  });
});
