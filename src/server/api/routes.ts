import type { FastifyInstance } from 'fastify';
import { makeId, slugifyTitle } from '../../shared/ids';
import { ProjectConfigSchema } from '../../shared/schemas';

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
      taskId: makeId('task'),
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
