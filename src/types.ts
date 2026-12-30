export const TAGS = ["看不懂", "改文案", "调图表", "删减", "补充"] as const;

export type Tag = (typeof TAGS)[number];

export type AnnotationKind = "box" | "pin" | "page";

export type Annotation = {
  id: string;
  kind: AnnotationKind;
  number: number | null;
  x: number;
  y: number;
  w: number;
  h: number;
  tags: Tag[];
  note: string;
};

export type SlideRecord = {
  id: string;
  pageNumber: number;
  width: number;
  height: number;
  annotations: Annotation[];
};

export type ProjectRecord = {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  currentSlideIndex: number;
  slides: SlideRecord[];
};

export type ProjectMeta = {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  slideCount: number;
  annotatedCount: number;
};

export type LoadedSlide = SlideRecord & {
  imageUrl: string;
  thumbUrl: string;
  imageBlob: Blob;
  thumbBlob: Blob;
};

export type LoadedProject = Omit<ProjectRecord, "slides"> & {
  slides: LoadedSlide[];
};

export type AnnotateMode = "box" | "pin" | "select";

export type SlideFilter = "all" | "annotated";

export const TAG_COLORS: Record<Tag, { bg: string; fg: string; border: string }> = {
  看不懂: { bg: "#FEF3C7", fg: "#B45309", border: "#F59E0B" },
  改文案: { bg: "#DBEAFE", fg: "#1D4ED8", border: "#3B82F6" },
  调图表: { bg: "#EDE9FE", fg: "#6D28D9", border: "#8B5CF6" },
  删减: { bg: "#FEE2E2", fg: "#B91C1C", border: "#EF4444" },
  补充: { bg: "#D1FAE5", fg: "#047857", border: "#10B981" },
};
