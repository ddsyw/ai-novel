import { relative, resolve } from 'node:path';

export interface PathPolicy {
  root: string;
  resolveInsideRoot(relativePath: string): string;
}

export function createPathPolicy(projectRoot: string): PathPolicy {
  const root = resolve(projectRoot);
  return {
    root,
    resolveInsideRoot(relativePath: string): string {
      const target = resolve(root, relativePath);
      const rel = relative(root, target);
      if (rel.startsWith('..') || rel === '..' || target === root) {
        throw new Error(`Refusing path outside project root: ${relativePath}`);
      }
      return target;
    }
  };
}
