interface ArtifactEditorProps {
  content: string;
  onChange(content: string): void;
  onSave(): void;
  onAccept(): void;
  onRerunReview(): void;
  disabled: boolean;
}

export function ArtifactEditor({ content, onChange, onSave, onAccept, onRerunReview, disabled }: ArtifactEditorProps) {
  return (
    <section className="panel editor">
      <h2>产物编辑</h2>
      <textarea aria-label="产物内容" value={content} onChange={(event) => onChange(event.currentTarget.value)} />
      <div className="actions">
        <button type="button" onClick={onSave} disabled={disabled}>
          保存编辑
        </button>
        <button type="button" onClick={onAccept} disabled={disabled}>
          接受并继续
        </button>
        <button type="button" onClick={onRerunReview} disabled={disabled}>
          重跑审校
        </button>
      </div>
    </section>
  );
}
