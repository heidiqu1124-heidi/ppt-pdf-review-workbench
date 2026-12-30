type EmptyStateProps = {
  dragging: boolean;
  onPickFiles: () => void;
  onLoadDemo: () => void;
};

export function EmptyState({ dragging, onPickFiles, onLoadDemo }: EmptyStateProps) {
  return (
    <div className={`empty-stage ${dragging ? "is-dragging" : ""}`} data-testid="empty-state">
      <div className="empty-card">
        <p className="eyebrow">PPT 批注审阅工作台</p>
        <h1>把幻灯片拖进来，开始逐页批注</h1>
        <p className="lede">
          支持 PDF 与多张幻灯片图片。文件只在浏览器本地渲染，不会上传到服务器。刷新页面后，审阅进度仍会保留。
        </p>
        <div className="empty-actions">
          <button type="button" className="btn primary" onClick={onPickFiles} data-testid="pick-files">
            选择 PDF 或图片
          </button>
          <button type="button" className="btn ghost" onClick={onLoadDemo} data-testid="load-demo">
            加载示例幻灯片
          </button>
        </div>
        <ul className="empty-hints">
          <li>主流程：导入配套 PDF，按页查看并框选问题区域</li>
          <li>批注完成后，可一键复制汇总清单，或导出带红框的审阅 PDF</li>
          <li>示例稿为虚构内容，方便立刻试用全部功能</li>
        </ul>
      </div>
    </div>
  );
}
