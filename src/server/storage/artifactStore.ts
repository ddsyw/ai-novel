import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import type { ArtifactType, VersionRecord } from '../../shared/schemas';
import { makeId } from '../../shared/ids';
import type { AppDatabase } from '../db/database';
import { createPathPolicy } from '../security/pathPolicy';

type WriteTextFile = (path: string, content: string) => void;

interface StoreConfig {
  db: AppDatabase;
  projectRoot: string;
  writeFile?: WriteTextFile;
}

interface WriteArtifactInput {
  projectId: string;
  projectSlug: string;
  artifactType: ArtifactType;
  artifactKey: string;
  content: string;
  source: 'ai' | 'user' | 'system';
  parentVersionId: string | null;
  accept: boolean;
}

function acceptedPath(artifactType: ArtifactType, artifactKey: string): string {
  if (artifactType === 'review') return `review/${artifactKey}.md`;
  if (artifactType === 'chapter') return `chapters/${artifactKey}.md`;
  if (artifactType === 'storyBible') return 'story-bible.json';
  if (artifactType === 'memoryLedger') return 'memory-ledger.json';
  if (artifactType === 'outline') return 'outline.md';
  return `${artifactKey}.json`;
}

function walkFiles(root: string): string[] {
  const output: string[] = [];
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const fullPath = join(root, entry.name);
    if (entry.isDirectory()) {
      output.push(...walkFiles(fullPath));
    } else if (entry.isFile()) {
      output.push(fullPath);
    }
  }
  return output;
}

export function createArtifactStore({ db, projectRoot, writeFile = writeFileSync }: StoreConfig) {
  const policy = createPathPolicy(projectRoot);

  function writeRawProjectFile(relativePath: string, content: string): void {
    const target = policy.resolveInsideRoot(relativePath);
    mkdirSync(dirname(target), { recursive: true });
    writeFile(target, content);
  }

  function nextVersion(projectId: string, artifactKey: string): number {
    const row = db
      .prepare('SELECT MAX(version_number) as maxVersion FROM versions WHERE project_id = ? AND artifact_key = ?')
      .get(projectId, artifactKey) as { maxVersion: number | null };
    return (row.maxVersion ?? 0) + 1;
  }

  function writeArtifact(input: WriteArtifactInput): VersionRecord {
    const now = new Date().toISOString();
    const versionNumber = nextVersion(input.projectId, input.artifactKey);
    const versionId = makeId('version');
    const versionRelative = `${input.projectSlug}/versions/${input.artifactKey}-v${versionNumber}.txt`;
    const versionTarget = policy.resolveInsideRoot(versionRelative);
    const tempTarget = `${versionTarget}.tmp`;

    mkdirSync(dirname(versionTarget), { recursive: true });
    db.prepare(
      `INSERT INTO versions
       (id, project_id, artifact_type, artifact_key, version_number, state, source, parent_version_id, file_path, created_at)
       VALUES (?, ?, ?, ?, ?, 'writing', ?, ?, ?, ?)`
    ).run(versionId, input.projectId, input.artifactType, input.artifactKey, versionNumber, input.source, input.parentVersionId, versionRelative, now);

    try {
      writeFile(tempTarget, input.content);
      renameSync(tempTarget, versionTarget);
      db.prepare("UPDATE versions SET state = 'ready' WHERE id = ?").run(versionId);
      if (input.accept) {
        const acceptedRelative = `${input.projectSlug}/${acceptedPath(input.artifactType, input.artifactKey)}`;
        writeRawProjectFile(acceptedRelative, input.content);
        db.prepare(
          `INSERT INTO accepted_versions (project_id, artifact_key, version_id)
           VALUES (?, ?, ?)
           ON CONFLICT(project_id, artifact_key) DO UPDATE SET version_id = excluded.version_id`
        ).run(input.projectId, input.artifactKey, versionId);
      }
    } catch (error) {
      db.prepare("UPDATE versions SET state = 'failed' WHERE id = ?").run(versionId);
      throw error;
    }

    const row = db.prepare('SELECT * FROM versions WHERE id = ?').get(versionId) as Record<string, unknown>;
    return {
      id: String(row.id),
      projectId: String(row.project_id),
      artifactType: input.artifactType,
      artifactKey: String(row.artifact_key),
      versionNumber: Number(row.version_number),
      state: 'ready',
      source: input.source,
      parentVersionId: input.parentVersionId,
      filePath: String(row.file_path),
      createdAt: String(row.created_at)
    };
  }

  function readAccepted(projectSlug: string, relativePath: string): string {
    return readFileSync(policy.resolveInsideRoot(`${projectSlug}/${relativePath}`), 'utf8');
  }

  function reconcileProject(projectSlug: string): { orphanFiles: string[] } {
    const projectDir = policy.resolveInsideRoot(projectSlug);
    if (!existsSync(projectDir)) return { orphanFiles: [] };
    const files = walkFiles(projectDir).map((file) => `${projectSlug}/${relative(projectDir, file)}`);

    const known = new Set(
      (db
        .prepare('SELECT file_path FROM versions WHERE file_path LIKE ?')
        .all(`${projectSlug}/%`) as Array<{ file_path: string }>).map((row) => row.file_path)
    );

    const acceptedRoots = ['/chapters/', '/review/', '/exports/'];
    const acceptedTopFiles = ['/story-bible.json', '/outline.md', '/memory-ledger.json'];
    const isExpected = (file: string): boolean =>
      known.has(file) ||
      acceptedRoots.some((root) => file.includes(`${projectSlug}${root}`)) ||
      acceptedTopFiles.some((top) => file === `${projectSlug}${top}`);

    return { orphanFiles: files.filter((file) => !isExpected(file)) };
  }

  return { writeArtifact, readAccepted, writeRawProjectFile, reconcileProject };
}
