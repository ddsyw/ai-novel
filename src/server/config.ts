import { resolve } from 'node:path';

export interface ServerConfig {
  host: '127.0.0.1';
  port: number;
  projectRoot: string;
  databasePath: string;
  allowedOrigin: string;
}

export function loadServerConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const projectRoot = resolve(env.AI_NOVEL_PROJECT_ROOT ?? './workspace');
  return {
    host: '127.0.0.1',
    port: Number(env.AI_NOVEL_PORT ?? 5174),
    projectRoot,
    databasePath: resolve(env.AI_NOVEL_DATABASE ?? `${projectRoot}/workbench.sqlite`),
    allowedOrigin: env.AI_NOVEL_ALLOWED_ORIGIN ?? 'http://127.0.0.1:5173'
  };
}
