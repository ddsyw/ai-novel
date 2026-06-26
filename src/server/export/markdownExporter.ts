import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

interface ExportInput {
  projectRoot: string;
  projectSlug: string;
  artifacts: {
    storyBible: string;
    outline: string;
    memoryLedger: string;
    chapters: [string, string, string] | string[];
    reviews: [string, string, string] | string[];
  };
}

export function exportMarkdownProject(input: ExportInput): string {
  const output = join(input.projectRoot, input.projectSlug, 'exports', `${input.projectSlug}-markdown`);
  mkdirSync(join(output, 'chapters'), { recursive: true });
  mkdirSync(join(output, 'review'), { recursive: true });

  writeFileSync(join(output, 'story-bible.json'), input.artifacts.storyBible);
  writeFileSync(join(output, 'outline.md'), input.artifacts.outline);
  writeFileSync(join(output, 'memory-ledger.json'), input.artifacts.memoryLedger);

  input.artifacts.chapters.slice(0, 3).forEach((chapter, index) => {
    writeFileSync(join(output, 'chapters', `chapter-${String(index + 1).padStart(3, '0')}.md`), chapter);
  });
  input.artifacts.reviews.slice(0, 3).forEach((review, index) => {
    writeFileSync(join(output, 'review', `chapter-${String(index + 1).padStart(3, '0')}-review.md`), review);
  });

  return output;
}
