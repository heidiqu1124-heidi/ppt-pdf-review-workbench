import type { ProjectMeta } from "../types";

type HeaderBarProps = {
  projectName: string | null;
  summary: string;
  saveState: "idle" | "saving" | "saved";
  projects: ProjectMeta[];
  activeId: string | null;
  onPickFiles: () => void;
  onLoadDemo: () => void;
  onCopy: () => void;
  onOpenExport: () => void;
  onSwitchProject: (id: string) => void;
  onRename: () => void;
  onDeleteProject: () => void;
  onNewProject: () => void;
};

export function HeaderBar({
  projectName,
  summary,
  saveState,
  projects,
  activeId,
  onPickFiles,
  onLoadDemo,
  onCopy,
  onOpenExport,
  onSwitchProject,
  onRename,
  onDeleteProject,
  onNewProject,
}: HeaderBarProps) {
  return (
    <header className="topbar">
      <div className="brand">
        <span className="brand-mark" aria-hidden="true" />
        <div>
          <strong>PPT 批注审阅工作台</strong>
          <p>{summary}</p>
        </div>
      </div>

      <div className="project-switch">
        <label>
          审阅项目
          <select
            value={activeId ?? ""}
            onChange={(event) => {
              if (event.target.value) onSwitchProject(event.target.value);
            }}
            data-testid="project-select"
          >
            <option value="">{projects.length ? "选择项目" : "尚无项目"}</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name} · {project.slideCount} 页
              </option>
            ))}
          </select>
        </label>
        {projectName ? (
          <button type="button" className="text-btn" onClick={onRename}>
            重命名
          </button>
        ) : null}
        <button type="button" className="text-btn" onClick={onNewProject}>
          新建
        </button>
        {activeId ? (
          <button type="button" className="text-btn danger" onClick={onDeleteProject}>
            删除
          </button>
        ) : null}
      </div>

      <div className="top-actions">
        <span className="save-state" data-testid="save-state">
          {saveState === "saving" ? "正在保存…" : saveState === "saved" ? "已保存到本机" : "本地审阅"}
        </span>
        <button type="button" className="btn ghost" onClick={onLoadDemo} data-testid="header-demo">
          加载示例幻灯片
        </button>
        <button type="button" className="btn ghost" onClick={onPickFiles} data-testid="header-import">
          导入幻灯片
        </button>
        <button type="button" className="btn ghost" onClick={onCopy} disabled={!projectName} data-testid="header-copy">
          复制汇总清单
        </button>
        <button
          type="button"
          className="btn primary"
          onClick={onOpenExport}
          disabled={!projectName}
          data-testid="header-export"
        >
          导出审阅包
        </button>
      </div>
    </header>
  );
}
