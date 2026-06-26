interface TaskStatusProps {
  status: string;
  onGenerate(): void;
  disabled: boolean;
}

export function TaskStatus({ status, onGenerate, disabled }: TaskStatusProps) {
  return (
    <section className="panel">
      <h2>任务状态</h2>
      <p>{status}</p>
      <button type="button" onClick={onGenerate} disabled={disabled}>
        生成前三章
      </button>
    </section>
  );
}
