interface ArtifactEditorProps {
  content: string;
}

export function ArtifactEditor({ content }: ArtifactEditorProps) {
  return (
    <section className="panel editor">
      <h2>产物编辑</h2>
      <textarea aria-label="产物内容" readOnly value={content} />
    </section>
  );
}
