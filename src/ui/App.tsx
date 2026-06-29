import { useState } from 'react';
import {
  acceptArtifact,
  cancelTask,
  exportMarkdown,
  getTask,
  readArtifact,
  rerunReview,
  resumeTask,
  retryTask,
  saveArtifact,
  startGeneration,
  type ProjectSummary,
  type TaskStatus as TaskStatusData
} from './api/client';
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
  const [task, setTask] = useState<TaskStatusData | null>(null);
  const [artifactKey, setArtifactKey] = useState('story-bible');

  async function pollTask(taskId: string): Promise<TaskStatusData> {
    let latest = await getTask(taskId);
    for (let attempt = 0; attempt < 600; attempt += 1) {
      latest = await getTask(taskId);
      setTask(latest);
      setStatus(`生成中：${latest.currentStep}`);
      setArtifactKey(latest.currentStep);
      if (['succeeded', 'paused', 'failed', 'cancelled'].includes(latest.state)) break;
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    return latest;
  }

  async function loadCurrentArtifact(projectId: string, key: string) {
    try {
      setArtifactContent(await readArtifact(projectId, key));
      setArtifactKey(key);
    } catch {
      setArtifactKey('story-bible');
    }
  }

  async function handleGenerate() {
    if (!project) return;
    setStatus('生成中');
    const started = await startGeneration(project.id);
    setTask({ ...started, id: started.taskId, projectId: project.id, retryCount: 0, createdAt: '', updatedAt: '' });
    const latest = await pollTask(started.taskId);
    const finalState = latest.state ?? started.state;
    const finalStep = latest.currentStep ?? started.currentStep;
    const finalError = latest.latestError ?? started.latestError;
    setStatus(finalState === 'succeeded' ? '生成完成' : `${finalState}: ${finalError ?? finalStep}`);
    await loadCurrentArtifact(project.id, finalState === 'succeeded' ? 'chapter-003' : finalStep);
  }

  async function handleExport() {
    if (!project) return;
    const result = await exportMarkdown(project.id);
    setOutputPath(result.outputPath);
  }

  async function handleSave() {
    if (!project) return;
    await saveArtifact(project.id, artifactKey, artifactContent);
    setStatus(`已保存：${artifactKey}`);
  }

  async function handleAccept() {
    if (!project) return;
    if (task?.state === 'paused') {
      const resumed = await resumeTask(task.id, artifactKey);
      setTask(resumed);
      const latest = await pollTask(resumed.id);
      setStatus(latest.state === 'succeeded' ? '生成完成' : `${latest.state}: ${latest.latestError ?? latest.currentStep}`);
      await loadCurrentArtifact(project.id, latest.state === 'succeeded' ? 'chapter-003' : latest.currentStep);
      return;
    }
    await acceptArtifact(project.id, artifactKey);
    setStatus(`已接受：${artifactKey}`);
  }

  async function handleRetry() {
    if (!task || !project) return;
    const retried = await retryTask(task.id);
    setTask(retried);
    const latest = await pollTask(retried.id);
    setStatus(latest.state === 'succeeded' ? '生成完成' : `${latest.state}: ${latest.latestError ?? latest.currentStep}`);
    await loadCurrentArtifact(project.id, latest.state === 'succeeded' ? 'chapter-003' : latest.currentStep);
  }

  async function handleCancel() {
    if (!task) return;
    const cancelled = await cancelTask(task.id);
    setTask(cancelled);
    setStatus(`cancelled: ${cancelled.currentStep}`);
  }

  async function handleRerunReview() {
    if (!project || !artifactKey.startsWith('chapter-')) return;
    const review = await rerunReview(project.id, artifactKey);
    setStatus(`审校完成：${review.accepted ? '通过' : '需处理'}`);
    setArtifactContent(await readArtifact(project.id, `${artifactKey}-review`));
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
        <TaskStatus
          status={status}
          onGenerate={handleGenerate}
          onRetry={handleRetry}
          onCancel={handleCancel}
          disabled={!project}
          taskDisabled={!task || ['succeeded', 'cancelled'].includes(task.state)}
        />
        <ArtifactEditor
          content={artifactContent}
          onChange={setArtifactContent}
          onSave={handleSave}
          onAccept={handleAccept}
          onRerunReview={handleRerunReview}
          disabled={!project}
        />
        <ExportPanel onExport={handleExport} disabled={!project} outputPath={outputPath} />
      </div>
    </main>
  );
}
