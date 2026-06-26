import { ArtifactEditor } from './components/ArtifactEditor';
import { ExportPanel } from './components/ExportPanel';
import { ProjectForm } from './components/ProjectForm';
import { TaskStatus } from './components/TaskStatus';
import './styles.css';

export function App() {
  return (
    <main className="workbench">
      <header>
        <h1>AI Novel Workbench</h1>
        <p>本地网文爽文前三章创作工作台</p>
      </header>
      <div className="grid">
        <ProjectForm />
        <TaskStatus />
        <ArtifactEditor />
        <ExportPanel />
      </div>
    </main>
  );
}
