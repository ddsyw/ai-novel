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
  created_at TEXT NOT NULL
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
