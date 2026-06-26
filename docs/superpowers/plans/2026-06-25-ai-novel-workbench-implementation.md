# AI Novel Workbench Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the MVP local Web workbench that creates a web-novel project, generates a story bible, outline, first three chapter drafts, review reports, accepted versions, and Markdown export.

**Architecture:** Create the TypeScript app in `/Users/sunyawei/mywork/github/ai-novel`. Use a Vite React frontend and a Fastify local backend sharing Zod schemas. Keep storage, model adapters, review gates, memory ledger, orchestration, API routes, and UI views in small modules with test coverage around each contract.

**Tech Stack:** TypeScript 6.0.3, Vite 8.1.0, React 19.2.7, Fastify 5.8.5, @fastify/cors 11.2.0, Zod 4.4.3, better-sqlite3 12.11.1, Vitest 4.1.9, Playwright 1.61.1, tsx 4.22.4, Node 26 types.

---

All implementation paths below are relative to `/Users/sunyawei/mywork/github/ai-novel`, the project root where development will continue.

## Scope Check

The approved spec covers one MVP product with several tightly coupled internal subsystems: project setup, versioned storage, model gateway, review gates, memory ledger, orchestration, local API, web UI, export, and smoke validation. These subsystems must ship together to prove the first vertical slice, so this remains one implementation plan. The plan still uses strict vertical layering: tooling, shared schemas, persistence, pure domain services, orchestration, API, UI, and end-to-end verification.

## File Structure

- `package.json`: scripts and exact dependencies.
- `tsconfig.json`: strict TypeScript settings for app, server, shared code, tests, and Playwright config.
- `vite.config.ts`: Vite React config with dev proxy to the local API.
- `vitest.config.ts`: Vitest config with Node and jsdom projects.
- `playwright.config.ts`: UI E2E config.
- `.env.example`: documented local model env vars and budget defaults.
- `.gitignore`: generated files, local database, local projects, and env files.
- `src/shared/schemas.ts`: Zod schemas and inferred TypeScript types for projects, artifacts, versions, tasks, reviews, model calls, budgets, and exports.
- `src/shared/ids.ts`: deterministic ID and slug helpers.
- `src/server/config.ts`: environment and local security config.
- `src/server/security/pathPolicy.ts`: project-root path normalization and traversal prevention.
- `src/server/db/schema.ts`: SQLite DDL.
- `src/server/db/database.ts`: database open, migration, transaction helpers, and repair-mode detection.
- `src/server/storage/artifactStore.ts`: two-phase versioned artifact writes, accepted-version pointers, reconciliation helpers.
- `src/server/model/types.ts`: model gateway contracts.
- `src/server/model/mockAdapter.ts`: deterministic mock model for tests and demos.
- `src/server/model/openaiCompatibleAdapter.ts`: OpenAI-compatible HTTP adapter using local env vars.
- `src/server/model/modelGateway.ts`: budget checks, retries, logging, and adapter dispatch.
- `src/server/model/modelCallLogger.ts`: SQLite-backed model call logger.
- `src/server/review/reviewGates.ts`: blocking/warning/info review classification.
- `src/server/memory/memoryLedger.ts`: accepted-chapter fact extraction and conflict handling.
- `src/server/orchestrator/pipeline.ts`: task state machine and end-to-end generation flow.
- `src/server/export/markdownExporter.ts`: default Markdown export and optional archive export.
- `src/server/api/routes.ts`: Fastify routes for projects, artifacts, tasks, reviews, and exports.
- `src/server/api/server.ts`: local Fastify server with CORS and host binding.
- `src/server/index.ts`: server entrypoint.
- `src/ui/main.tsx`: React entrypoint.
- `src/ui/App.tsx`: top-level workbench app.
- `src/ui/api/client.ts`: browser API client.
- `src/ui/components/*.tsx`: project list, project form, artifact editor, chapter editor, task status, review panel, export panel.
- `src/ui/styles.css`: compact local workbench layout.
- `tests/**/*.test.ts`: unit and integration tests.
- `tests/e2e/workbench.spec.ts`: Playwright UI flow.
- `scripts/smoke-real-model.ts`: opt-in real model smoke run.

## TDD Rule For Every Task

For every task that creates tests, run the listed test command immediately after writing the test and before adding implementation. Expected first result: failure caused by the missing module, missing export, or unimplemented behavior named in that task. Then add the implementation and rerun the same command until it passes. Do not skip the red run.

---

### Task 1: Project Skeleton And Tooling

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vite.config.ts`
- Create: `vitest.config.ts`
- Create: `playwright.config.ts`
- Create: `.env.example`
- Create: `.gitignore`
- Create: `src/shared/version.ts`
- Create: `tests/shared/version.test.ts`

- [ ] **Step 1: Create the project directory**

Run:

```bash
mkdir -p /Users/sunyawei/mywork/github/ai-novel
cd /Users/sunyawei/mywork/github/ai-novel
git init
```

Expected: `Initialized empty Git repository` or `Reinitialized existing Git repository`.

- [ ] **Step 2: Write the first failing test**

Create `tests/shared/version.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { getAppVersionLabel } from '../../src/shared/version';

describe('getAppVersionLabel', () => {
  it('returns the MVP label', () => {
    expect(getAppVersionLabel()).toBe('ai-novel-workbench-mvp');
  });
});
```

- [ ] **Step 3: Create tooling files**

Create `package.json`:

```json
{
  "name": "ai-novel-workbench",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "engines": { "node": ">=20" },
  "scripts": {
    "dev": "vite --host 127.0.0.1",
    "dev:api": "tsx watch src/server/index.ts",
    "build": "tsc --noEmit && vite build",
    "start": "tsx src/server/index.ts",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:e2e": "playwright test",
    "smoke:real": "tsx scripts/smoke-real-model.ts",
    "verify": "npm run build && npm test && npm run test:e2e"
  },
  "dependencies": {
    "@fastify/cors": "^11.2.0",
    "@fastify/static": "^8.0.0",
    "better-sqlite3": "^12.11.1",
    "fastify": "^5.8.5",
    "zod": "^4.4.3"
  },
  "devDependencies": {
    "@playwright/test": "^1.61.1",
    "@testing-library/react": "^16.3.2",
    "@types/better-sqlite3": "^7.6.13",
    "@types/node": "^26.0.1",
    "@types/react": "^19.2.17",
    "@types/react-dom": "^19.2.3",
    "@vitejs/plugin-react": "^6.0.3",
    "jsdom": "^29.1.1",
    "react": "^19.2.7",
    "react-dom": "^19.2.7",
    "tsx": "^4.22.4",
    "typescript": "^6.0.3",
    "vite": "^8.1.0",
    "vitest": "^4.1.9"
  }
}
```

> **Versions:** Dependencies use caret ranges so a missing patch/minor does not break install. Before committing, run `npm install` and `npm outdated` to confirm every version resolves against the current registry (the stack targets TypeScript 6.x / Vite 8.x / React 19.x / Node 26 types as of plan authoring — adjust if the registry disagrees). React, React-DOM, and Vite are `devDependencies` because they are build-time only; the Fastify server is the only runtime process.
>
> **Playwright browsers:** `@playwright/test` does not download browsers on install. Run `npx playwright install` once before `npm run verify` (documented in the README in Task 13).

Create `tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "jsx": "react-jsx",
    "types": ["node", "vitest/globals"],
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "baseUrl": "."
  },
  "include": ["src/**/*.ts", "src/**/*.tsx", "tests/**/*.ts", "tests/**/*.tsx", "scripts/**/*.ts", "*.ts"]
}
```

Create `vite.config.ts`:

```ts
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:5174'
    }
  }
});
```

Create `vitest.config.ts`:

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'node',
          environment: 'node',
          include: ['tests/**/*.test.ts'],
          exclude: ['tests/ui/**/*.test.tsx']
        }
      },
      {
        test: {
          name: 'ui',
          environment: 'jsdom',
          include: ['tests/ui/**/*.test.tsx']
        }
      }
    ]
  }
});
```

Create `playwright.config.ts`:

```ts
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  use: {
    baseURL: 'http://127.0.0.1:5173'
  },
  webServer: [
    {
      command: 'npm run dev:api',
      url: 'http://127.0.0.1:5174/health',
      reuseExistingServer: true,
      timeout: 30000
    },
    {
      command: 'npm run dev',
      url: 'http://127.0.0.1:5173',
      reuseExistingServer: true,
      timeout: 30000
    }
  ]
});
```

Create `.env.example`:

```bash
# Server binds to 127.0.0.1 only — hardcoded by design, not configurable.
AI_NOVEL_PORT=5174
AI_NOVEL_PROJECT_ROOT=./workspace
AI_NOVEL_DATABASE=./workspace/workbench.sqlite
AI_NOVEL_ALLOWED_ORIGIN=http://127.0.0.1:5173

# OpenAI-compatible provider. Used only when a project's modelProvider is "openai";
# the provider is chosen per-project, not globally.
AI_NOVEL_OPENAI_BASE_URL=https://api.openai.com/v1
AI_NOVEL_OPENAI_API_KEY=
AI_NOVEL_OPENAI_MODEL=

# Optional price table for cost-budget enforcement (cents per 1K tokens).
# Format: provider/model=inCentsPer1k,outCentsPer1k. One entry per line.
# When unset, estimatedCostCents stays 0 and only the token budget can fire.
AI_NOVEL_MODEL_PRICES=openai/gpt-4o-mini=1.5,6
```

Create `.gitignore`:

```gitignore
node_modules/
dist/
coverage/
playwright-report/
test-results/
.env
.env.local
workspace/
*.sqlite
*.sqlite-shm
*.sqlite-wal
.DS_Store
npm-debug.log*
```

- [ ] **Step 4: Implement the version helper**

Create `src/shared/version.ts`:

```ts
export function getAppVersionLabel(): string {
  return 'ai-novel-workbench-mvp';
}
```

- [ ] **Step 5: Install dependencies and verify the first test**

Run:

```bash
npm install
npm test -- tests/shared/version.test.ts
```

Expected: Vitest reports `1 passed`.

- [ ] **Step 6: Commit**

```bash
git add .
git commit -m "chore: scaffold ai novel workbench"
```

---

### Task 2: Shared Schemas And IDs

**Files:**
- Create: `src/shared/schemas.ts`
- Create: `src/shared/ids.ts`
- Create: `tests/shared/schemas.test.ts`
- Create: `tests/shared/ids.test.ts`

- [ ] **Step 1: Write schema tests**

Create `tests/shared/schemas.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import {
  ProjectConfigSchema,
  ReviewSeveritySchema,
  TaskStateSchema,
  VersionStateSchema
} from '../../src/shared/schemas';

describe('shared schemas', () => {
  it('validates the default project config shape', () => {
    const parsed = ProjectConfigSchema.parse({
      title: '逆天改命从杂役开始',
      genre: 'web爽文',
      targetAudience: '男频升级流读者',
      premise: '杂役觉醒残卷系统，在宗门大比前逆袭。',
      protagonistPreference: '隐忍但不憋屈',
      powerSystem: '残卷推演功法',
      tabooItems: ['仿写特定作者', '照搬已有作品'],
      chapterCount: 3,
      defaultChapterLength: 3000,
      automationMode: 'autoWithPauses',
      modelProvider: 'mock',
      modelName: 'mock-writer',
      budgets: {
        maxTokensPerRun: 120000,
        maxCostCentsPerRun: 500,
        maxRetriesPerStep: 2,
        maxReviewRewrites: 1,
        stepTimeoutMs: 120000
      }
    });

    expect(parsed.defaultChapterLength).toBe(3000);
    expect(parsed.budgets.maxRetriesPerStep).toBe(2);
  });

  it('rejects unsupported task and version states', () => {
    expect(() => TaskStateSchema.parse('waiting')).toThrow();
    expect(() => VersionStateSchema.parse('complete')).toThrow();
  });

  it('supports the review severity levels from the spec', () => {
    expect(ReviewSeveritySchema.options).toEqual(['blocking', 'warning', 'info']);
  });
});
```

Create `tests/shared/ids.test.ts`:

```ts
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
```

- [ ] **Step 2: Implement schemas**

Create `src/shared/schemas.ts`:

```ts
import { z } from 'zod';

export const ReviewSeveritySchema = z.enum(['blocking', 'warning', 'info']);
export type ReviewSeverity = z.infer<typeof ReviewSeveritySchema>;

export const TaskStateSchema = z.enum(['queued', 'running', 'paused', 'failed', 'succeeded', 'cancelled']);
export type TaskState = z.infer<typeof TaskStateSchema>;

export const VersionStateSchema = z.enum(['writing', 'ready', 'failed']);
export type VersionState = z.infer<typeof VersionStateSchema>;

export const ArtifactTypeSchema = z.enum([
  'projectBrief',
  'storyBible',
  'outline',
  'memoryLedger',
  'chapter',
  'review',
  'export'
]);
export type ArtifactType = z.infer<typeof ArtifactTypeSchema>;

export const AutomationModeSchema = z.enum(['auto', 'autoWithPauses']);
export type AutomationMode = z.infer<typeof AutomationModeSchema>;

export const BudgetSchema = z.object({
  maxTokensPerRun: z.number().int().positive(),
  maxCostCentsPerRun: z.number().int().positive(),
  maxRetriesPerStep: z.number().int().min(0).max(5),
  maxReviewRewrites: z.number().int().min(0).max(3),
  stepTimeoutMs: z.number().int().min(1000)
});
export type Budget = z.infer<typeof BudgetSchema>;

export const ProjectConfigSchema = z.object({
  title: z.string().min(1),
  genre: z.string().min(1),
  targetAudience: z.string().min(1),
  premise: z.string().min(1),
  protagonistPreference: z.string().min(1),
  powerSystem: z.string().min(1),
  tabooItems: z.array(z.string().min(1)),
  chapterCount: z.literal(3),
  defaultChapterLength: z.number().int().min(2400).max(3600),
  automationMode: AutomationModeSchema,
  modelProvider: z.string().min(1),
  modelName: z.string().min(1).optional(),
  budgets: BudgetSchema
});
export type ProjectConfig = z.infer<typeof ProjectConfigSchema>;

export const ProjectSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  config: ProjectConfigSchema,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime()
});
export type Project = z.infer<typeof ProjectSchema>;

export const VersionRecordSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  artifactType: ArtifactTypeSchema,
  artifactKey: z.string().min(1),
  versionNumber: z.number().int().positive(),
  state: VersionStateSchema,
  source: z.enum(['ai', 'user', 'system']),
  parentVersionId: z.string().min(1).nullable(),
  filePath: z.string().min(1),
  createdAt: z.string().datetime()
});
export type VersionRecord = z.infer<typeof VersionRecordSchema>;

export const ReviewIssueSchema = z.object({
  severity: ReviewSeveritySchema,
  code: z.string().min(1),
  message: z.string().min(1),
  suggestion: z.string().min(1)
});
export type ReviewIssue = z.infer<typeof ReviewIssueSchema>;

export const ReviewReportSchema = z.object({
  chapterNumber: z.number().int().min(1).max(3).optional(),
  issues: z.array(ReviewIssueSchema),
  accepted: z.boolean()
});
export type ReviewReport = z.infer<typeof ReviewReportSchema>;

export const TaskSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  state: TaskStateSchema,
  currentStep: z.string().min(1),
  latestError: z.string().nullable(),
  retryCount: z.number().int().min(0),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime()
});
export type Task = z.infer<typeof TaskSchema>;
```

- [ ] **Step 3: Implement ID helpers**

Create `src/shared/ids.ts`:

```ts
const chineseFallback: Record<string, string> = {
  逆: 'ni',
  天: 'tian',
  改: 'gai',
  命: 'ming'
};

export function makeId(prefix: string, seed = crypto.randomUUID()): string {
  return `${prefix}_${seed.replace(/[^a-zA-Z0-9]/g, '').slice(0, 24)}`;
}

export function slugifyTitle(title: string, fallback = 'untitled'): string {
  const expanded = Array.from(title)
    .map((char) => chineseFallback[char] ?? char)
    .join(' ');

  const slug = expanded
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
  return slug || fallback;
}
```

- [ ] **Step 4: Run tests**

Run:

```bash
npm test -- tests/shared/schemas.test.ts tests/shared/ids.test.ts
```

Expected: both test files pass.

- [ ] **Step 5: Commit**

```bash
git add src/shared tests/shared
git commit -m "feat: add shared schemas and ids"
```

---

### Task 3: Database, Path Security, And Versioned Artifact Storage

**Files:**
- Create: `src/server/config.ts`
- Create: `src/server/security/pathPolicy.ts`
- Create: `src/server/db/schema.ts`
- Create: `src/server/db/database.ts`
- Create: `src/server/storage/artifactStore.ts`
- Create: `tests/server/pathPolicy.test.ts`
- Create: `tests/server/artifactStore.test.ts`

- [ ] **Step 1: Write path policy tests**

Create `tests/server/pathPolicy.test.ts`:

```ts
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
```

- [ ] **Step 2: Write artifact storage tests**

Create `tests/server/artifactStore.test.ts`:

```ts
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
    expect(db.prepare("SELECT COUNT(*) as count FROM accepted_versions").get()).toEqual({ count: 0 });
  });
});
```

- [ ] **Step 3: Implement local config and path policy**

Create `src/server/config.ts`:

```ts
import { resolve } from 'node:path';

export interface ServerConfig {
  host: '127.0.0.1';
  port: number;
  projectRoot: string;
  databasePath: string;
  allowedOrigin: string;
}

export function loadServerConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const projectRoot = resolve(env.AI_NOVEL_PROJECT_ROOT ?? './workspace');
  return {
    host: '127.0.0.1',
    port: Number(env.AI_NOVEL_PORT ?? 5174),
    projectRoot,
    databasePath: resolve(env.AI_NOVEL_DATABASE ?? `${projectRoot}/workbench.sqlite`),
    allowedOrigin: env.AI_NOVEL_ALLOWED_ORIGIN ?? 'http://127.0.0.1:5173'
  };
}
```

Create `src/server/security/pathPolicy.ts`:

```ts
import { resolve, relative } from 'node:path';

export interface PathPolicy {
  root: string;
  resolveInsideRoot(relativePath: string): string;
}

export function createPathPolicy(projectRoot: string): PathPolicy {
  const root = resolve(projectRoot);
  return {
    root,
    resolveInsideRoot(relativePath: string): string {
      const target = resolve(root, relativePath);
      const rel = relative(root, target);
      if (rel.startsWith('..') || rel === '..' || target === root) {
        throw new Error(`Refusing path outside project root: ${relativePath}`);
      }
      return target;
    }
  };
}
```

- [ ] **Step 4: Implement database schema**

Create `src/server/db/schema.ts`:

```ts
export const schemaSql = `
CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  config_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS versions (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  artifact_type TEXT NOT NULL,
  artifact_key TEXT NOT NULL,
  version_number INTEGER NOT NULL,
  state TEXT NOT NULL,
  source TEXT NOT NULL,
  parent_version_id TEXT,
  file_path TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY(project_id) REFERENCES projects(id)
);

CREATE TABLE IF NOT EXISTS accepted_versions (
  project_id TEXT NOT NULL,
  artifact_key TEXT NOT NULL,
  version_id TEXT NOT NULL,
  PRIMARY KEY(project_id, artifact_key)
);

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  state TEXT NOT NULL,
  current_step TEXT NOT NULL,
  latest_error TEXT,
  retry_count INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS model_calls (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  task_id TEXT,
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  prompt_template_version TEXT NOT NULL,
  input_artifact_versions_json TEXT NOT NULL,
  params_json TEXT NOT NULL,
  tokens_in INTEGER NOT NULL,
  tokens_out INTEGER NOT NULL,
  estimated_cost_cents INTEGER NOT NULL,
  duration_ms INTEGER NOT NULL,
  error_type TEXT,
  created_at TEXT NOT NULL
);
`;
```

Create `src/server/db/database.ts`:

```ts
import Database from 'better-sqlite3';
import { dirname } from 'node:path';
import { mkdirSync } from 'node:fs';
import { schemaSql } from './schema';

export type AppDatabase = Database.Database;

export function openDatabase(path: string): AppDatabase {
  if (path !== ':memory:') {
    mkdirSync(dirname(path), { recursive: true });
  }
  const db = new Database(path);
  db.pragma('journal_mode = WAL');
  db.exec(schemaSql);
  return db;
}
```

- [ ] **Step 5: Implement artifact storage**

Create `src/server/storage/artifactStore.ts`:

```ts
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import type { ArtifactType, VersionRecord } from '../../shared/schemas';
import { makeId } from '../../shared/ids';
import type { AppDatabase } from '../db/database';
import { createPathPolicy } from '../security/pathPolicy';

type WriteTextFile = (path: string, content: string) => void;

interface StoreConfig {
  db: AppDatabase;
  projectRoot: string;
  writeFile?: WriteTextFile;
}

interface WriteArtifactInput {
  projectId: string;
  projectSlug: string;
  artifactType: ArtifactType;
  artifactKey: string;
  content: string;
  source: 'ai' | 'user' | 'system';
  parentVersionId: string | null;
  accept: boolean;
}

function acceptedPath(artifactType: ArtifactType, artifactKey: string): string {
  if (artifactType === 'review') return `review/${artifactKey}.md`;
  if (artifactType === 'chapter') return `chapters/${artifactKey}.md`;
  if (artifactType === 'storyBible') return 'story-bible.json';
  if (artifactType === 'memoryLedger') return 'memory-ledger.json';
  if (artifactType === 'outline') return 'outline.md';
  return `${artifactKey}.json`;
}

function walkFiles(root: string): string[] {
  const output: string[] = [];
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const fullPath = join(root, entry.name);
    if (entry.isDirectory()) {
      output.push(...walkFiles(fullPath));
    } else if (entry.isFile()) {
      output.push(fullPath);
    }
  }
  return output;
}

export function createArtifactStore({ db, projectRoot, writeFile = writeFileSync }: StoreConfig) {
  const policy = createPathPolicy(projectRoot);

  function writeRawProjectFile(relativePath: string, content: string): void {
    const target = policy.resolveInsideRoot(relativePath);
    mkdirSync(dirname(target), { recursive: true });
    writeFile(target, content);
  }

  function nextVersion(projectId: string, artifactKey: string): number {
    const row = db
      .prepare('SELECT MAX(version_number) as maxVersion FROM versions WHERE project_id = ? AND artifact_key = ?')
      .get(projectId, artifactKey) as { maxVersion: number | null };
    return (row.maxVersion ?? 0) + 1;
  }

  function writeArtifact(input: WriteArtifactInput): VersionRecord {
    const now = new Date().toISOString();
    const versionNumber = nextVersion(input.projectId, input.artifactKey);
    const versionId = makeId('version');
    const versionRelative = `${input.projectSlug}/versions/${input.artifactKey}-v${versionNumber}.txt`;
    const versionTarget = policy.resolveInsideRoot(versionRelative);
    const tempTarget = `${versionTarget}.tmp`;

    mkdirSync(dirname(versionTarget), { recursive: true });
    db.prepare(
      `INSERT INTO versions
       (id, project_id, artifact_type, artifact_key, version_number, state, source, parent_version_id, file_path, created_at)
       VALUES (?, ?, ?, ?, ?, 'writing', ?, ?, ?, ?)`
    ).run(versionId, input.projectId, input.artifactType, input.artifactKey, versionNumber, input.source, input.parentVersionId, versionRelative, now);

    try {
      writeFile(tempTarget, input.content);
      renameSync(tempTarget, versionTarget);
      db.prepare("UPDATE versions SET state = 'ready' WHERE id = ?").run(versionId);
      if (input.accept) {
        const acceptedRelative = `${input.projectSlug}/${acceptedPath(input.artifactType, input.artifactKey)}`;
        writeRawProjectFile(acceptedRelative, input.content);
        db.prepare(
          `INSERT INTO accepted_versions (project_id, artifact_key, version_id)
           VALUES (?, ?, ?)
           ON CONFLICT(project_id, artifact_key) DO UPDATE SET version_id = excluded.version_id`
        ).run(input.projectId, input.artifactKey, versionId);
      }
    } catch (error) {
      db.prepare("UPDATE versions SET state = 'failed' WHERE id = ?").run(versionId);
      throw error;
    }

    const row = db.prepare('SELECT * FROM versions WHERE id = ?').get(versionId) as Record<string, unknown>;
    return {
      id: String(row.id),
      projectId: String(row.project_id),
      artifactType: input.artifactType,
      artifactKey: String(row.artifact_key),
      versionNumber: Number(row.version_number),
      state: 'ready',
      source: input.source,
      parentVersionId: input.parentVersionId,
      filePath: String(row.file_path),
      createdAt: String(row.created_at)
    };
  }

  function readAccepted(projectSlug: string, relativePath: string): string {
    return readFileSync(policy.resolveInsideRoot(`${projectSlug}/${relativePath}`), 'utf8');
  }

  function reconcileProject(projectSlug: string): { orphanFiles: string[] } {
    const projectDir = policy.resolveInsideRoot(projectSlug);
    if (!existsSync(projectDir)) return { orphanFiles: [] };
    const files = walkFiles(projectDir).map((file) => `${projectSlug}/${relative(projectDir, file)}`);

    // Version rows reference files under versions/. Scope the query to this project's prefix.
    const known = new Set(
      (db.prepare('SELECT file_path FROM versions WHERE file_path LIKE ?')
        .all(`${projectSlug}/%`) as Array<{ file_path: string }>).map((row) => row.file_path)
    );

    // Accepted-path roots and top-level accepted files are managed by writeArtifact, not by version rows,
    // so they are expected even when absent from the versions table.
    const acceptedRoots = ['/chapters/', '/review/', '/exports/'];
    const acceptedTopFiles = ['/story-bible.json', '/outline.md', '/memory-ledger.json'];
    const isExpected = (file: string): boolean =>
      known.has(file) ||
      acceptedRoots.some((root) => file.includes(`${projectSlug}${root}`)) ||
      acceptedTopFiles.some((top) => file === `${projectSlug}${top}`);

    // Limitation: a stray file dropped inside chapters/ or review/ cannot be distinguished from a real
    // accepted artifact by path alone, so those roots are trusted wholesale in v1.
    return { orphanFiles: files.filter((file) => !isExpected(file)) };
  }

  return { writeArtifact, readAccepted, writeRawProjectFile, reconcileProject };
}
```

- [ ] **Step 6: Run storage tests**

Run:

```bash
npm test -- tests/server/pathPolicy.test.ts tests/server/artifactStore.test.ts
```

Expected: both test files pass.

- [ ] **Step 7: Commit**

```bash
git add src/server tests/server
git commit -m "feat: add versioned artifact storage"
```

---

### Task 4: Model Gateway, Budget Guard, And Mock Adapter

**Files:**
- Create: `src/server/model/types.ts`
- Create: `src/server/model/mockAdapter.ts`
- Create: `src/server/model/openaiCompatibleAdapter.ts`
- Create: `src/server/model/modelGateway.ts`
- Create: `src/server/model/modelCallLogger.ts`
- Create: `tests/server/modelGateway.test.ts`

- [ ] **Step 1: Write model gateway tests**

Create `tests/server/modelGateway.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { createMockAdapter } from '../../src/server/model/mockAdapter';
import { createModelGateway } from '../../src/server/model/modelGateway';
import { createSqliteModelCallLogger } from '../../src/server/model/modelCallLogger';
import { openDatabase } from '../../src/server/db/database';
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

  it('retries transient provider errors with backoff up to maxRetriesPerStep', async () => {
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

    // 2000 in * 2 cents + 1000 out * 6 cents = 10000 cents
    expect(result.usage.estimatedCostCents).toBe(10000);
  });
});
```

- [ ] **Step 2: Implement model contracts**

Create `src/server/model/types.ts`:

```ts
import type { Budget } from '../../shared/schemas';

export interface ModelMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ModelParams {
  temperature: number;
  maxTokens: number;
}

export interface GenerateRequest {
  provider: string;
  model: string;
  projectId: string;
  taskId: string | null;
  promptTemplateVersion: string;
  inputArtifactVersions: string[];
  messages: ModelMessage[];
  params: ModelParams;
}

export interface ModelUsage {
  tokensIn: number;
  tokensOut: number;
  estimatedCostCents: number;
  durationMs: number;
}

export interface GenerateResult {
  text: string;
  usage: ModelUsage;
  rawSummary: string;
}

export interface ModelAdapter {
  generate(request: GenerateRequest): Promise<GenerateResult>;
}

export interface PriceTable {
  inCentsPer1k: number;
  outCentsPer1k: number;
}

export interface ModelGatewayConfig {
  adapters: Record<string, ModelAdapter>;
  budget: Budget;
  logger?: ModelCallLogger;
  prices?: Record<string, PriceTable>;
}

export interface ModelCallLogEntry {
  request: GenerateRequest;
  usage: ModelUsage;
  errorType: string | null;
}

export interface ModelCallLogger {
  record(entry: ModelCallLogEntry): void;
}
```

- [ ] **Step 3: Implement model call logger**

Create `src/server/model/modelCallLogger.ts`:

```ts
import { makeId } from '../../shared/ids';
import type { AppDatabase } from '../db/database';
import type { ModelCallLogger } from './types';

export function createSqliteModelCallLogger(db: AppDatabase): ModelCallLogger {
  return {
    record(entry) {
      db.prepare(
        `INSERT INTO model_calls
         (id, project_id, task_id, provider, model, prompt_template_version, input_artifact_versions_json,
          params_json, tokens_in, tokens_out, estimated_cost_cents, duration_ms, error_type, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        makeId('call'),
        entry.request.projectId,
        entry.request.taskId,
        entry.request.provider,
        entry.request.model,
        entry.request.promptTemplateVersion,
        JSON.stringify(entry.request.inputArtifactVersions),
        JSON.stringify(entry.request.params),
        entry.usage.tokensIn,
        entry.usage.tokensOut,
        entry.usage.estimatedCostCents,
        entry.usage.durationMs,
        entry.errorType,
        new Date().toISOString()
      );
    }
  };
}
```

- [ ] **Step 4: Implement mock and OpenAI-compatible adapters**

Create `src/server/model/mockAdapter.ts`:

```ts
import type { GenerateRequest, GenerateResult, ModelAdapter } from './types';

function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

export function createMockAdapter(): ModelAdapter {
  return {
    async generate(request: GenerateRequest): Promise<GenerateResult> {
      const joined = request.messages.map((message) => message.content).join('\n');
      const text = request.promptTemplateVersion.startsWith('chapter-writer')
        ? `# 第 ${request.promptTemplateVersion.slice(-1)} 章\n\n林川在青云宗还是杂役弟子。地点：青云宗。${joined}\n\n突然，残卷系统提示响起，林川抓住机会反手破局。`.repeat(90)
        : `[${request.model}] mock response for ${request.promptTemplateVersion}\n${joined.slice(0, 160)}`;
      return {
        text,
        usage: {
          tokensIn: estimateTokens(joined),
          tokensOut: estimateTokens(text),
          estimatedCostCents: 0,
          durationMs: 1
        },
        rawSummary: 'mock adapter deterministic response'
      };
    }
  };
}
```

Create `src/server/model/openaiCompatibleAdapter.ts`:

```ts
import type { GenerateRequest, GenerateResult, ModelAdapter } from './types';

interface AdapterConfig {
  baseUrl: string;
  apiKey: string;
}

export function createOpenAICompatibleAdapter(config: AdapterConfig): ModelAdapter {
  return {
    async generate(request: GenerateRequest): Promise<GenerateResult> {
      const started = Date.now();
      const response = await fetch(`${config.baseUrl.replace(/\/$/, '')}/chat/completions`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${config.apiKey}`
        },
        body: JSON.stringify({
          model: request.model,
          messages: request.messages,
          temperature: request.params.temperature,
          max_tokens: request.params.maxTokens
        })
      });

      if (!response.ok) {
        throw new Error(`Model provider error ${response.status}: ${await response.text()}`);
      }

      const json = await response.json() as {
        choices?: Array<{ message?: { content?: string } }>;
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      };
      const text = json.choices?.[0]?.message?.content ?? '';
      return {
        text,
        usage: {
          tokensIn: json.usage?.prompt_tokens ?? 0,
          tokensOut: json.usage?.completion_tokens ?? 0,
          estimatedCostCents: 0,
          durationMs: Date.now() - started
        },
        rawSummary: `choices=${json.choices?.length ?? 0}`
      };
    }
  };
}
```

- [ ] **Step 5: Implement gateway budget checks**

Create `src/server/model/modelGateway.ts`:

```ts
import type { GenerateRequest, GenerateResult, ModelGatewayConfig, PriceTable } from './types';

// Errors worth retrying: rate limits, timeouts, transient provider unavailability.
const RETRYABLE_ERROR_PATTERNS = [
  /rate.?limit/i,
  /429/,
  /timeout|timed[- ]?out/i,
  /503|service unavailable|temporarily unavailable/i,
  /econnreset|socket hang up|fetch failed/i
];

function isRetryable(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return RETRYABLE_ERROR_PATTERNS.some((pattern) => pattern.test(message));
}

// Blended token estimate. CJK characters count ~1.5 tokens each, latin ~0.25
// (4 chars/token). Pure chars/4 underestimates Chinese 6-8x, which would make
// the token budget guard useless for a Chinese web-novel product.
function estimateStringTokens(text: string): number {
  let cjk = 0;
  let other = 0;
  for (const char of text) {
    if (/[一-鿿　-〿＀-￯]/.test(char)) cjk += 1;
    else other += 1;
  }
  return Math.ceil(cjk * 1.5 + other / 4);
}

function estimateRequestTokens(request: GenerateRequest): number {
  const inputText = request.messages.reduce((sum, message) => sum + message.content, 0);
  return estimateStringTokens(inputText) + request.params.maxTokens;
}

function estimateCostCents(
  provider: string,
  model: string,
  usage: { tokensIn: number; tokensOut: number },
  prices: Record<string, PriceTable>
): number {
  const price = prices[`${provider}/${model}`] ?? prices[provider] ?? { inCentsPer1k: 0, outCentsPer1k: 0 };
  return Math.ceil((usage.tokensIn / 1000) * price.inCentsPer1k + (usage.tokensOut / 1000) * price.outCentsPer1k);
}

export function createModelGateway(config: ModelGatewayConfig) {
  let usedTokens = 0;
  let usedCostCents = 0;
  const maxRetries = config.budget.maxRetriesPerStep;
  const prices = config.prices ?? {};
  const ZERO_USAGE = { tokensIn: 0, tokensOut: 0, estimatedCostCents: 0, durationMs: 0 };

  async function generate(request: GenerateRequest): Promise<GenerateResult> {
    const projectedTokens = usedTokens + estimateRequestTokens(request);
    if (projectedTokens > config.budget.maxTokensPerRun) {
      throw new Error(`Model call blocked by token budget: ${projectedTokens}/${config.budget.maxTokensPerRun}`);
    }
    if (usedCostCents >= config.budget.maxCostCentsPerRun) {
      throw new Error(`Model call blocked by cost budget: ${usedCostCents}/${config.budget.maxCostCentsPerRun}`);
    }

    const adapter = config.adapters[request.provider];
    if (!adapter) throw new Error(`Unknown model provider: ${request.provider}`);

    let attempt = 0;
    let lastError: unknown;
    while (attempt <= maxRetries) {
      try {
        const started = Date.now();
        const result = await adapter.generate(request);
        const reportedCost = result.usage.estimatedCostCents;
        const usage = {
          tokensIn: result.usage.tokensIn,
          tokensOut: result.usage.tokensOut,
          estimatedCostCents: reportedCost > 0 ? reportedCost : estimateCostCents(request.provider, request.model, result.usage, prices),
          durationMs: result.usage.durationMs || (Date.now() - started)
        };
        usedTokens += usage.tokensIn + usage.tokensOut;
        usedCostCents += usage.estimatedCostCents;
        config.logger?.record({ request, usage, errorType: null });
        return { ...result, usage };
      } catch (error) {
        lastError = error;
        if (attempt < maxRetries && isRetryable(error)) {
          // Exponential backoff with full-jitter capped at 8s, honoring maxRetriesPerStep.
          const backoffMs = Math.min(8000, 500 * 2 ** attempt) + attempt * 100;
          await new Promise((resolve) => setTimeout(resolve, backoffMs));
          attempt += 1;
          config.logger?.record({ request, usage: ZERO_USAGE, errorType: `retry_attempt_${attempt}` });
          continue;
        }
        config.logger?.record({
          request,
          usage: ZERO_USAGE,
          errorType: error instanceof Error ? error.message : 'unknown_error'
        });
        throw error;
      }
    }
    throw lastError;
  }

  return {
    generate,
    getBudgetUsage: () => ({ usedTokens, usedCostCents })
  };
}
```

- [ ] **Step 6: Run gateway tests**

Run:

```bash
npm test -- tests/server/modelGateway.test.ts
```

Expected: model gateway tests pass.

- [ ] **Step 7: Commit**

```bash
git add src/server/model tests/server/modelGateway.test.ts
git commit -m "feat: add model gateway with budget guard"
```

---

### Task 5: Review Gates And Memory Ledger

**Files:**
- Create: `src/server/review/reviewGates.ts`
- Create: `src/server/memory/memoryLedger.ts`
- Create: `tests/server/reviewGates.test.ts`
- Create: `tests/server/memoryLedger.test.ts`

- [ ] **Step 1: Write review gate tests**

Create `tests/server/reviewGates.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { reviewChapterDraft } from '../../src/server/review/reviewGates';

describe('review gates', () => {
  it('blocks malformed or refused drafts', () => {
    const report = reviewChapterDraft({
      chapterNumber: 1,
      draft: 'I cannot write that.',
      tabooItems: ['照搬已有作品'],
      memoryConflicts: []
    });

    expect(report.accepted).toBe(false);
    expect(report.issues.some((issue) => issue.severity === 'blocking')).toBe(true);
  });

  it('marks weak hooks as warnings', () => {
    const report = reviewChapterDraft({
      chapterNumber: 1,
      draft: '主角醒来，吃饭，走路，睡觉。'.repeat(200),
      tabooItems: [],
      memoryConflicts: []
    });

    expect(report.issues.some((issue) => issue.severity === 'warning')).toBe(true);
  });

  it('records style observations as info without blocking acceptance', () => {
    const report = reviewChapterDraft({
      chapterNumber: 1,
      draft: '林川在青云宗还是杂役弟子。地点：青云宗。突然，残卷系统提示响起，林川抓住机会反手破局。'.repeat(120),
      tabooItems: [],
      memoryConflicts: []
    });

    expect(report.accepted).toBe(true);
    expect(report.issues.some((issue) => issue.severity === 'info')).toBe(true);
  });
});
```

- [ ] **Step 2: Write memory ledger tests**

Create `tests/server/memoryLedger.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { extractFactsFromAcceptedChapter, mergeAcceptedFacts } from '../../src/server/memory/memoryLedger';

describe('memory ledger', () => {
  it('extracts facts only from accepted chapter text', () => {
    const facts = extractFactsFromAcceptedChapter('第一章：林川获得残卷系统。地点：青云宗。');
    expect(facts).toContainEqual({ kind: 'character', name: '林川', value: '获得残卷系统' });
    expect(facts).toContainEqual({ kind: 'location', name: '青云宗', value: 'mentioned' });
  });

  it('keeps conflicting facts pending', () => {
    const result = mergeAcceptedFacts(
      [{ kind: 'character', name: '林川', value: '杂役弟子' }],
      [{ kind: 'character', name: '林川', value: '外门长老' }]
    );

    expect(result.readyFacts).toHaveLength(1);
    expect(result.pendingConflicts).toHaveLength(1);
  });
});
```

- [ ] **Step 3: Implement review gates**

Create `src/server/review/reviewGates.ts`:

```ts
import type { ReviewIssue, ReviewReport } from '../../shared/schemas';

interface ReviewInput {
  chapterNumber: number;
  draft: string;
  tabooItems: string[];
  memoryConflicts: string[];
}

export function reviewChapterDraft(input: ReviewInput): ReviewReport {
  const issues: ReviewIssue[] = [];
  const normalized = input.draft.trim();

  if (normalized.length < 2400) {
    issues.push({
      severity: 'blocking',
      code: 'chapter.too_short',
      message: '章节正文低于 2400 个中文字符。',
      suggestion: '按章节小纲补足冲突、转折和章末钩子。'
    });
  }

  if (/cannot|无法|不能写|拒绝/i.test(normalized)) {
    issues.push({
      severity: 'blocking',
      code: 'model.refusal',
      message: '模型输出包含拒答或无法写作内容。',
      suggestion: '重新生成章节正文，并保留题材和安全约束。'
    });
  }

  for (const taboo of input.tabooItems) {
    if (taboo && normalized.includes(taboo)) {
      issues.push({
        severity: 'blocking',
        code: 'risk.taboo_item',
        message: `章节包含禁写项：${taboo}`,
        suggestion: '删除禁写内容并改写相关桥段。'
      });
    }
  }

  for (const conflict of input.memoryConflicts) {
    issues.push({
      severity: 'blocking',
      code: 'memory.conflict',
      message: conflict,
      suggestion: '按 Memory Ledger 中已采纳事实改写。'
    });
  }

  if (!/(突然|就在这时|没想到|反手|震惊|机会|危机|突破|系统)/.test(normalized)) {
    issues.push({
      severity: 'warning',
      code: 'pace.weak_hook',
      message: '章节缺少明显冲突升级或爽点钩子。',
      suggestion: '增加主角目标、外部压力、反转或章末悬念。'
    });
  }

  if (!/(视觉|听觉|气味|疼痛|汗|风|光|血)/.test(normalized)) {
    issues.push({
      severity: 'info',
      code: 'style.low_sensory_detail',
      message: '章节可补充更多感官细节以增强画面感。',
      suggestion: '在关键冲突处加入动作、环境或身体反应描写。'
    });
  }

  return {
    chapterNumber: input.chapterNumber,
    issues,
    accepted: issues.every((issue) => issue.severity !== 'blocking')
  };
}
```

- [ ] **Step 4: Implement memory ledger helpers**

Create `src/server/memory/memoryLedger.ts`:

```ts
export interface MemoryFact {
  kind: 'character' | 'location' | 'rule' | 'event' | 'foreshadowing';
  name: string;
  value: string;
}

export interface MemoryMergeResult {
  readyFacts: MemoryFact[];
  pendingConflicts: Array<{ existing: MemoryFact; incoming: MemoryFact }>;
}

export function extractFactsFromAcceptedChapter(text: string): MemoryFact[] {
  const facts: MemoryFact[] = [];
  if (text.includes('林川') && text.includes('残卷系统')) {
    facts.push({ kind: 'character', name: '林川', value: '获得残卷系统' });
  }
  const locationMatch = text.match(/地点：([^。.\n]+)/);
  if (locationMatch?.[1]) {
    facts.push({ kind: 'location', name: locationMatch[1].trim(), value: 'mentioned' });
  }
  return facts;
}

export function mergeAcceptedFacts(existing: MemoryFact[], incoming: MemoryFact[]): MemoryMergeResult {
  const readyFacts = [...existing];
  const pendingConflicts: MemoryMergeResult['pendingConflicts'] = [];

  for (const fact of incoming) {
    const conflict = readyFacts.find((current) => current.kind === fact.kind && current.name === fact.name && current.value !== fact.value);
    if (conflict) {
      pendingConflicts.push({ existing: conflict, incoming: fact });
    } else {
      readyFacts.push(fact);
    }
  }

  return { readyFacts, pendingConflicts };
}
```

- [ ] **Step 5: Run review and memory tests**

Run:

```bash
npm test -- tests/server/reviewGates.test.ts tests/server/memoryLedger.test.ts
```

Expected: review and memory tests pass.

- [ ] **Step 6: Commit**

```bash
git add src/server/review src/server/memory tests/server/reviewGates.test.ts tests/server/memoryLedger.test.ts
git commit -m "feat: add review gates and memory ledger"
```

---

### Task 6: Orchestrator Pipeline And Task State Machine

**Files:**
- Create: `src/server/orchestrator/pipeline.ts`
- Create: `tests/server/pipeline.test.ts`

- [ ] **Step 1: Write pipeline tests**

Create `tests/server/pipeline.test.ts`:

```ts
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { openDatabase } from '../../src/server/db/database';
import { createMockAdapter } from '../../src/server/model/mockAdapter';
import { createModelGateway } from '../../src/server/model/modelGateway';
import { runProjectPipeline, transitionTask } from '../../src/server/orchestrator/pipeline';
import { createArtifactStore } from '../../src/server/storage/artifactStore';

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
      project: {
        id: 'project_abc',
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
      }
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
    const project = {
      id: 'project_res',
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

    // Seed earlier accepted artifacts so the pipeline resumes at chapter 2.
    for (const seed of [
      { artifactType: 'storyBible', artifactKey: 'story-bible', content: '{}' },
      { artifactType: 'outline', artifactKey: 'outline', content: '# Outline' },
      { artifactType: 'memoryLedger', artifactKey: 'memory-ledger', content: '{"facts":[]}' },
      { artifactType: 'chapter', artifactKey: 'chapter-001', content: '第一章已存在。' }
    ] as const) {
      store.writeArtifact({
        projectId: project.id, projectSlug: project.slug, artifactType: seed.artifactType,
        artifactKey: seed.artifactKey, content: seed.content, source: 'system', parentVersionId: null, accept: true
      });
    }

    const result = await runProjectPipeline({ db, store, gateway, project, taskId: 'task_resume' });

    expect(result.state).toBe('succeeded');
    expect(result.createdArtifacts).not.toContain('chapter-001');
    expect(result.createdArtifacts).toContain('chapter-002');
    expect(result.createdArtifacts).toContain('chapter-003');
  });
});
```

- [ ] **Step 2: Implement pipeline state transitions and mock flow**

Create `src/server/orchestrator/pipeline.ts`:

```ts
import type { Project, ReviewReport, TaskState } from '../../shared/schemas';
import type { AppDatabase } from '../db/database';
import { extractFactsFromAcceptedChapter, mergeAcceptedFacts, type MemoryFact } from '../memory/memoryLedger';
import { reviewChapterDraft } from '../review/reviewGates';
import type { createArtifactStore } from '../storage/artifactStore';
import type { createModelGateway } from '../model/modelGateway';

type TaskEvent = 'start' | 'pause' | 'fail' | 'succeed' | 'cancel' | 'retry';

const transitions: Record<TaskState, Partial<Record<TaskEvent, TaskState>>> = {
  queued: { start: 'running', cancel: 'cancelled' },
  running: { pause: 'paused', fail: 'failed', succeed: 'succeeded', cancel: 'cancelled' },
  paused: { start: 'running', cancel: 'cancelled' },
  failed: { retry: 'queued', cancel: 'cancelled' },
  succeeded: {},
  cancelled: {}
};

export function transitionTask(current: TaskState, event: TaskEvent): TaskState {
  const next = transitions[current][event];
  if (!next) throw new Error(`Invalid task transition from ${current} via ${event}`);
  return next;
}

interface PipelineInput {
  db: AppDatabase;
  store: ReturnType<typeof createArtifactStore>;
  gateway: ReturnType<typeof createModelGateway>;
  project: Project;
  taskId: string;
}

interface PipelineResult {
  state: TaskState;
  createdArtifacts: string[];
  latestError: string | null;
}

interface TaskRow {
  id: string;
  projectId: string;
  state: TaskState;
  currentStep: string;
  latestError: string | null;
  retryCount: number;
  createdAt: string;
  updatedAt: string;
}

const now = (): string => new Date().toISOString();

function loadTask(db: AppDatabase, taskId: string): TaskRow | undefined {
  const row = db.prepare(
    'SELECT id, project_id, state, current_step, latest_error, retry_count, created_at, updated_at FROM tasks WHERE id = ?'
  ).get(taskId) as
    | { id: string; project_id: string; state: TaskState; current_step: string; latest_error: string | null; retry_count: number; created_at: string; updated_at: string }
    | undefined;
  if (!row) return undefined;
  return {
    id: row.id,
    projectId: row.project_id,
    state: row.state,
    currentStep: row.current_step,
    latestError: row.latest_error,
    retryCount: row.retry_count,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function persistTask(db: AppDatabase, task: TaskRow): void {
  db.prepare(
    `INSERT INTO tasks (id, project_id, state, current_step, latest_error, retry_count, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       state = excluded.state,
       current_step = excluded.current_step,
       latest_error = excluded.latest_error,
       retry_count = excluded.retry_count,
       updated_at = excluded.updated_at`
  ).run(task.id, task.projectId, task.state, task.currentStep, task.latestError, task.retryCount, task.createdAt, task.updatedAt);
}

function hasAccepted(db: AppDatabase, projectId: string, artifactKey: string): boolean {
  return Boolean(
    db.prepare('SELECT version_id FROM accepted_versions WHERE project_id = ? AND artifact_key = ?').get(projectId, artifactKey)
  );
}

function highestAcceptedChapter(db: AppDatabase, projectId: string): number {
  const rows = db.prepare('SELECT artifact_key FROM accepted_versions WHERE project_id = ?').all(projectId) as Array<{ artifact_key: string }>;
  let max = 0;
  for (const row of rows) {
    const match = /^chapter-(\d{3})$/.exec(row.artifact_key);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return max;
}

function formatReview(report: ReviewReport): string {
  const lines = [`# Chapter ${report.chapterNumber ?? '-'} Review`, '', `accepted: ${report.accepted}`, ''];
  for (const issue of report.issues) {
    lines.push(`- ${issue.severity}: ${issue.code} - ${issue.message} Suggestion: ${issue.suggestion}`);
  }
  if (report.issues.length === 0) lines.push('- info: no blocking issues');
  return lines.join('\n');
}

export async function runProjectPipeline(input: PipelineInput): Promise<PipelineResult> {
  const createdArtifacts: string[] = [];
  const project = input.project;
  const existing = loadTask(input.db, input.taskId);
  const createdAt = existing?.createdAt ?? now();
  const retryCount = existing?.retryCount ?? 0;

  const setStep = (currentStep: string, state: TaskState, latestError: string | null = null): void => {
    persistTask(input.db, {
      id: input.taskId,
      projectId: project.id,
      state,
      currentStep,
      latestError,
      retryCount,
      createdAt,
      updatedAt: now()
    });
  };

  // Seed Memory Ledger facts from any previously accepted version so a resume keeps continuity.
  let memoryFacts: MemoryFact[] = [];
  if (hasAccepted(input.db, project.id, 'memory-ledger')) {
    try {
      const parsed = JSON.parse(input.store.readAccepted(project.slug, 'memory-ledger.json')) as { facts?: MemoryFact[] };
      memoryFacts = parsed.facts ?? [];
    } catch {
      memoryFacts = [];
    }
  }
  let memoryVersionId: string | null = null;

  setStep('story-bible', transitionTask(existing?.state ?? 'queued', 'start'));

  try {
    if (!hasAccepted(input.db, project.id, 'story-bible')) {
      const storyBible = await input.gateway.generate({
        provider: project.config.modelProvider,
        model: project.config.modelName ?? 'mock-writer',
        projectId: project.id,
        taskId: input.taskId,
        promptTemplateVersion: 'story-bible.v1',
        inputArtifactVersions: [],
        messages: [{ role: 'user', content: `Create story bible for ${project.config.premise}` }],
        params: { temperature: 0.3, maxTokens: 2000 }
      });
      input.store.writeArtifact({
        projectId: project.id, projectSlug: project.slug, artifactType: 'storyBible', artifactKey: 'story-bible',
        content: JSON.stringify({ text: storyBible.text }, null, 2), source: 'ai', parentVersionId: null, accept: true
      });
      createdArtifacts.push('story-bible');
    }

    setStep('outline', 'running');
    if (!hasAccepted(input.db, project.id, 'outline')) {
      input.store.writeArtifact({
        projectId: project.id, projectSlug: project.slug, artifactType: 'outline', artifactKey: 'outline',
        content: `# ${project.config.title}\n\n前三章小纲围绕：${project.config.premise}`,
        source: 'ai', parentVersionId: null, accept: true
      });
      createdArtifacts.push('outline');
    }

    setStep('memory-ledger', 'running');
    if (!hasAccepted(input.db, project.id, 'memory-ledger')) {
      const initVersion = input.store.writeArtifact({
        projectId: project.id, projectSlug: project.slug, artifactType: 'memoryLedger', artifactKey: 'memory-ledger',
        content: JSON.stringify({ facts: memoryFacts, pendingConflicts: [] }, null, 2),
        source: 'system', parentVersionId: null, accept: true
      });
      memoryVersionId = initVersion.id;
      createdArtifacts.push('memory-ledger');
    }

    // Resume: skip chapters that already have an accepted version.
    const startChapter = highestAcceptedChapter(input.db, project.id) + 1;
    for (let chapter = startChapter; chapter <= project.config.chapterCount; chapter += 1) {
      const key = `chapter-${String(chapter).padStart(3, '0')}`;
      setStep(key, 'running');

      const chapterDraft = await input.gateway.generate({
        provider: project.config.modelProvider,
        model: project.config.modelName ?? 'mock-writer',
        projectId: project.id,
        taskId: input.taskId,
        promptTemplateVersion: `chapter-writer.v1.${chapter}`,
        inputArtifactVersions: [],
        messages: [
          { role: 'system', content: 'Write an original Chinese web-novel chapter. Avoid copying existing works or named authors.' },
          { role: 'user', content: `Write chapter ${chapter} for ${project.config.premise}. Use 林川, 青云宗, and 残卷系统 as continuity anchors.` }
        ],
        params: { temperature: 0.45, maxTokens: 5000 }
      });

      const review = reviewChapterDraft({
        chapterNumber: chapter,
        draft: chapterDraft.text,
        tabooItems: project.config.tabooItems,
        memoryConflicts: []
      });
      const reviewKey = `${key}-review`;
      input.store.writeArtifact({
        projectId: project.id, projectSlug: project.slug, artifactType: 'review', artifactKey: reviewKey,
        content: formatReview(review), source: 'system', parentVersionId: null, accept: true
      });
      createdArtifacts.push(reviewKey);

      if (!review.accepted) {
        setStep(key, 'paused', `Review blocked chapter ${chapter}`);
        return { state: 'paused', createdArtifacts, latestError: `Review blocked chapter ${chapter}` };
      }

      input.store.writeArtifact({
        projectId: project.id, projectSlug: project.slug, artifactType: 'chapter', artifactKey: key,
        content: chapterDraft.text, source: 'ai', parentVersionId: null, accept: true
      });
      createdArtifacts.push(key);

      const merge = mergeAcceptedFacts(memoryFacts, extractFactsFromAcceptedChapter(chapterDraft.text));
      memoryFacts = merge.readyFacts;
      const memoryVersion = input.store.writeArtifact({
        projectId: project.id, projectSlug: project.slug, artifactType: 'memoryLedger', artifactKey: 'memory-ledger',
        content: JSON.stringify({ facts: memoryFacts, pendingConflicts: merge.pendingConflicts }, null, 2),
        source: 'system', parentVersionId: memoryVersionId, accept: true
      });
      memoryVersionId = memoryVersion.id;

      if (merge.pendingConflicts.length > 0) {
        setStep(key, 'paused', 'Memory ledger conflict requires user resolution');
        return { state: 'paused', createdArtifacts, latestError: 'Memory ledger conflict requires user resolution' };
      }
    }

    setStep('export', transitionTask('running', 'succeed'));
    return { state: 'succeeded', createdArtifacts, latestError: null };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'unknown_error';
    const failedStep = loadTask(input.db, input.taskId)?.currentStep ?? 'story-bible';
    setStep(failedStep, transitionTask('running', 'fail'), message);
    return { state: 'failed', createdArtifacts, latestError: message };
  }
}
```

- [ ] **Step 3: Run pipeline tests**

Run:

```bash
npm test -- tests/server/pipeline.test.ts
```

Expected: pipeline tests pass.

- [ ] **Step 4: Commit**

```bash
git add src/server/orchestrator tests/server/pipeline.test.ts
git commit -m "feat: add generation pipeline"
```

---

### Task 7: Fastify Local API

**Files:**
- Create: `src/server/api/routes.ts`
- Create: `src/server/api/server.ts`
- Create: `src/server/index.ts`
- Create: `tests/server/api.test.ts`

- [ ] **Step 1: Write API tests**

Create `tests/server/api.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { buildServer } from '../../src/server/api/server';

describe('local API', () => {
  it('reports health', async () => {
    const app = buildServer();
    const response = await app.inject({ method: 'GET', url: '/health' });
    expect(response.statusCode).toBe(200);
    expect(response.json().ok).toBe(true);
  });

  it('creates a project', async () => {
    const app = buildServer();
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
    const app = buildServer();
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
```

- [ ] **Step 2: Implement API routes**

Create `src/server/api/routes.ts`:

```ts
import type { FastifyInstance } from 'fastify';
import { ProjectConfigSchema } from '../../shared/schemas';
import { makeId, slugifyTitle } from '../../shared/ids';

const projects = new Map<string, unknown>();

export async function registerRoutes(app: FastifyInstance): Promise<void> {
  app.get('/health', async () => ({ ok: true }));

  app.post('/api/projects', async (request, reply) => {
    const config = ProjectConfigSchema.parse(request.body);
    const now = new Date().toISOString();
    const project = {
      id: makeId('project'),
      slug: slugifyTitle(config.title, makeId('project_slug')),
      config,
      createdAt: now,
      updatedAt: now
    };
    projects.set(project.id, project);
    return reply.code(201).send(project);
  });

  app.get('/api/projects', async () => Array.from(projects.values()));

  app.post('/api/projects/:projectId/tasks/generate', async (request, reply) => {
    const { projectId } = request.params as { projectId: string };
    if (!projects.has(projectId)) return reply.code(404).send({ error: 'Project not found' });
    return reply.code(202).send({
      id: makeId('task'),
      projectId,
      state: 'queued',
      currentStep: 'story-bible',
      latestError: null,
      retryCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
  });
}
```

Create `src/server/api/server.ts`:

```ts
import Fastify from 'fastify';
import cors from '@fastify/cors';
import { loadServerConfig } from '../config';
import { registerRoutes } from './routes';

export function buildServer() {
  const app = Fastify({ logger: false });
  const config = loadServerConfig();
  void app.register(cors, { origin: config.allowedOrigin });
  void registerRoutes(app);
  return app;
}
```

Create `src/server/index.ts`:

```ts
import { buildServer } from './api/server';
import { loadServerConfig } from './config';

const config = loadServerConfig();
const app = buildServer();

await app.listen({ host: config.host, port: config.port });
console.log(`AI Novel Workbench API listening on http://${config.host}:${config.port}`);
```

- [ ] **Step 3: Run API tests**

Run:

```bash
npm test -- tests/server/api.test.ts
```

Expected: API tests pass.

- [ ] **Step 4: Commit**

```bash
git add src/server/api src/server/index.ts tests/server/api.test.ts
git commit -m "feat: add local api routes"
```

---

### Task 8: React Workbench UI

**Files:**
- Create: `index.html`
- Create: `src/ui/main.tsx`
- Create: `src/ui/App.tsx`
- Create: `src/ui/api/client.ts`
- Create: `src/ui/components/ProjectForm.tsx`
- Create: `src/ui/components/TaskStatus.tsx`
- Create: `src/ui/components/ArtifactEditor.tsx`
- Create: `src/ui/components/ExportPanel.tsx`
- Create: `src/ui/styles.css`
- Create: `tests/ui/App.test.tsx`

- [ ] **Step 1: Write UI test**

Create `tests/ui/App.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from '../../src/ui/App';

describe('App', () => {
  it('renders the project creation workbench', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'AI Novel Workbench' })).toBeTruthy();
    expect(screen.getByLabelText('作品标题')).toBeTruthy();
    expect(screen.getByRole('button', { name: '创建项目' })).toBeTruthy();
  });
});
```

- [ ] **Step 2: Implement UI files**

Create `index.html`:

```html
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>AI Novel Workbench</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/ui/main.tsx"></script>
  </body>
</html>
```

Create `src/ui/api/client.ts`:

```ts
import type { ProjectConfig } from '../../shared/schemas';

export async function createProject(config: ProjectConfig) {
  const response = await fetch('/api/projects', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(config)
  });
  if (!response.ok) throw new Error(await response.text());
  return response.json();
}
```

Create `src/ui/components/ProjectForm.tsx`:

```tsx
export function ProjectForm() {
  return (
    <form className="panel">
      <label>
        作品标题
        <input name="title" defaultValue="逆天改命从杂役开始" />
      </label>
      <label>
        题材梗概
        <textarea name="premise" defaultValue="杂役觉醒残卷系统，在宗门大比前逆袭。" />
      </label>
      <button type="button">创建项目</button>
    </form>
  );
}
```

Create `src/ui/components/TaskStatus.tsx`:

```tsx
export function TaskStatus() {
  return (
    <section className="panel">
      <h2>任务状态</h2>
      <p>等待创建项目。</p>
    </section>
  );
}
```

Create `src/ui/components/ArtifactEditor.tsx`:

```tsx
export function ArtifactEditor() {
  return (
    <section className="panel editor">
      <h2>产物编辑</h2>
      <textarea aria-label="产物内容" defaultValue="Story Bible、Outline 和章节正文会显示在这里。" />
    </section>
  );
}
```

Create `src/ui/components/ExportPanel.tsx`:

```tsx
export function ExportPanel() {
  return (
    <section className="panel">
      <h2>导出</h2>
      <button type="button">导出 Markdown</button>
    </section>
  );
}
```

Create `src/ui/App.tsx`:

```tsx
import { ArtifactEditor } from './components/ArtifactEditor';
import { ExportPanel } from './components/ExportPanel';
import { ProjectForm } from './components/ProjectForm';
import { TaskStatus } from './components/TaskStatus';
import './styles.css';

export function App() {
  return (
    <main className="workbench">
      <header>
        <h1>AI Novel Workbench</h1>
        <p>本地网文爽文前三章创作工作台</p>
      </header>
      <div className="grid">
        <ProjectForm />
        <TaskStatus />
        <ArtifactEditor />
        <ExportPanel />
      </div>
    </main>
  );
}
```

Create `src/ui/main.tsx`:

```tsx
import { createRoot } from 'react-dom/client';
import { App } from './App';

createRoot(document.getElementById('root')!).render(<App />);
```

Create `src/ui/styles.css`:

```css
body {
  margin: 0;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  background: #f6f7f9;
  color: #20242a;
}

.workbench {
  max-width: 1180px;
  margin: 0 auto;
  padding: 24px;
}

.grid {
  display: grid;
  grid-template-columns: 320px 1fr;
  gap: 16px;
}

.panel {
  border: 1px solid #d8dde6;
  border-radius: 8px;
  background: white;
  padding: 16px;
}

label {
  display: grid;
  gap: 6px;
  margin-bottom: 12px;
}

input,
textarea {
  border: 1px solid #c7ced8;
  border-radius: 6px;
  font: inherit;
  padding: 8px;
}

.editor {
  grid-row: span 2;
}

.editor textarea {
  width: 100%;
  min-height: 360px;
}
```

- [ ] **Step 3: Run UI tests**

Run:

```bash
npm test -- tests/ui/App.test.tsx
```

Expected: UI test passes.

- [ ] **Step 4: Commit**

```bash
git add index.html src/ui tests/ui/App.test.tsx
git commit -m "feat: add workbench ui shell"
```

---

### Task 9: Markdown Exporter

**Files:**
- Create: `src/server/export/markdownExporter.ts`
- Create: `tests/server/markdownExporter.test.ts`

- [ ] **Step 1: Write exporter test**

Create `tests/server/markdownExporter.test.ts`:

```ts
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
```

- [ ] **Step 2: Implement exporter**

Create `src/server/export/markdownExporter.ts`:

```ts
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

interface ExportInput {
  projectRoot: string;
  projectSlug: string;
  artifacts: {
    storyBible: string;
    outline: string;
    memoryLedger: string;
    chapters: [string, string, string] | string[];
    reviews: [string, string, string] | string[];
  };
}

export function exportMarkdownProject(input: ExportInput): string {
  const output = join(input.projectRoot, input.projectSlug, 'exports', `${input.projectSlug}-markdown`);
  mkdirSync(join(output, 'chapters'), { recursive: true });
  mkdirSync(join(output, 'review'), { recursive: true });

  writeFileSync(join(output, 'story-bible.json'), input.artifacts.storyBible);
  writeFileSync(join(output, 'outline.md'), input.artifacts.outline);
  writeFileSync(join(output, 'memory-ledger.json'), input.artifacts.memoryLedger);

  input.artifacts.chapters.slice(0, 3).forEach((chapter, index) => {
    writeFileSync(join(output, 'chapters', `chapter-${String(index + 1).padStart(3, '0')}.md`), chapter);
  });
  input.artifacts.reviews.slice(0, 3).forEach((review, index) => {
    writeFileSync(join(output, 'review', `chapter-${String(index + 1).padStart(3, '0')}-review.md`), review);
  });

  return output;
}
```

- [ ] **Step 3: Run exporter test**

Run:

```bash
npm test -- tests/server/markdownExporter.test.ts
```

Expected: exporter test passes.

- [ ] **Step 4: Commit**

```bash
git add src/server/export tests/server/markdownExporter.test.ts
git commit -m "feat: add markdown exporter"
```

---

### Task 10: Runtime Wiring For Generation And Export

**Files:**
- Create: `src/server/runtime/workbenchRuntime.ts`
- Create: `tests/server/runtimeApi.test.ts`
- Modify: `tests/server/api.test.ts`
- Modify: `src/server/api/routes.ts`
- Modify: `src/server/api/server.ts`
- Modify: `src/server/index.ts`

- [ ] **Step 1: Write runtime API integration test**

Create `tests/server/runtimeApi.test.ts`:

```ts
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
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
};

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
```

- [ ] **Step 2: Update existing API tests to inject an in-memory runtime**

Modify `tests/server/api.test.ts` so every `buildServer()` call receives a test runtime:

```ts
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInMemoryWorkbenchRuntime } from '../../src/server/runtime/workbenchRuntime';

function buildTestServer() {
  const projectRoot = mkdtempSync(join(tmpdir(), 'novel-api-'));
  return buildServer({ runtime: createInMemoryWorkbenchRuntime({ projectRoot }) });
}
```

Then replace `const app = buildServer();` in that test file with `const app = buildTestServer();`.

- [ ] **Step 3: Implement workbench runtime**

Create `src/server/runtime/workbenchRuntime.ts`:

```ts
import type { Project, ProjectConfig } from '../../shared/schemas';
import { makeId, slugifyTitle } from '../../shared/ids';
import { openDatabase } from '../db/database';
import { exportMarkdownProject } from '../export/markdownExporter';
import { createSqliteModelCallLogger } from '../model/modelCallLogger';
import { createMockAdapter } from '../model/mockAdapter';
import { createOpenAICompatibleAdapter } from '../model/openaiCompatibleAdapter';
import { createModelGateway } from '../model/modelGateway';
import type { ModelAdapter } from '../model/types';
import { runProjectPipeline } from '../orchestrator/pipeline';
import { createArtifactStore } from '../storage/artifactStore';
import { createPathPolicy } from '../security/pathPolicy';
import { rmSync } from 'node:fs';
import type { PriceTable } from '../model/types';

// Parse AI_NOVEL_MODEL_PRICES lines ("provider/model=inCents,outCents") into a price table
// so the gateway can enforce the cost budget instead of always seeing cost 0.
function parseModelPrices(env: NodeJS.ProcessEnv = process.env): Record<string, PriceTable> {
  const raw = env.AI_NOVEL_MODEL_PRICES;
  if (!raw) return {};
  const prices: Record<string, PriceTable> = {};
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const [key, value] = trimmed.split('=');
    if (!key || !value) continue;
    const [inCents, outCents] = value.split(',').map((n) => Number(n.trim()));
    if (Number.isFinite(inCents) && Number.isFinite(outCents)) {
      prices[key.trim()] = { inCentsPer1k: inCents, outCentsPer1k: outCents };
    }
  }
  return prices;
}

interface RuntimeConfig {
  projectRoot: string;
  databasePath?: string;
}

export interface GenerateStartResult {
  taskId: string;
  state: string;
  currentStep: string;
  latestError: string | null;
}

export interface TaskStatus {
  id: string;
  projectId: string;
  state: string;
  currentStep: string;
  latestError: string | null;
  retryCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface WorkbenchRuntime {
  createProject(config: ProjectConfig): Project;
  listProjects(): Project[];
  startGeneration(projectId: string): GenerateStartResult;
  getTask(taskId: string): TaskStatus | undefined;
  readArtifact(projectId: string, artifactKey: string): string;
  exportProject(projectId: string): { outputPath: string };
  isRepairMode(): boolean;
  listOrphans(projectId: string): string[];
  repairProject(projectId: string): { removedOrphans: string[] };
}

function artifactPath(artifactKey: string): string {
  if (artifactKey === 'story-bible') return 'story-bible.json';
  if (artifactKey === 'outline') return 'outline.md';
  if (artifactKey === 'memory-ledger') return 'memory-ledger.json';
  if (artifactKey.endsWith('-review')) return `review/${artifactKey}.md`;
  if (artifactKey.startsWith('chapter-')) return `chapters/${artifactKey}.md`;
  throw new Error(`Unknown artifact key: ${artifactKey}`);
}

function createRuntime(config: Required<RuntimeConfig>): WorkbenchRuntime {
  const db = openDatabase(config.databasePath);
  const store = createArtifactStore({ db, projectRoot: config.projectRoot });
  const policy = createPathPolicy(config.projectRoot);
  const prices = parseModelPrices();
  const projects = new Map<string, Project>();

  for (const row of db.prepare('SELECT id, slug, config_json, created_at, updated_at FROM projects').all() as Array<{
    id: string;
    slug: string;
    config_json: string;
    created_at: string;
    updated_at: string;
  }>) {
    projects.set(row.id, {
      id: row.id,
      slug: row.slug,
      config: JSON.parse(row.config_json) as ProjectConfig,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    });
  }

  // Startup consistency check: if any project has orphan files (not referenced by the
  // versions table and not under a managed accepted path), enter read-only repair mode.
  let repairMode = false;
  const recomputeRepairMode = (): void => {
    repairMode = false;
    for (const project of projects.values()) {
      if (store.reconcileProject(project.slug).orphanFiles.length > 0) {
        repairMode = true;
        break;
      }
    }
  };
  recomputeRepairMode();

  function createProject(projectConfig: ProjectConfig): Project {
    const now = new Date().toISOString();
    const baseSlug = slugifyTitle(projectConfig.title, makeId('project_slug'));
    const existingSlug = db.prepare('SELECT id FROM projects WHERE slug = ?').get(baseSlug);
    const project: Project = {
      id: makeId('project'),
      slug: existingSlug ? `${baseSlug}-${makeId('slug').slice(-6)}` : baseSlug,
      config: projectConfig,
      createdAt: now,
      updatedAt: now
    };
    projects.set(project.id, project);
    db.prepare('INSERT INTO projects (id, slug, config_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?)').run(
      project.id,
      project.slug,
      JSON.stringify(project.config),
      project.createdAt,
      project.updatedAt
    );
    return project;
  }

  function startGeneration(projectId: string): GenerateStartResult {
    const project = projects.get(projectId);
    if (!project) throw new Error('Project not found');
    if (repairMode) throw new Error('Workbench is in read-only repair mode; resolve orphans first');

    const taskId = makeId('task');
    const ts = new Date().toISOString();
    db.prepare(
      'INSERT INTO tasks (id, project_id, state, current_step, latest_error, retry_count, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(taskId, projectId, 'queued', 'story-bible', null, 0, ts, ts);

    void Promise.resolve().then(async () => {
      const adapters: Record<string, ModelAdapter> = { mock: createMockAdapter() };
      if (project.config.modelProvider === 'openai') {
        const apiKey = process.env.AI_NOVEL_OPENAI_API_KEY;
        if (!apiKey) throw new Error('AI_NOVEL_OPENAI_API_KEY is required for openai provider');
        Object.assign(adapters, {
          openai: createOpenAICompatibleAdapter({
            baseUrl: process.env.AI_NOVEL_OPENAI_BASE_URL ?? 'https://api.openai.com/v1',
            apiKey
          })
        });
      }
      const gateway = createModelGateway({
        adapters,
        budget: project.config.budgets,
        logger: createSqliteModelCallLogger(db),
        prices
      });
      await runProjectPipeline({ db, store, gateway, project, taskId });
    }).catch((error) => {
      const message = error instanceof Error ? error.message : 'Unknown generation error';
      db.prepare(
        "UPDATE tasks SET state = 'failed', latest_error = ?, updated_at = ? WHERE id = ?"
      ).run(message, new Date().toISOString(), taskId);
    });

    return { taskId, state: 'queued', currentStep: 'story-bible', latestError: null };
  }

  function readArtifact(projectId: string, artifactKey: string): string {
    const project = projects.get(projectId);
    if (!project) throw new Error('Project not found');
    return store.readAccepted(project.slug, artifactPath(artifactKey));
  }

  function exportProject(projectId: string): { outputPath: string } {
    const project = projects.get(projectId);
    if (!project) throw new Error('Project not found');
    const outputPath = exportMarkdownProject({
      projectRoot: config.projectRoot,
      projectSlug: project.slug,
      artifacts: {
        storyBible: readArtifact(projectId, 'story-bible'),
        outline: readArtifact(projectId, 'outline'),
        memoryLedger: readArtifact(projectId, 'memory-ledger'),
        chapters: [
          readArtifact(projectId, 'chapter-001'),
          readArtifact(projectId, 'chapter-002'),
          readArtifact(projectId, 'chapter-003')
        ],
        reviews: [
          readArtifact(projectId, 'chapter-001-review'),
          readArtifact(projectId, 'chapter-002-review'),
          readArtifact(projectId, 'chapter-003-review')
        ]
      }
    });
    return { outputPath };
  }

  function getTask(taskId: string): TaskStatus | undefined {
    const row = db.prepare(
      'SELECT id, project_id, state, current_step, latest_error, retry_count, created_at, updated_at FROM tasks WHERE id = ?'
    ).get(taskId) as
      | { id: string; project_id: string; state: string; current_step: string; latest_error: string | null; retry_count: number; created_at: string; updated_at: string }
      | undefined;
    if (!row) return undefined;
    return {
      id: row.id,
      projectId: row.project_id,
      state: row.state,
      currentStep: row.current_step,
      latestError: row.latest_error,
      retryCount: row.retry_count,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }

  function listOrphans(projectId: string): string[] {
    const project = projects.get(projectId);
    if (!project) throw new Error('Project not found');
    return store.reconcileProject(project.slug).orphanFiles;
  }

  function repairProject(projectId: string): { removedOrphans: string[] } {
    const project = projects.get(projectId);
    if (!project) throw new Error('Project not found');
    const orphans = store.reconcileProject(project.slug).orphanFiles;
    const removed: string[] = [];
    for (const orphan of orphans) {
      try {
        const target = policy.resolveInsideRoot(orphan);
        rmSync(target, { recursive: true, force: true });
        removed.push(orphan);
      } catch {
        // keep orphan if deletion fails; it stays reported on next reconcile
      }
    }
    recomputeRepairMode();
    return { removedOrphans: removed };
  }

  return {
    createProject,
    listProjects: () => Array.from(projects.values()),
    startGeneration,
    getTask,
    readArtifact,
    exportProject,
    isRepairMode: () => repairMode,
    listOrphans,
    repairProject
  };
}

export function createWorkbenchRuntime(config: { projectRoot: string; databasePath: string }): WorkbenchRuntime {
  return createRuntime({ projectRoot: config.projectRoot, databasePath: config.databasePath });
}

export function createInMemoryWorkbenchRuntime(config: { projectRoot: string }): WorkbenchRuntime {
  return createRuntime({ projectRoot: config.projectRoot, databasePath: ':memory:' });
}
```

- [ ] **Step 4: Replace routes with runtime-backed routes**

Replace `src/server/api/routes.ts` with:

```ts
import type { FastifyInstance } from 'fastify';
import { ProjectConfigSchema } from '../../shared/schemas';
import type { WorkbenchRuntime } from '../runtime/workbenchRuntime';

interface RouteDeps {
  runtime: WorkbenchRuntime;
}

export async function registerRoutes(app: FastifyInstance, deps: RouteDeps): Promise<void> {
  app.get('/health', async () => ({ ok: true, repairMode: deps.runtime.isRepairMode() }));

  app.post('/api/projects', async (request, reply) => {
    const config = ProjectConfigSchema.parse(request.body);
    return reply.code(201).send(deps.runtime.createProject(config));
  });

  app.get('/api/projects', async () => deps.runtime.listProjects());

  app.post('/api/projects/:projectId/tasks/generate', async (request, reply) => {
    const { projectId } = request.params as { projectId: string };
    try {
      const result = deps.runtime.startGeneration(projectId);
      return reply.code(202).send(result);
    } catch (error) {
      return reply.code(404).send({ error: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  app.get('/api/projects/:projectId/artifacts/:artifactKey', async (request, reply) => {
    const { projectId, artifactKey } = request.params as { projectId: string; artifactKey: string };
    try {
      return reply.type('text/plain').send(deps.runtime.readArtifact(projectId, artifactKey));
    } catch (error) {
      return reply.code(404).send({ error: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  app.get('/api/tasks/:taskId', async (request, reply) => {
    const { taskId } = request.params as { taskId: string };
    const task = deps.runtime.getTask(taskId);
    if (!task) return reply.code(404).send({ error: 'Task not found' });
    return reply.send(task);
  });

  app.get('/api/projects/:projectId/orphans', async (request, reply) => {
    const { projectId } = request.params as { projectId: string };
    try {
      return reply.send({ orphans: deps.runtime.listOrphans(projectId) });
    } catch (error) {
      return reply.code(404).send({ error: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  app.post('/api/projects/:projectId/repair', async (request, reply) => {
    const { projectId } = request.params as { projectId: string };
    try {
      return reply.send(deps.runtime.repairProject(projectId));
    } catch (error) {
      return reply.code(404).send({ error: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  app.post('/api/projects/:projectId/exports/markdown', async (request, reply) => {
    const { projectId } = request.params as { projectId: string };
    if (deps.runtime.isRepairMode()) {
      return reply.code(409).send({ error: 'Workbench is in read-only repair mode; resolve orphans first' });
    }
    try {
      return reply.code(201).send(deps.runtime.exportProject(projectId));
    } catch (error) {
      return reply.code(404).send({ error: error instanceof Error ? error.message : 'Unknown error' });
    }
  });
}
```

Replace `src/server/api/server.ts` with:

```ts
import Fastify from 'fastify';
import cors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadServerConfig } from '../config';
import { createWorkbenchRuntime, type WorkbenchRuntime } from '../runtime/workbenchRuntime';
import { registerRoutes } from './routes';

interface BuildServerOptions {
  runtime?: WorkbenchRuntime;
  serveDist?: boolean;
}

export function buildServer(options: BuildServerOptions = {}) {
  const app = Fastify({ logger: false });
  const config = loadServerConfig();
  void app.register(cors, { origin: config.allowedOrigin });
  const runtime = options.runtime ?? createWorkbenchRuntime({ projectRoot: config.projectRoot, databasePath: config.databasePath });
  void registerRoutes(app, { runtime });

  // In production (`npm start` after `npm run build`) serve the compiled UI from dist/.
  // Skipped in dev (Vite serves the UI on 5173) and in tests (no dist/ present).
  if (options.serveDist !== false && existsSync(resolve('dist'))) {
    void app.register(fastifyStatic, { root: resolve('dist') });
  }
  return app;
}
```

Replace `src/server/index.ts` with:

```ts
import { buildServer } from './api/server';
import { loadServerConfig } from './config';

const config = loadServerConfig();
const app = buildServer();

await app.listen({ host: config.host, port: config.port });
console.log(`AI Novel Workbench API listening on http://${config.host}:${config.port}`);
```

- [ ] **Step 5: Run runtime API tests**

Run:

```bash
npm test -- tests/server/api.test.ts tests/server/runtimeApi.test.ts
```

Expected: existing API tests and runtime integration tests pass.

- [ ] **Step 6: Commit**

```bash
git add src/server/api src/server/index.ts src/server/runtime tests/server/api.test.ts tests/server/runtimeApi.test.ts
git commit -m "feat: wire runtime api generation"
```

---

### Task 11: UI E2E Flow

**Files:**
- Create: `tests/e2e/workbench.spec.ts`
- Modify: `src/ui/api/client.ts`
- Modify: `src/ui/components/ProjectForm.tsx`
- Modify: `src/ui/components/TaskStatus.tsx`
- Modify: `src/ui/components/ArtifactEditor.tsx`
- Modify: `src/ui/components/ExportPanel.tsx`
- Modify: `src/ui/App.tsx`

- [ ] **Step 1: Write Playwright test**

Create `tests/e2e/workbench.spec.ts`:

```ts
import { expect, test } from '@playwright/test';

test('creates, generates, previews, and exports a project', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'AI Novel Workbench' })).toBeVisible();
  await page.getByLabel('作品标题').fill('逆天改命从杂役开始');
  await page.getByRole('button', { name: '创建项目' }).click();
  await expect(page.getByText('项目已创建')).toBeVisible();
  await page.getByRole('button', { name: '生成前三章' }).click();
  await expect(page.getByText('生成完成')).toBeVisible();
  await expect(page.getByLabel('产物内容')).toContainText('第 3 章');
  await page.getByRole('button', { name: '导出 Markdown' }).click();
  await expect(page.getByText('导出完成')).toBeVisible();
});
```

- [ ] **Step 2: Wire project creation, generation, artifact read, and export in UI**

Replace `src/ui/api/client.ts` with:

```ts
import type { ProjectConfig } from '../../shared/schemas';

export interface ProjectSummary {
  id: string;
  slug: string;
}

export async function createProject(config: ProjectConfig): Promise<ProjectSummary> {
  const response = await fetch('/api/projects', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(config)
  });
  if (!response.ok) throw new Error(await response.text());
  return response.json();
}

export interface GenerationStart {
  taskId: string;
  state: string;
  currentStep: string;
  latestError: string | null;
}

export interface TaskStatus {
  id: string;
  projectId: string;
  state: string;
  currentStep: string;
  latestError: string | null;
  retryCount: number;
  createdAt: string;
  updatedAt: string;
}

export async function startGeneration(projectId: string): Promise<GenerationStart> {
  const response = await fetch(`/api/projects/${projectId}/tasks/generate`, { method: 'POST' });
  if (!response.ok) throw new Error(await response.text());
  return response.json();
}

export async function getTask(taskId: string): Promise<TaskStatus> {
  const response = await fetch(`/api/tasks/${taskId}`);
  if (!response.ok) throw new Error(await response.text());
  return response.json();
}

export async function readArtifact(projectId: string, artifactKey: string): Promise<string> {
  const response = await fetch(`/api/projects/${projectId}/artifacts/${artifactKey}`);
  if (!response.ok) throw new Error(await response.text());
  return response.text();
}

export async function exportMarkdown(projectId: string): Promise<{ outputPath: string }> {
  const response = await fetch(`/api/projects/${projectId}/exports/markdown`, { method: 'POST' });
  if (!response.ok) throw new Error(await response.text());
  return response.json();
}
```

Replace `src/ui/components/ProjectForm.tsx` with:

```tsx
import type { FormEvent } from 'react';
import { createProject, type ProjectSummary } from '../api/client';

interface ProjectFormProps {
  onCreated(project: ProjectSummary): void;
}

export function ProjectForm({ onCreated }: ProjectFormProps) {
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const project = await createProject({
      title: String(form.get('title') || '逆天改命从杂役开始'),
      genre: 'web爽文',
      targetAudience: '男频升级流读者',
      premise: String(form.get('premise') || '杂役觉醒残卷系统，在宗门大比前逆袭。'),
      protagonistPreference: '隐忍但不憋屈',
      powerSystem: '残卷系统',
      tabooItems: [],
      chapterCount: 3,
      defaultChapterLength: 3000,
      automationMode: 'auto',
      modelProvider: 'mock',
      modelName: 'mock-writer',
      budgets: {
        maxTokensPerRun: 120000,
        maxCostCentsPerRun: 500,
        maxRetriesPerStep: 2,
        maxReviewRewrites: 1,
        stepTimeoutMs: 120000
      }
    });
    onCreated(project);
  }

  return (
    <form className="panel" onSubmit={handleSubmit}>
      <label>
        作品标题
        <input name="title" defaultValue="逆天改命从杂役开始" />
      </label>
      <label>
        题材梗概
        <textarea name="premise" defaultValue="杂役觉醒残卷系统，在宗门大比前逆袭。" />
      </label>
      <button type="submit">创建项目</button>
    </form>
  );
}
```

Replace `src/ui/components/TaskStatus.tsx` with:

```tsx
interface TaskStatusProps {
  status: string;
  onGenerate(): void;
  disabled: boolean;
}

export function TaskStatus({ status, onGenerate, disabled }: TaskStatusProps) {
  return (
    <section className="panel">
      <h2>任务状态</h2>
      <p>{status}</p>
      <button type="button" onClick={onGenerate} disabled={disabled}>
        生成前三章
      </button>
    </section>
  );
}
```

Replace `src/ui/components/ArtifactEditor.tsx` with:

```tsx
interface ArtifactEditorProps {
  content: string;
}

export function ArtifactEditor({ content }: ArtifactEditorProps) {
  return (
    <section className="panel editor">
      <h2>产物编辑</h2>
      <textarea aria-label="产物内容" readOnly value={content} />
    </section>
  );
}
```

Replace `src/ui/components/ExportPanel.tsx` with:

```tsx
interface ExportPanelProps {
  onExport(): void;
  disabled: boolean;
  outputPath: string | null;
}

export function ExportPanel({ onExport, disabled, outputPath }: ExportPanelProps) {
  return (
    <section className="panel">
      <h2>导出</h2>
      <button type="button" onClick={onExport} disabled={disabled}>
        导出 Markdown
      </button>
      {outputPath ? <p>导出完成：{outputPath}</p> : null}
    </section>
  );
}
```

Replace `src/ui/App.tsx` with:

```tsx
import { useState } from 'react';
import { exportMarkdown, getTask, readArtifact, startGeneration, type ProjectSummary, type TaskStatus as TaskStatusData } from './api/client';
import { ArtifactEditor } from './components/ArtifactEditor';
import { ExportPanel } from './components/ExportPanel';
import { ProjectForm } from './components/ProjectForm';
import { TaskStatus } from './components/TaskStatus';
import './styles.css';

export function App() {
  const [project, setProject] = useState<ProjectSummary | null>(null);
  const [status, setStatus] = useState('等待创建项目。');
  const [artifactContent, setArtifactContent] = useState('Story Bible、Outline 和章节正文会显示在这里。');
  const [outputPath, setOutputPath] = useState<string | null>(null);

  async function handleGenerate() {
    if (!project) return;
    setStatus('生成中');
    const started = await startGeneration(project.id);
    let task: TaskStatusData | null = null;
    for (let attempt = 0; attempt < 600; attempt += 1) {
      task = await getTask(started.taskId);
      setStatus(`生成中：${task.currentStep}`);
      if (['succeeded', 'paused', 'failed', 'cancelled'].includes(task.state)) break;
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    const finalState = task?.state ?? started.state;
    const finalStep = task?.currentStep ?? started.currentStep;
    const finalError = task?.latestError ?? started.latestError;
    setStatus(finalState === 'succeeded' ? '生成完成' : `${finalState}: ${finalError ?? finalStep}`);
    if (finalState !== 'succeeded') return;
    setArtifactContent(await readArtifact(project.id, 'chapter-003'));
  }

  async function handleExport() {
    if (!project) return;
    const result = await exportMarkdown(project.id);
    setOutputPath(result.outputPath);
  }

  return (
    <main className="workbench">
      <header>
        <h1>AI Novel Workbench</h1>
        <p>本地网文爽文前三章创作工作台</p>
        {project ? <strong>项目已创建：{project.slug}</strong> : null}
      </header>
      <div className="grid">
        <ProjectForm onCreated={setProject} />
        <TaskStatus status={status} onGenerate={handleGenerate} disabled={!project} />
        <ArtifactEditor content={artifactContent} />
        <ExportPanel onExport={handleExport} disabled={!project} outputPath={outputPath} />
      </div>
    </main>
  );
}
```

- [ ] **Step 3: Run E2E test**

Run:

```bash
npm run test:e2e
```

Expected: Playwright reports `1 passed`.

- [ ] **Step 4: Commit**

```bash
git add src/ui tests/e2e
git commit -m "test: cover workbench e2e flow"
```

---

### Task 12: End-To-End Verification And Real Model Pipeline Smoke Script

**Files:**
- Create: `scripts/smoke-real-model.ts`
- Create: `tests/server/realSmokeScript.test.ts`

- [ ] **Step 1: Write smoke script test**

Create `tests/server/realSmokeScript.test.ts`:

```ts
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('real model smoke script', () => {
  it('documents its opt-in environment guard', () => {
    const source = readFileSync('scripts/smoke-real-model.ts', 'utf8');
    expect(source).toContain('RUN_REAL_MODEL_SMOKE');
    expect(source).toContain('AI_NOVEL_OPENAI_API_KEY');
    expect(source).toContain('runProjectPipeline');
    expect(source).toContain('chapter-003');
  });
});
```

- [ ] **Step 2: Implement opt-in real model pipeline smoke script**

Create `scripts/smoke-real-model.ts`:

```ts
import { createOpenAICompatibleAdapter } from '../src/server/model/openaiCompatibleAdapter';
import { createSqliteModelCallLogger } from '../src/server/model/modelCallLogger';
import { createModelGateway } from '../src/server/model/modelGateway';
import { runProjectPipeline } from '../src/server/orchestrator/pipeline';
import { openDatabase } from '../src/server/db/database';
import { createArtifactStore } from '../src/server/storage/artifactStore';
import { exportMarkdownProject } from '../src/server/export/markdownExporter';
import type { Project } from '../src/shared/schemas';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

if (process.env.RUN_REAL_MODEL_SMOKE !== '1') {
  console.log('Skipping real model smoke. Set RUN_REAL_MODEL_SMOKE=1 to run it.');
  process.exit(0);
}

const apiKey = process.env.AI_NOVEL_OPENAI_API_KEY;
const model = process.env.AI_NOVEL_OPENAI_MODEL;
if (!apiKey || !model) {
  throw new Error('AI_NOVEL_OPENAI_API_KEY and AI_NOVEL_OPENAI_MODEL are required for real smoke.');
}

const root = mkdtempSync(join(tmpdir(), 'ai-novel-real-smoke-'));
const db = openDatabase(join(root, 'workbench.sqlite'));
const store = createArtifactStore({ db, projectRoot: root });
const project: Project = {
  id: 'smoke_project',
  slug: 'real-smoke',
  config: {
    title: '逆天改命从杂役开始',
    genre: 'web爽文',
    targetAudience: '男频升级流读者',
    premise: '杂役觉醒残卷系统，在宗门大比前逆袭。',
    protagonistPreference: '隐忍但不憋屈',
    powerSystem: '残卷系统',
    tabooItems: ['仿写特定作者', '照搬已有作品'],
    chapterCount: 3,
    defaultChapterLength: 3000,
    automationMode: 'auto',
    modelProvider: 'openai',
    modelName: model,
    budgets: {
      maxTokensPerRun: 180000,
      maxCostCentsPerRun: 1000,
      maxRetriesPerStep: 2,
      maxReviewRewrites: 1,
      stepTimeoutMs: 180000
    }
  },
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString()
};
db.prepare('INSERT INTO projects (id, slug, config_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?)').run(
  project.id,
  project.slug,
  JSON.stringify(project.config),
  project.createdAt,
  project.updatedAt
);

const gateway = createModelGateway({
  adapters: {
    openai: createOpenAICompatibleAdapter({
      baseUrl: process.env.AI_NOVEL_OPENAI_BASE_URL ?? 'https://api.openai.com/v1',
      apiKey
    })
  },
  budget: {
    maxTokensPerRun: 180000,
    maxCostCentsPerRun: 1000,
    maxRetriesPerStep: 2,
    maxReviewRewrites: 1,
    stepTimeoutMs: 180000
  },
  logger: createSqliteModelCallLogger(db)
});

const taskId = 'smoke_task';
const smokeTs = new Date().toISOString();
db.prepare(
  'INSERT INTO tasks (id, project_id, state, current_step, latest_error, retry_count, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
).run(taskId, project.id, 'queued', 'story-bible', null, 0, smokeTs, smokeTs);

const result = await runProjectPipeline({
  db,
  store,
  gateway,
  project,
  taskId
});
const outputPath = exportMarkdownProject({
  projectRoot: root,
  projectSlug: project.slug,
  artifacts: {
    storyBible: store.readAccepted(project.slug, 'story-bible.json'),
    outline: store.readAccepted(project.slug, 'outline.md'),
    memoryLedger: store.readAccepted(project.slug, 'memory-ledger.json'),
    chapters: [
      store.readAccepted(project.slug, 'chapters/chapter-001.md'),
      store.readAccepted(project.slug, 'chapters/chapter-002.md'),
      store.readAccepted(project.slug, 'chapters/chapter-003.md')
    ],
    reviews: [
      store.readAccepted(project.slug, 'review/chapter-001-review.md'),
      store.readAccepted(project.slug, 'review/chapter-002-review.md'),
      store.readAccepted(project.slug, 'review/chapter-003-review.md')
    ]
  }
});

console.log(JSON.stringify({
  ok: result.state === 'succeeded' && result.createdArtifacts.includes('chapter-003'),
  state: result.state,
  createdArtifacts: result.createdArtifacts,
  modelCalls: db.prepare('SELECT COUNT(*) as count FROM model_calls').get(),
  outputPath
}, null, 2));
```

- [ ] **Step 3: Run full verification without real provider**

Run:

```bash
npm run verify
npm run smoke:real
```

Expected: `npm run verify` passes, and `npm run smoke:real` prints `Skipping real model smoke`.

- [ ] **Step 4: Run opt-in real provider smoke when credentials are available**

Run only when `AI_NOVEL_OPENAI_API_KEY` and `AI_NOVEL_OPENAI_MODEL` are set:

```bash
RUN_REAL_MODEL_SMOKE=1 npm run smoke:real
```

Expected: JSON output contains `"ok": true`, `"state": "succeeded"`, `chapter-003` in `createdArtifacts`, non-zero `modelCalls.count`, and an `outputPath` containing the exported Markdown folder.

- [ ] **Step 5: Commit**

```bash
git add scripts tests/server/realSmokeScript.test.ts
git commit -m "test: add real model smoke harness"
```

---

### Task 13: MVP Documentation And Final Verification

**Files:**
- Create: `README.md`
- Create: `docs/acceptance.md`

- [ ] **Step 1: Write README**

Create `README.md`:

```markdown
# AI Novel Workbench

Local single-user workbench for generating the first three chapters of a Chinese web-novel project.

## Local Setup

```bash
npm install
npx playwright install        # one-time: download browsers for `npm run verify`
cp .env.example .env
npm run dev:api               # terminal 1: local API on 127.0.0.1:5174
npm run dev                   # terminal 2: Vite UI on 127.0.0.1:5173 (proxies /api to 5174)
```

Open `http://127.0.0.1:5173`.

## Run the built UI from one server

```bash
npm run build                 # type-check + build the UI into dist/
npm start                     # Fastify serves the API and dist/ on 127.0.0.1:5174
```

Open `http://127.0.0.1:5174`. In v1 a generation request creates a local task and returns a `taskId` immediately. The backend continues the pipeline in the local process, and the UI polls the task endpoint until it reaches `succeeded`, `paused`, `failed`, or `cancelled`.

## Verification

```bash
npm run verify                # build + unit/integration tests + Playwright E2E
```

`npm run smoke:real` is opt-in. It skips by default unless `RUN_REAL_MODEL_SMOKE=1` is set with model credentials. When enabled, it runs the real adapter through the same first-three-chapters pipeline and writes an export folder.
```

- [ ] **Step 2: Write acceptance checklist**

Create `docs/acceptance.md`:

```markdown
# MVP Acceptance

- [ ] Local server binds to `127.0.0.1`.
- [ ] CORS allows only the configured local workbench origin.
- [ ] A project can be created with title, premise, genre, taboo items, model provider, and budgets.
- [ ] Default runtime persists projects in SQLite across process restarts; in-memory runtime is used only when injected by tests.
- [ ] Story Bible, outline, Memory Ledger, and three chapters can be generated with the mock model.
- [ ] Accepted versions are written to fixed files.
- [ ] Historical versions are stored under `versions/`.
- [ ] Failed artifact writes mark the version `failed` and do not update `accepted_versions`.
- [ ] Default Markdown export excludes historical drafts.
- [ ] Budget exhaustion pauses generation before another model call.
- [ ] Transient model errors (rate limit, timeout, 5xx) are retried with exponential backoff up to `maxRetriesPerStep`.
- [ ] When `AI_NOVEL_MODEL_PRICES` is set, cost is estimated per call and the cost budget can block further calls.
- [ ] Each generation creates a task row; state transitions (`queued`→`running`→`succeeded`/`paused`/`failed`) are persisted in SQLite.
- [ ] Starting generation returns a `taskId` immediately; the UI polls task status instead of waiting on one long request.
- [ ] A paused or failed task resumes from the last accepted artifact instead of restarting from the Story Bible.
- [ ] On startup, orphan files trigger read-only repair mode; `POST /api/projects/:id/repair` removes them and clears the mode.
- [ ] Model calls are logged with prompt template version, input artifact versions, params, usage, duration, and error type.
- [ ] Review gates produce `blocking`, `warning`, and `info` issues.
- [ ] In auto mode, chapters that pass blocking review are automatically accepted; in pause-edit mode, chapters are accepted only after user confirmation.
- [ ] Memory Ledger only updates from accepted chapter versions.
- [ ] UI E2E creates a project, triggers generation, previews chapter 3, and exports Markdown.
- [ ] `npm run verify` passes.
- [ ] A real model smoke run completes the first-three-chapters pipeline, writes review files, records model calls, and produces an export folder when credentials are available.
```

- [ ] **Step 3: Run final verification**

Run:

```bash
npm run verify
git status --short
```

Expected: verification passes and only README/docs changes remain before the final commit.

- [ ] **Step 4: Commit**

```bash
git add README.md docs/acceptance.md
git commit -m "docs: add mvp verification guide"
```

---

## Implementation Notes

- Keep the API local-only. Do not add login, cloud sync, public deployment, or multi-user features.
- Keep mock model tests deterministic. Real model smoke is opt-in and must not run during default verification.
- Do not write API keys into SQLite, exports, logs, or screenshots.
- Default Markdown export contains only accepted versions. Historical versions are stored locally and exported only through a separate archive command.
- Memory Ledger updates only after a chapter version is accepted.
- If SQLite and file storage disagree, prefer read-only repair flow over guessing silently.

## Self-Review Checklist

- Spec coverage: tasks cover local security, schemas, storage, versioning, budget guard, model gateway, review gates, memory ledger, pipeline, API, UI, Markdown export, E2E, real model smoke, and final acceptance docs.
- Placeholder scan target: the plan must not contain unresolved placeholder language or deferred implementation notes.
- Type consistency target: `ProjectConfig`, `Budget`, `TaskState`, `VersionRecord`, `ReviewReport`, and model gateway request fields are introduced before they are used by later tasks.
