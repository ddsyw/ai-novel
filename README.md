# AI Novel Workbench

Local single-user workbench for generating the first three chapters of a Chinese web-novel project.

## Local Setup

```bash
npm install
npx playwright install        # one-time: download browsers for `npm run verify`
cp .env.example .env
npm run dev:api               # terminal 1: local API on 127.0.0.1:5174
npm run dev                   # terminal 2: Vite UI on 127.0.0.1:5173
```

Open `http://127.0.0.1:5173`.

The Vite dev server proxies `/api` requests to the local API server on port `5174`.

## Run the Built UI From One Server

```bash
npm run build                 # type-check + build the UI into dist/
npm start                     # Fastify serves the API and dist/ on 127.0.0.1:5174
```

Open `http://127.0.0.1:5174`.

In v1 a generation request creates a local task and returns a `taskId` immediately. The backend continues the pipeline in the local process, and the UI polls the task endpoint until it reaches `succeeded`, `paused`, `failed`, or `cancelled`.

## Verification

```bash
npm run verify                # build + unit/integration tests + Playwright E2E
```

`npm run smoke:real` is opt-in. It skips by default unless `RUN_REAL_MODEL_SMOKE=1` is set with model credentials. When enabled, it runs the real adapter through the same first-three-chapters pipeline and writes an export folder.
