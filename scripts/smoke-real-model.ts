import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Project } from '../src/shared/schemas';
import { openDatabase } from '../src/server/db/database';
import { exportMarkdownProject } from '../src/server/export/markdownExporter';
import { createSqliteModelCallLogger } from '../src/server/model/modelCallLogger';
import { createModelGateway } from '../src/server/model/modelGateway';
import { createOpenAICompatibleAdapter } from '../src/server/model/openaiCompatibleAdapter';
import { runProjectPipeline } from '../src/server/orchestrator/pipeline';
import { createArtifactStore } from '../src/server/storage/artifactStore';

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
  budget: project.config.budgets,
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

const modelCalls = db.prepare('SELECT COUNT(*) as count FROM model_calls').get() as { count: number };
console.log(JSON.stringify({
  ok: result.state === 'succeeded' && result.createdArtifacts.includes('chapter-003'),
  state: result.state,
  createdArtifacts: result.createdArtifacts,
  latestError: result.latestError,
  modelCalls,
  outputPath
}, null, 2));
