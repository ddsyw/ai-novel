import type { Project, ReviewReport, TaskState } from '../../shared/schemas';
import type { AppDatabase } from '../db/database';
import { extractFactsFromAcceptedChapter, mergeAcceptedFacts, type MemoryFact } from '../memory/memoryLedger';
import type { createModelGateway } from '../model/modelGateway';
import { reviewChapterDraft } from '../review/reviewGates';
import type { createArtifactStore } from '../storage/artifactStore';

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

function hasReadyVersion(db: AppDatabase, projectId: string, artifactKey: string): boolean {
  return Boolean(
    db.prepare("SELECT id FROM versions WHERE project_id = ? AND artifact_key = ? AND state = 'ready'").get(projectId, artifactKey)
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

function isBudgetBlock(message: string): boolean {
  return /blocked by (token|cost) budget/i.test(message);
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
  const cancelledResult = (): PipelineResult | null => {
    const current = loadTask(input.db, input.taskId);
    if (current?.state !== 'cancelled') return null;
    return { state: 'cancelled', createdArtifacts, latestError: current.latestError };
  };
  const throwIfCancelled = (): void => {
    if (cancelledResult()) throw new Error('task_cancelled');
  };
  const pauseIfNeedsUserConfirmation = (artifactKey: string, latestError: string): PipelineResult | null => {
    if (project.config.automationMode !== 'autoWithPauses') return null;
    if (hasAccepted(input.db, project.id, artifactKey)) return null;
    setStep(artifactKey, 'paused', latestError);
    return { state: 'paused', createdArtifacts, latestError };
  };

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
      if (!hasReadyVersion(input.db, project.id, 'story-bible')) {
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
        throwIfCancelled();
        input.store.writeArtifact({
          projectId: project.id,
          projectSlug: project.slug,
          artifactType: 'storyBible',
          artifactKey: 'story-bible',
          content: JSON.stringify({ text: storyBible.text }, null, 2),
          source: 'ai',
          parentVersionId: null,
          accept: project.config.automationMode === 'auto'
        });
        createdArtifacts.push('story-bible');
      }
      const pause = pauseIfNeedsUserConfirmation('story-bible', 'Story Bible requires user confirmation');
      if (pause) return pause;
    }

    setStep('outline', 'running');
    if (!hasAccepted(input.db, project.id, 'outline')) {
      if (!hasReadyVersion(input.db, project.id, 'outline')) {
        input.store.writeArtifact({
          projectId: project.id,
          projectSlug: project.slug,
          artifactType: 'outline',
          artifactKey: 'outline',
          content: `# ${project.config.title}\n\n前三章小纲围绕：${project.config.premise}`,
          source: 'ai',
          parentVersionId: null,
          accept: project.config.automationMode === 'auto'
        });
        createdArtifacts.push('outline');
      }
      const pause = pauseIfNeedsUserConfirmation('outline', 'Outline requires user confirmation');
      if (pause) return pause;
    }

    setStep('memory-ledger', 'running');
    if (!hasAccepted(input.db, project.id, 'memory-ledger')) {
      const initVersion = input.store.writeArtifact({
        projectId: project.id,
        projectSlug: project.slug,
        artifactType: 'memoryLedger',
        artifactKey: 'memory-ledger',
        content: JSON.stringify({ facts: memoryFacts, pendingConflicts: [] }, null, 2),
        source: 'system',
        parentVersionId: null,
        accept: true
      });
      memoryVersionId = initVersion.id;
      createdArtifacts.push('memory-ledger');
    }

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
      const cancelled = cancelledResult();
      if (cancelled) return cancelled;

      const review = reviewChapterDraft({
        chapterNumber: chapter,
        draft: chapterDraft.text,
        tabooItems: project.config.tabooItems,
        memoryConflicts: []
      });
      const reviewKey = `${key}-review`;
      input.store.writeArtifact({
        projectId: project.id,
        projectSlug: project.slug,
        artifactType: 'review',
        artifactKey: reviewKey,
        content: formatReview(review),
        source: 'system',
        parentVersionId: null,
        accept: true
      });
      createdArtifacts.push(reviewKey);

      if (!review.accepted) {
        setStep(key, 'paused', `Review blocked chapter ${chapter}`);
        return { state: 'paused', createdArtifacts, latestError: `Review blocked chapter ${chapter}` };
      }

      input.store.writeArtifact({
        projectId: project.id,
        projectSlug: project.slug,
        artifactType: 'chapter',
        artifactKey: key,
        content: chapterDraft.text,
        source: 'ai',
        parentVersionId: null,
        accept: project.config.automationMode === 'auto'
      });
      createdArtifacts.push(key);

      const chapterPause = pauseIfNeedsUserConfirmation(key, `Chapter ${chapter} requires user confirmation`);
      if (chapterPause) return chapterPause;

      const merge = mergeAcceptedFacts(memoryFacts, extractFactsFromAcceptedChapter(chapterDraft.text));
      memoryFacts = merge.readyFacts;
      const memoryVersion = input.store.writeArtifact({
        projectId: project.id,
        projectSlug: project.slug,
        artifactType: 'memoryLedger',
        artifactKey: 'memory-ledger',
        content: JSON.stringify({ facts: memoryFacts, pendingConflicts: merge.pendingConflicts }, null, 2),
        source: 'system',
        parentVersionId: memoryVersionId,
        accept: true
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
    if (message === 'task_cancelled') {
      return { state: 'cancelled', createdArtifacts, latestError: loadTask(input.db, input.taskId)?.latestError ?? null };
    }
    const failedStep = loadTask(input.db, input.taskId)?.currentStep ?? 'story-bible';
    if (isBudgetBlock(message)) {
      setStep(failedStep, 'paused', message);
      return { state: 'paused', createdArtifacts, latestError: message };
    }
    setStep(failedStep, transitionTask('running', 'fail'), message);
    return { state: 'failed', createdArtifacts, latestError: message };
  }
}
