import { useEffect, useRef } from "react";
import { TAGS, TAG_COLORS, type Annotation, type LoadedSlide } from "../types";
import { annotationLabel } from "../lib/format";

type NotesPanelProps = {
  slide: LoadedSlide | null;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onChange: (id: string, patch: Partial<Annotation>) => void;
  onDelete: (id: string) => void;
  onAddPageNote: () => void;
};

export function NotesPanel({
  slide,
  selectedId,
  onSelect,
  onChange,
  onDelete,
  onAddPageNote,
}: NotesPanelProps) {
  const selectedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    selectedRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selectedId]);

  if (!slide) {
    return (
      <aside className="notes-panel">
        <p className="notes-empty">载入幻灯片后，即可在此填写意见。</p>
      </aside>
    );
  }

  return (
    <aside className="notes-panel" data-testid="notes-panel">
      <div className="notes-head">
        <div>
          <p className="eyebrow">本页意见</p>
          <h2>第 {slide.pageNumber} 页</h2>
        </div>
        <button type="button" className="btn small" onClick={onAddPageNote} data-testid="add-page-note">
          整页备注
        </button>
      </div>

      {slide.annotations.length === 0 ? (
        <div className="notes-empty-card">
          <p>在幻灯片上框选或点选，即可添加批注。</p>
          <p>也可以先写一条不画框的整页备注。</p>
        </div>
      ) : (
        <div className="note-list">
          {slide.annotations.map((annotation) => {
            const selected = annotation.id === selectedId;
            return (
              <article
                key={annotation.id}
                ref={selected ? selectedRef : undefined}
                className={`note-card ${selected ? "is-selected" : ""}`}
                onClick={() => onSelect(annotation.id)}
                data-testid={`note-${annotation.id}`}
                data-annotation-kind={annotation.kind}
              >
                <div className="note-card-head">
                  <span className={`note-index ${annotation.kind === "page" ? "is-page" : ""}`}>
                    {annotationLabel(annotation)}
                  </span>
                  <span className="note-kind">
                    {annotation.kind === "box" ? "框选批注" : annotation.kind === "pin" ? "定点批注" : "整页备注"}
                  </span>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label="删除这条批注"
                    onClick={(event) => {
                      event.stopPropagation();
                      onDelete(annotation.id);
                    }}
                  >
                    删除
                  </button>
                </div>
                <div className="tag-row">
                  {TAGS.map((tag) => {
                    const active = annotation.tags.includes(tag);
                    const colors = TAG_COLORS[tag];
                    return (
                      <button
                        type="button"
                        key={tag}
                        className={`tag-pill ${active ? "is-active" : ""}`}
                        style={
                          active
                            ? { background: colors.bg, color: colors.fg, borderColor: colors.border }
                            : undefined
                        }
                        onClick={(event) => {
                          event.stopPropagation();
                          const tags = active
                            ? annotation.tags.filter((item) => item !== tag)
                            : [...annotation.tags, tag];
                          onChange(annotation.id, { tags });
                        }}
                        data-testid={`tag-${tag}`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
                <textarea
                  value={annotation.note}
                  placeholder="写下需要修改的问题或补充说明…"
                  onClick={(event) => event.stopPropagation()}
                  onFocus={() => onSelect(annotation.id)}
                  onChange={(event) => onChange(annotation.id, { note: event.target.value })}
                  onKeyDown={(event) => {
                    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
                      event.currentTarget.blur();
                    }
                  }}
                  data-testid={`note-input-${annotation.kind}`}
                />
                <p className="note-hint">内容会自动保存 · ⌘/Ctrl + Enter 结束编辑</p>
              </article>
            );
          })}
        </div>
      )}
    </aside>
  );
}
