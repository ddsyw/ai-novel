import { rmSync } from 'node:fs';
import type { Project, ProjectConfig } from '../../shared/schemas';
import { makeId, slugifyTitle } from '../../shared/ids';
import { openDatabase } from '../db/database';
import { exportMarkdownProject } from '../export/markdownExporter';
import { createSqliteModelCallLogger } from '../model/modelCallLogger';
import { createModelGateway } from '../model/modelGateway';
import { createMockAdapter } from '../model/mockAdapter';
import { createOpenAICompatibleAdapter } from '../model/openaiCompatibleAdapter';
import type { ModelAdapter, PriceTable } from '../model/types';
import { runProjectPipeline } from '../orchestrator/pipeline';
import { createPathPolicy } from '../security/pathPolicy';
import { createArtifactStore } from '../storage/artifactStore';

function parseModelPrices(env: NodeJS.ProcessEnv = process.env): Record<string, PriceTable> {
  const raw = env.AI_NOVEL_MODEL_PRICES;
  if (!raw) return {};
  const prices: Record<string, PriceTable> = {};
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const [key, value] = trimmed.split('=');
    if (!key || !value) continue;
    const [rawInCents, rawOutCents] = value.split(',');
    const inCents = Number(rawInCents?.trim());
    const outCents = Number(rawOutCents?.trim());
    if (Number.isFinite(inCents) && Number.isFinite(outCents)) {
      prices[key.trim()] = { inCentsPer1k: inCents, outCentsPer1k: outCents };
    }
  }
  return prices;
}

interface RuntimeConfig {
  projectRoot: string;
  databasePath: string;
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

function createRuntime(config: RuntimeConfig): WorkbenchRuntime {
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
      db.prepare("UPDATE tasks SET state = 'failed', latest_error = ?, updated_at = ? WHERE id = ?").run(
        message,
        new Date().toISOString(),
        taskId
      );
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
        // If deletion fails, the next reconciliation keeps reporting the orphan.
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
