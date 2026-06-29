interface TaskStatusProps {
  status: string;
  onGenerate(): void;
  onRetry(): void;
  onCancel(): void;
  disabled: boolean;
  taskDisabled: boolean;
}

export function TaskStatus({ status, onGenerate, onRetry, onCancel, disabled, taskDisabled }: TaskStatusProps) {
  return (
    <section className="panel">
      <h2>任务状态</h2>
      <p>{status}</p>
      <div className="actions">
        <button type="button" onClick={onGenerate} disabled={disabled}>
          生成前三章
        </button>
        <button type="button" onClick={onRetry} disabled={taskDisabled}>
          重试任务
        </button>
        <button type="button" onClick={onCancel} disabled={taskDisabled}>
          取消任务
        </button>
      </div>
    </section>
  );
}
