import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { AnnotateMode, Annotation, LoadedSlide } from "../types";
import { clamp, circledNumber, uid } from "../lib/format";

type SlideStageProps = {
  slide: LoadedSlide;
  pageCount: number;
  mode: AnnotateMode;
  selectedId: string | null;
  zoom: number;
  onMode: (mode: AnnotateMode) => void;
  onZoom: (zoom: number) => void;
  onSelect: (id: string | null) => void;
  onCreate: (annotation: Annotation) => void;
  onUpdate: (id: string, patch: Partial<Annotation>) => void;
  onPrev: () => void;
  onNext: () => void;
};

type DraftBox = { x: number; y: number; w: number; h: number } | null;

type DragState =
  | { type: "draw"; startX: number; startY: number }
  | { type: "move"; id: string; offsetX: number; offsetY: number }
  | { type: "resize"; id: string; handle: string; start: Annotation }
  | null;

const HANDLES = ["nw", "ne", "sw", "se"] as const;

export function SlideStage({
  slide,
  pageCount,
  mode,
  selectedId,
  zoom,
  onMode,
  onZoom,
  onSelect,
  onCreate,
  onUpdate,
  onPrev,
  onNext,
}: SlideStageProps) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const [fitScale, setFitScale] = useState(1);
  const [draft, setDraft] = useState<DraftBox>(null);
  const dragRef = useRef<DragState>(null);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const update = () => {
      const pad = 48;
      const availW = Math.max(120, frame.clientWidth - pad);
      const availH = Math.max(120, frame.clientHeight - pad);
      setFitScale(Math.min(availW / slide.width, availH / slide.height));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(frame);
    return () => observer.disconnect();
  }, [slide.width, slide.height]);

  const displayScale = fitScale * zoom;
  const displayW = slide.width * displayScale;
  const displayH = slide.height * displayScale;

  const selected = useMemo(
    () => slide.annotations.find((item) => item.id === selectedId) ?? null,
    [slide.annotations, selectedId],
  );

  function pointFromEvent(event: ReactPointerEvent): { x: number; y: number } {
    const overlay = overlayRef.current;
    if (!overlay) return { x: 0, y: 0 };
    const rect = overlay.getBoundingClientRect();
    return {
      x: clamp((event.clientX - rect.left) / rect.width, 0, 1),
      y: clamp((event.clientY - rect.top) / rect.height, 0, 1),
    };
  }

  function hitTest(x: number, y: number): Annotation | null {
    const pins = [...slide.annotations].reverse().filter((item) => item.kind === "pin");
    for (const pin of pins) {
      const dx = (pin.x - x) * displayW;
      const dy = (pin.y - y) * displayH;
      if (Math.hypot(dx, dy) <= 18) return pin;
    }
    const boxes = [...slide.annotations].reverse().filter((item) => item.kind === "box");
    for (const box of boxes) {
      if (x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h) return box;
    }
    return null;
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    const point = pointFromEvent(event);
    const target = event.target as HTMLElement;
    const handle = target.dataset.handle;
    const hit = hitTest(point.x, point.y);

    if (handle && selected?.kind === "box") {
      dragRef.current = { type: "resize", id: selected.id, handle, start: selected };
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }

    if (hit) {
      onSelect(hit.id);
      dragRef.current = {
        type: "move",
        id: hit.id,
        offsetX: point.x - hit.x,
        offsetY: point.y - hit.y,
      };
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }

    onSelect(null);
    if (mode === "box") {
      dragRef.current = { type: "draw", startX: point.x, startY: point.y };
      setDraft({ x: point.x, y: point.y, w: 0, h: 0 });
      event.currentTarget.setPointerCapture(event.pointerId);
    } else if (mode === "pin") {
      const nextNumber =
        slide.annotations.filter((item) => item.kind !== "page").reduce((max, item) => Math.max(max, item.number ?? 0), 0) +
        1;
      onCreate({
        id: uid("ann"),
        kind: "pin",
        number: nextNumber,
        x: point.x,
        y: point.y,
        w: 0,
        h: 0,
        tags: [],
        note: "",
      });
    }
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag) return;
    const point = pointFromEvent(event);

    if (drag.type === "draw") {
      const x = Math.min(drag.startX, point.x);
      const y = Math.min(drag.startY, point.y);
      setDraft({
        x,
        y,
        w: Math.abs(point.x - drag.startX),
        h: Math.abs(point.y - drag.startY),
      });
      return;
    }

    const current = slide.annotations.find((item) => item.id === drag.id);
    if (!current) return;

    if (drag.type === "move") {
      if (current.kind === "pin") {
        onUpdate(current.id, {
          x: clamp(point.x, 0.01, 0.99),
          y: clamp(point.y, 0.01, 0.99),
        });
      } else if (current.kind === "box") {
        onUpdate(current.id, {
          x: clamp(point.x - drag.offsetX, 0, 1 - current.w),
          y: clamp(point.y - drag.offsetY, 0, 1 - current.h),
        });
      }
      return;
    }

    if (drag.type === "resize" && current.kind === "box") {
      let { x, y, w, h } = drag.start;
      const right = x + w;
      const bottom = y + h;
      if (drag.handle.includes("w")) {
        x = clamp(point.x, 0, right - 0.02);
        w = right - x;
      }
      if (drag.handle.includes("e")) {
        w = clamp(point.x - x, 0.02, 1 - x);
      }
      if (drag.handle.includes("n")) {
        y = clamp(point.y, 0, bottom - 0.02);
        h = bottom - y;
      }
      if (drag.handle.includes("s")) {
        h = clamp(point.y - y, 0.02, 1 - y);
      }
      onUpdate(current.id, { x, y, w, h });
    }
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (drag?.type === "draw" && draft) {
      if (draft.w >= 0.015 && draft.h >= 0.015) {
        const nextNumber =
          slide.annotations.filter((item) => item.kind !== "page").reduce((max, item) => Math.max(max, item.number ?? 0), 0) +
          1;
        onCreate({
          id: uid("ann"),
          kind: "box",
          number: nextNumber,
          x: draft.x,
          y: draft.y,
          w: draft.w,
          h: draft.h,
          tags: [],
          note: "",
        });
      }
    }
    setDraft(null);
  }

  return (
    <section className="stage" data-testid="slide-stage">
      <div className="stage-toolbar">
        <div className="mode-group" role="tablist" aria-label="批注方式">
          <button
            type="button"
            className={mode === "box" ? "is-active" : ""}
            onClick={() => onMode("box")}
            data-testid="mode-box"
          >
            框选批注
          </button>
          <button
            type="button"
            className={mode === "pin" ? "is-active" : ""}
            onClick={() => onMode("pin")}
            data-testid="mode-pin"
          >
            定点批注
          </button>
          <button
            type="button"
            className={mode === "select" ? "is-active" : ""}
            onClick={() => onMode("select")}
            data-testid="mode-select"
          >
            选择调整
          </button>
        </div>
        <div className="zoom-group">
          <button type="button" onClick={() => onZoom(clamp(zoom - 0.1, 0.6, 2.2))} aria-label="缩小">
            −
          </button>
          <button type="button" onClick={() => onZoom(1)} data-testid="zoom-fit">
            适应窗口
          </button>
          <button type="button" onClick={() => onZoom(clamp(zoom + 0.1, 0.6, 2.2))} aria-label="放大">
            +
          </button>
        </div>
        <div className="page-nav">
          <button type="button" onClick={onPrev} disabled={slide.pageNumber <= 1} data-testid="prev-slide">
            上一页
          </button>
          <span data-testid="page-indicator">
            第 {slide.pageNumber} / {pageCount} 页
          </span>
          <button type="button" onClick={onNext} disabled={slide.pageNumber >= pageCount} data-testid="next-slide">
            下一页
          </button>
        </div>
      </div>

      <div className="stage-frame" ref={frameRef}>
        <div
          className={`slide-board mode-${mode}`}
          style={{ width: displayW, height: displayH }}
          data-testid="slide-board"
        >
          <img src={slide.imageUrl} alt={`第 ${slide.pageNumber} 页`} draggable={false} />
          <div
            className="slide-overlay"
            ref={overlayRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            data-testid="slide-overlay"
          >
            {slide.annotations.map((annotation) => {
              if (annotation.kind === "page") return null;
              const selectedNow = annotation.id === selectedId;
              if (annotation.kind === "box") {
                return (
                  <div
                    key={annotation.id}
                    className={`anno-box ${selectedNow ? "is-selected" : ""}`}
                    style={{
                      left: `${annotation.x * 100}%`,
                      top: `${annotation.y * 100}%`,
                      width: `${annotation.w * 100}%`,
                      height: `${annotation.h * 100}%`,
                    }}
                    data-testid={`anno-box-${annotation.number}`}
                  >
                    <span className="anno-badge">{circledNumber(annotation.number ?? 0)}</span>
                    {selectedNow
                      ? HANDLES.map((handle) => (
                          <span key={handle} className={`resize-handle ${handle}`} data-handle={handle} />
                        ))
                      : null}
                  </div>
                );
              }
              return (
                <div
                  key={annotation.id}
                  className={`anno-pin ${selectedNow ? "is-selected" : ""}`}
                  style={{ left: `${annotation.x * 100}%`, top: `${annotation.y * 100}%` }}
                  data-testid={`anno-pin-${annotation.number}`}
                >
                  {circledNumber(annotation.number ?? 0)}
                </div>
              );
            })}
            {draft ? (
              <div
                className="anno-box is-draft"
                style={{
                  left: `${draft.x * 100}%`,
                  top: `${draft.y * 100}%`,
                  width: `${draft.w * 100}%`,
                  height: `${draft.h * 100}%`,
                }}
              />
            ) : null}
          </div>
        </div>
      </div>
      <p className="stage-help">
        {mode === "box"
          ? "按住拖拽即可画出红框。点选已有批注后可拖动或拉伸。"
          : mode === "pin"
            ? "单击幻灯片任意位置即可落下标号点。点选后可拖动调整。"
            : "点选红框或标号点后，可拖动调整位置。"}
        {" "}左右方向键可翻页。
      </p>
    </section>
  );
}
