import type { LoadedSlide, SlideFilter } from "../types";

type SlideSidebarProps = {
  slides: LoadedSlide[];
  currentIndex: number;
  filter: SlideFilter;
  onFilter: (filter: SlideFilter) => void;
  onSelect: (index: number) => void;
};

export function SlideSidebar({ slides, currentIndex, filter, onFilter, onSelect }: SlideSidebarProps) {
  const visible = slides
    .map((slide, index) => ({ slide, index }))
    .filter(({ slide }) => (filter === "annotated" ? slide.annotations.length > 0 : true));

  return (
    <aside className="sidebar" data-testid="slide-sidebar">
      <div className="sidebar-head">
        <h2>幻灯片</h2>
        <div className="filter-toggle" role="tablist" aria-label="页面筛选">
          <button
            type="button"
            className={filter === "all" ? "is-active" : ""}
            onClick={() => onFilter("all")}
            data-testid="filter-all"
          >
            全部页面
          </button>
          <button
            type="button"
            className={filter === "annotated" ? "is-active" : ""}
            onClick={() => onFilter("annotated")}
            data-testid="filter-annotated"
          >
            仅有批注
          </button>
        </div>
      </div>
      <div className="thumb-list">
        {visible.length === 0 ? (
          <p className="sidebar-empty">还没有带批注的页面。</p>
        ) : (
          visible.map(({ slide, index }) => (
            <button
              type="button"
              key={slide.id}
              className={`thumb-card ${index === currentIndex ? "is-active" : ""}`}
              onClick={() => onSelect(index)}
              data-testid={`thumb-${slide.pageNumber}`}
            >
              <div className="thumb-frame">
                <img src={slide.thumbUrl} alt={`第 ${slide.pageNumber} 页缩略图`} />
              </div>
              <div className="thumb-meta">
                <span className="thumb-page">P{slide.pageNumber}</span>
                {slide.annotations.length > 0 ? (
                  <span className="thumb-badge">{slide.annotations.length} 条批注</span>
                ) : (
                  <span className="thumb-muted">未批注</span>
                )}
              </div>
            </button>
          ))
        )}
      </div>
    </aside>
  );
}
