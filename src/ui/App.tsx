import { useState } from 'react';
import { exportMarkdown, getTask, readArtifact, startGeneration, type ProjectSummary, type TaskStatus as TaskStatusData } from './api/client';
import { ArtifactEditor } from './components/ArtifactEditor';
import { ExportPanel } from './components/ExportPanel';
import { ProjectForm } from './components/ProjectForm';
import { TaskStatus } from './components/TaskStatus';
import './styles.css';

export function App() {
  const [project, setProject] = useState<ProjectSummary | null>(null);
  const [status, setStatus] = useState('等待创建项目。');
  const [artifactContent, setArtifactContent] = useState('Story Bible、Outline 和章节正文会显示在这里。');
  const [outputPath, setOutputPath] = useState<string | null>(null);

  async function handleGenerate() {
    if (!project) return;
    setStatus('生成中');
    const started = await startGeneration(project.id);
    let task: TaskStatusData | null = null;
    for (let attempt = 0; attempt < 600; attempt += 1) {
      task = await getTask(started.taskId);
      setStatus(`生成中：${task.currentStep}`);
      if (['succeeded', 'paused', 'failed', 'cancelled'].includes(task.state)) break;
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    const finalState = task?.state ?? started.state;
    const finalStep = task?.currentStep ?? started.currentStep;
    const finalError = task?.latestError ?? started.latestError;
    setStatus(finalState === 'succeeded' ? '生成完成' : `${finalState}: ${finalError ?? finalStep}`);
    if (finalState !== 'succeeded') return;
    setArtifactContent(await readArtifact(project.id, 'chapter-003'));
  }

  async function handleExport() {
    if (!project) return;
    const result = await exportMarkdown(project.id);
    setOutputPath(result.outputPath);
  }

  return (
    <main className="workbench">
      <header>
        <h1>AI Novel Workbench</h1>
        <p>本地网文爽文前三章创作工作台</p>
        {project ? <strong>项目已创建：{project.slug}</strong> : null}
      </header>
      <div className="grid">
        <ProjectForm onCreated={setProject} />
        <TaskStatus status={status} onGenerate={handleGenerate} disabled={!project} />
        <ArtifactEditor content={artifactContent} />
        <ExportPanel onExport={handleExport} disabled={!project} outputPath={outputPath} />
      </div>
    </main>
  );
}
