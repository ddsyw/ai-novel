interface ExportPanelProps {
  onExport(): void;
  disabled: boolean;
  outputPath: string | null;
}

export function ExportPanel({ onExport, disabled, outputPath }: ExportPanelProps) {
  return (
    <section className="panel">
      <h2>导出</h2>
      <button type="button" onClick={onExport} disabled={disabled}>
        导出 Markdown
      </button>
      {outputPath ? <p>导出完成：{outputPath}</p> : null}
    </section>
  );
}
