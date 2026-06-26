import cors from '@fastify/cors';
import Fastify from 'fastify';
import { loadServerConfig } from '../config';
import { registerRoutes } from './routes';

export function buildServer() {
  const app = Fastify({ logger: false });
  const config = loadServerConfig();
  void app.register(cors, {
    origin(origin, callback) {
      callback(null, !origin || origin === config.allowedOrigin);
    }
  });
  void registerRoutes(app);
  return app;
}
