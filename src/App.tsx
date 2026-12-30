import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EmptyState } from "./components/EmptyState";
import { ExportDialog } from "./components/ExportDialog";
import { HeaderBar } from "./components/HeaderBar";
import { NotesPanel } from "./components/NotesPanel";
import { SlideSidebar } from "./components/SlideSidebar";
import { SlideStage } from "./components/SlideStage";
import { buildDemoDeck } from "./lib/demoSlides";
import { copyReviewMarkdown, exportAnnotatedPdf, exportReviewZip } from "./lib/exportReview";
import { renumberAnnotations, summaryLine, uid } from "./lib/format";
import {
  classifyFiles,
  projectNameFromFiles,
  slidesFromImages,
  slidesFromPdf,
  slidesFromRendered,
} from "./lib/importDeck";
import { createProject } from "./lib/projectFactory";
import {
  deleteProject,
  getActiveProjectId,
  listProjects,
  loadProject,
  revokeProjectUrls,
  saveProject,
  setActiveProjectId,
} from "./lib/storage";
import type {
  AnnotateMode,
  Annotation,
  LoadedProject,
  LoadedSlide,
  ProjectMeta,
  SlideFilter,
} from "./types";
import "./index.css";

export default function App() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const saveTimer = useRef<number | null>(null);
  const projectRef = useRef<LoadedProject | null>(null);

  const [projects, setProjects] = useState<ProjectMeta[]>([]);
  const [project, setProject] = useState<LoadedProject | null>(null);
  const [mode, setMode] = useState<AnnotateMode>("box");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<SlideFilter>("all");
  const [zoom, setZoom] = useState(1);
  const [dragging, setDragging] = useState(false);
  const [busyText, setBusyText] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [ready, setReady] = useState(false);

  const currentSlide = project?.slides[project.currentSlideIndex] ?? null;

  useEffect(() => {
    projectRef.current = project;
  }, [project]);

  const refreshProjectList = useCallback(async () => {
    setProjects(await listProjects());
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast((current) => (current === message ? null : current)), 2400);
  }, []);

  const persist = useCallback(
    async (next: LoadedProject) => {
      setSaveState("saving");
      try {
        await saveProject(next);
        setActiveProjectId(next.id);
        setSaveState("saved");
        await refreshProjectList();
      } catch (error) {
        console.error(error);
        showToast("保存失败，请检查浏览器存储空间");
        setSaveState("idle");
      }
    },
    [refreshProjectList, showToast],
  );

  const scheduleSave = useCallback(
    (next: LoadedProject) => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
      saveTimer.current = window.setTimeout(() => {
        void persist(next);
      }, 280);
    },
    [persist],
  );

  const replaceProject = useCallback(
    async (next: LoadedProject | null) => {
      const previous = projectRef.current;
      projectRef.current = next;
      setProject(next);
      setSelectedId(null);
      setZoom(1);
      setFilter("all");
      if (next) {
        setActiveProjectId(next.id);
        await persist(next);
      } else {
        setActiveProjectId(null);
      }
      if (previous && previous.id !== next?.id) revokeProjectUrls(previous);
    },
    [persist],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await listProjects();
        if (cancelled) return;
        setProjects(list);
        const activeId = getActiveProjectId() ?? list[0]?.id ?? null;
        if (activeId) {
          const loaded = await loadProject(activeId);
          if (!cancelled && loaded) {
            setProject(loaded);
            setActiveProjectId(loaded.id);
            setSaveState("saved");
          }
        }
      } catch (error) {
        console.error(error);
        showToast("无法读取本地审阅记录");
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [showToast]);

  useEffect(() => {
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
      revokeProjectUrls(projectRef.current);
    };
  }, []);

  const updateProject = useCallback(
    (updater: (current: LoadedProject) => LoadedProject) => {
      setProject((current) => {
        if (!current) return current;
        const next = updater(current);
        projectRef.current = next;
        scheduleSave(next);
        return next;
      });
    },
    [scheduleSave],
  );

  const updateCurrentSlide = useCallback(
    (updater: (slide: LoadedSlide) => LoadedSlide) => {
      updateProject((current) => ({
        ...current,
        slides: current.slides.map((slide, index) =>
          index === current.currentSlideIndex ? updater(slide) : slide,
        ),
      }));
    },
    [updateProject],
  );

  const openProject = useCallback(
    async (id: string) => {
      if (projectRef.current?.id === id) return;
      setBusyText("正在打开审阅项目…");
      try {
        const loaded = await loadProject(id);
        if (!loaded) {
          showToast("找不到这个审阅项目");
          return;
        }
        await replaceProject(loaded);
      } finally {
        setBusyText(null);
      }
    },
    [replaceProject, showToast],
  );

  const ingestSlides = useCallback(
    async (name: string, slides: LoadedSlide[]) => {
      const current = projectRef.current;
      if (current && current.slides.length === 0) {
        const next = { ...current, name, slides, currentSlideIndex: 0, updatedAt: Date.now() };
        await replaceProject(next);
        return;
      }
      if (current && current.slides.length > 0) {
        const replace = window.confirm(
          `当前项目「${current.name}」已有幻灯片。\n确定：替换当前项目\n取消：新建一个审阅项目`,
        );
        if (replace) {
          revokeProjectUrls(current);
          const next = { ...current, name, slides, currentSlideIndex: 0, updatedAt: Date.now() };
          await replaceProject(next);
          return;
        }
      }
      await replaceProject(createProject(name, slides));
    },
    [replaceProject],
  );

  const handleFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      if (files.length === 0) return;
      const { pdfs, images, rejected } = classifyFiles(files);
      if (rejected.length > 0 && pdfs.length === 0 && images.length === 0) {
        showToast("请导入 PDF，或 PNG / JPG / WEBP 幻灯片图片");
        return;
      }
      try {
        if (pdfs.length > 0) {
          const file = pdfs[0];
          setBusyText(`正在渲染 ${file.name}…`);
          const slides = await slidesFromPdf(file, (current, total) => {
            setBusyText(`正在渲染 PDF：第 ${current} / ${total} 页`);
          });
          await ingestSlides(projectNameFromFiles([file]), slides);
          showToast(`已载入 ${slides.length} 页 PDF`);
        } else {
          setBusyText("正在读取幻灯片图片…");
          const slides = await slidesFromImages(images, (current, total) => {
            setBusyText(`正在读取图片：${current} / ${total}`);
          });
          await ingestSlides(projectNameFromFiles(images), slides);
          showToast(`已按文件名载入 ${slides.length} 张幻灯片`);
        }
      } catch (error) {
        console.error(error);
        showToast(error instanceof Error ? error.message : "导入失败，请换一份文件再试");
      } finally {
        setBusyText(null);
      }
    },
    [ingestSlides, showToast],
  );

  const loadDemo = useCallback(async () => {
    setBusyText("正在生成示例幻灯片…");
    try {
      const pages = await buildDemoDeck();
      await ingestSlides("示例幻灯片", slidesFromRendered(pages));
      showToast("已加载 3 页示例幻灯片");
    } catch (error) {
      console.error(error);
      showToast("示例幻灯片生成失败");
    } finally {
      setBusyText(null);
    }
  }, [ingestSlides, showToast]);

  const goTo = useCallback(
    (index: number) => {
      updateProject((current) => ({
        ...current,
        currentSlideIndex: Math.min(Math.max(index, 0), current.slides.length - 1),
      }));
      setSelectedId(null);
    },
    [updateProject],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target && (target.tagName === "TEXTAREA" || target.tagName === "INPUT" || target.tagName === "SELECT");
      if (typing) return;
      if (!projectRef.current) return;
      if (event.key === "ArrowRight") {
        event.preventDefault();
        goTo(projectRef.current.currentSlideIndex + 1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        goTo(projectRef.current.currentSlideIndex - 1);
      } else if ((event.key === "Delete" || event.key === "Backspace") && selectedId) {
        event.preventDefault();
        updateCurrentSlide((slide) => ({
          ...slide,
          annotations: renumberAnnotations(slide.annotations.filter((item) => item.id !== selectedId)),
        }));
        setSelectedId(null);
      } else if (event.key === "Escape") {
        setSelectedId(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goTo, selectedId, updateCurrentSlide]);

  const summary = useMemo(() => summaryLine(project), [project]);

  async function handleCopy() {
    if (!project) return;
    await copyReviewMarkdown(project);
    showToast("汇总清单已复制，可直接粘贴给助手");
  }

  async function handleExportPdf(scope: "annotated" | "all") {
    if (!project) return;
    setBusyText("正在生成审阅 PDF…");
    try {
      await exportAnnotatedPdf(project, scope, (current, total) => {
        setBusyText(`正在绘制审阅 PDF：${current} / ${total}`);
      });
      showToast("审阅 PDF 已开始下载");
      setExportOpen(false);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "导出 PDF 失败");
    } finally {
      setBusyText(null);
    }
  }

  async function handleExportZip() {
    if (!project) return;
    setBusyText("正在打包审阅 ZIP…");
    try {
      await exportReviewZip(project, (current, total) => {
        setBusyText(`正在导出批注截图：${current} / ${total}`);
      });
      showToast("ZIP 审阅包已开始下载");
      setExportOpen(false);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "导出 ZIP 失败");
    } finally {
      setBusyText(null);
    }
  }

  function addPageNote() {
    if (!currentSlide) return;
    const existing = currentSlide.annotations.find((item) => item.kind === "page");
    if (existing) {
      setSelectedId(existing.id);
      return;
    }
    const annotation: Annotation = {
      id: uid("ann"),
      kind: "page",
      number: null,
      x: 0,
      y: 0,
      w: 0,
      h: 0,
      tags: [],
      note: "",
    };
    updateCurrentSlide((slide) => ({ ...slide, annotations: [...slide.annotations, annotation] }));
    setSelectedId(annotation.id);
  }

  if (!ready) {
    return <div className="boot-screen">正在打开审阅工作台…</div>;
  }

  return (
    <div
      className="app-shell"
      onDragEnter={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        if (event.currentTarget.contains(event.relatedTarget as Node)) return;
        setDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        void handleFiles(event.dataTransfer.files);
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        hidden
        multiple
        accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp"
        onChange={(event) => {
          if (event.target.files) void handleFiles(event.target.files);
          event.target.value = "";
        }}
        data-testid="file-input"
      />

      <HeaderBar
        projectName={project?.name ?? null}
        summary={summary}
        saveState={saveState}
        projects={projects}
        activeId={project?.id ?? null}
        onPickFiles={() => fileInputRef.current?.click()}
        onLoadDemo={() => void loadDemo()}
        onCopy={() => void handleCopy()}
        onOpenExport={() => setExportOpen(true)}
        onSwitchProject={(id) => void openProject(id)}
        onRename={() => {
          if (!project) return;
          const name = window.prompt("请输入新的项目名称", project.name);
          if (name && name.trim()) {
            updateProject((current) => ({ ...current, name: name.trim() }));
          }
        }}
        onDeleteProject={() => {
          if (!project) return;
          if (!window.confirm(`确定删除审阅项目「${project.name}」吗？此操作无法恢复。`)) return;
          void (async () => {
            await deleteProject(project.id);
            revokeProjectUrls(project);
            const list = await listProjects();
            setProjects(list);
            if (list[0]) {
              const loaded = await loadProject(list[0].id);
              setProject(loaded);
              setActiveProjectId(loaded?.id ?? null);
            } else {
              setProject(null);
              setActiveProjectId(null);
            }
          })();
        }}
        onNewProject={() => {
          void replaceProject(createProject("未命名审阅", []));
        }}
      />

      {!project || project.slides.length === 0 ? (
        <EmptyState
          dragging={dragging}
          onPickFiles={() => fileInputRef.current?.click()}
          onLoadDemo={() => void loadDemo()}
        />
      ) : (
        <div className="workspace">
          <SlideSidebar
            slides={project.slides}
            currentIndex={project.currentSlideIndex}
            filter={filter}
            onFilter={setFilter}
            onSelect={goTo}
          />
          {currentSlide ? (
            <SlideStage
              slide={currentSlide}
              pageCount={project.slides.length}
              mode={mode}
              selectedId={selectedId}
              zoom={zoom}
              onMode={setMode}
              onZoom={setZoom}
              onSelect={setSelectedId}
              onCreate={(annotation) => {
                updateCurrentSlide((slide) => ({
                  ...slide,
                  annotations: [...slide.annotations, annotation],
                }));
                setSelectedId(annotation.id);
              }}
              onUpdate={(id, patch) => {
                updateCurrentSlide((slide) => ({
                  ...slide,
                  annotations: slide.annotations.map((item) => (item.id === id ? { ...item, ...patch } : item)),
                }));
              }}
              onPrev={() => goTo(project.currentSlideIndex - 1)}
              onNext={() => goTo(project.currentSlideIndex + 1)}
            />
          ) : null}
          <NotesPanel
            slide={currentSlide}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onChange={(id, patch) => {
              updateCurrentSlide((slide) => ({
                ...slide,
                annotations: slide.annotations.map((item) => (item.id === id ? { ...item, ...patch } : item)),
              }));
            }}
            onDelete={(id) => {
              updateCurrentSlide((slide) => ({
                ...slide,
                annotations: renumberAnnotations(slide.annotations.filter((item) => item.id !== id)),
              }));
              setSelectedId((current) => (current === id ? null : current));
            }}
            onAddPageNote={addPageNote}
          />
        </div>
      )}

      {dragging && project && project.slides.length > 0 ? (
        <div className="drop-mask">松开即可导入新的 PDF 或幻灯片图片</div>
      ) : null}

      <ExportDialog
        open={exportOpen}
        busy={Boolean(busyText)}
        onClose={() => setExportOpen(false)}
        onCopy={() => void handleCopy()}
        onExportPdf={(scope) => void handleExportPdf(scope)}
        onExportZip={() => void handleExportZip()}
      />

      {busyText ? (
        <div className="busy-mask" data-testid="busy-mask">
          <div className="busy-card">{busyText}</div>
        </div>
      ) : null}

      {toast ? (
        <div className="toast" data-testid="toast">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
