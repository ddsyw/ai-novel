import { buildServer } from './api/server';
import { loadServerConfig } from './config';

const config = loadServerConfig();
const app = buildServer();

await app.listen({ host: config.host, port: config.port });
console.log(`AI Novel Workbench API listening on http://${config.host}:${config.port}`);
