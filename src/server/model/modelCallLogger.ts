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
