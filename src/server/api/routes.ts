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
      return reply.code(202).send(deps.runtime.startGeneration(projectId));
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
