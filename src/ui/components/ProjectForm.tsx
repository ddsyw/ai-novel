import type { FormEvent } from 'react';
import { createProject, type ProjectSummary } from '../api/client';

interface ProjectFormProps {
  onCreated(project: ProjectSummary): void;
}

export function ProjectForm({ onCreated }: ProjectFormProps) {
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const project = await createProject({
      title: String(form.get('title') || '逆天改命从杂役开始'),
      genre: 'web爽文',
      targetAudience: '男频升级流读者',
      premise: String(form.get('premise') || '杂役觉醒残卷系统，在宗门大比前逆袭。'),
      protagonistPreference: '隐忍但不憋屈',
      powerSystem: '残卷系统',
      tabooItems: [],
      chapterCount: 3,
      defaultChapterLength: 3000,
      automationMode: 'auto',
      modelProvider: 'mock',
      modelName: 'mock-writer',
      budgets: {
        maxTokensPerRun: 120000,
        maxCostCentsPerRun: 500,
        maxRetriesPerStep: 2,
        maxReviewRewrites: 1,
        stepTimeoutMs: 120000
      }
    });
    onCreated(project);
  }

  return (
    <form className="panel" onSubmit={handleSubmit}>
      <label>
        作品标题
        <input name="title" defaultValue="逆天改命从杂役开始" />
      </label>
      <label>
        题材梗概
        <textarea name="premise" defaultValue="杂役觉醒残卷系统，在宗门大比前逆袭。" />
      </label>
      <button type="submit">创建项目</button>
    </form>
  );
}
