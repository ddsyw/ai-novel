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
