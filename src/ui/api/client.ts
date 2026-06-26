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
