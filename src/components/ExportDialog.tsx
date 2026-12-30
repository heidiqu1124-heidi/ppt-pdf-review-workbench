type ExportDialogProps = {
  open: boolean;
  busy: boolean;
  onClose: () => void;
  onCopy: () => void;
  onExportPdf: (scope: "annotated" | "all") => void;
  onExportZip: () => void;
};

export function ExportDialog({
  open,
  busy,
  onClose,
  onCopy,
  onExportPdf,
  onExportZip,
}: ExportDialogProps) {
  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        role="dialog"
        aria-labelledby="export-title"
        onClick={(event) => event.stopPropagation()}
        data-testid="export-dialog"
      >
        <div className="modal-head">
          <h2 id="export-title">导出审阅结果</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭">
            关闭
          </button>
        </div>
        <p className="modal-lede">把意见整理成助手能直接处理的清单或审阅包。</p>

        <button type="button" className="export-option" onClick={onCopy} disabled={busy} data-testid="copy-markdown">
          <strong>一键复制汇总清单</strong>
          <span>按页整理成中文 Markdown，可直接粘贴到对话里。</span>
        </button>

        <div className="export-option static">
          <strong>导出带红框批注的审阅 PDF</strong>
          <span>最推荐：单文件里同时包含红框幻灯片和中文意见摘要，可直接拖回对话框。</span>
          <div className="export-row">
            <button
              type="button"
              className="btn primary"
              disabled={busy}
              onClick={() => onExportPdf("annotated")}
              data-testid="export-pdf-annotated"
            >
              仅导出已批注页
            </button>
            <button
              type="button"
              className="btn ghost"
              disabled={busy}
              onClick={() => onExportPdf("all")}
              data-testid="export-pdf-all"
            >
              导出全部页面
            </button>
          </div>
        </div>

        <button type="button" className="export-option" onClick={onExportZip} disabled={busy} data-testid="export-zip">
          <strong>导出 ZIP 审阅包</strong>
          <span>包含 review-summary.md，以及每页已批注幻灯片的高清截图。</span>
        </button>
      </div>
    </div>
  );
}
