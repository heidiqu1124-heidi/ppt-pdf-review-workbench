import type { Annotation, LoadedProject, Tag } from "../types";

const CIRCLED = [
  "①",
  "②",
  "③",
  "④",
  "⑤",
  "⑥",
  "⑦",
  "⑧",
  "⑨",
  "⑩",
  "⑪",
  "⑫",
  "⑬",
  "⑭",
  "⑮",
  "⑯",
  "⑰",
  "⑱",
  "⑲",
  "⑳",
];

export function circledNumber(n: number): string {
  if (n >= 1 && n <= 20) return CIRCLED[n - 1];
  return String(n);
}

export function uid(prefix = "id"): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function annotationLabel(annotation: Annotation): string {
  if (annotation.kind === "page") return "整页";
  return circledNumber(annotation.number ?? 0);
}

export function tagText(tags: Tag[]): string {
  return tags.join(" · ");
}

export function annotationCount(slides: { annotations: Annotation[] }[]): number {
  return slides.reduce((sum, slide) => sum + slide.annotations.length, 0);
}

export function annotatedSlideCount(slides: { annotations: Annotation[] }[]): number {
  return slides.filter((slide) => slide.annotations.length > 0).length;
}

export function summaryLine(project: LoadedProject | null): string {
  if (!project) return "尚未载入幻灯片";
  const pages = project.slides.length;
  const annotated = annotatedSlideCount(project.slides);
  const notes = annotationCount(project.slides);
  return `共 ${pages} 页 · 已批注 ${annotated} 页 · 共 ${notes} 条意见`;
}

export function naturalCompare(a: string, b: string): number {
  return a.localeCompare(b, "zh-CN", { numeric: true, sensitivity: "base" });
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function stampDate(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}${m}${d}`;
}

export function safeFilename(name: string): string {
  return name.replace(/[\\/:*?"<>|]+/g, "_").trim() || "审阅项目";
}

export function renumberAnnotations(annotations: Annotation[]): Annotation[] {
  let next = 1;
  return annotations.map((item) => {
    if (item.kind === "page") return { ...item, number: null };
    const numbered = { ...item, number: next };
    next += 1;
    return numbered;
  });
}
