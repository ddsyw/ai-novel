import cors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import Fastify from 'fastify';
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
  void app.register(cors, {
    origin(origin, callback) {
      callback(null, !origin || origin === config.allowedOrigin);
    }
  });
  const runtime = options.runtime ?? createWorkbenchRuntime({ projectRoot: config.projectRoot, databasePath: config.databasePath });
  void registerRoutes(app, { runtime });
  if (options.serveDist !== false && existsSync(resolve('dist'))) {
    void app.register(fastifyStatic, { root: resolve('dist') });
  }
  return app;
}
