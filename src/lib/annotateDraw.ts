import type { Annotation, LoadedSlide } from "../types";
import { annotationLabel, tagText } from "./format";

const FONT = '"WenQuanYi Micro Hei", "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif';
const CORAL = "#E11D48";

export function drawAnnotations(
  ctx: CanvasRenderingContext2D,
  annotations: Annotation[],
  width: number,
  height: number,
  selectedId?: string | null,
): void {
  for (const annotation of annotations) {
    if (annotation.kind === "page") continue;
    const selected = annotation.id === selectedId;
    if (annotation.kind === "box") {
      const x = annotation.x * width;
      const y = annotation.y * height;
      const w = annotation.w * width;
      const h = annotation.h * height;
      ctx.save();
      ctx.strokeStyle = CORAL;
      ctx.lineWidth = selected ? 6 : 4;
      ctx.fillStyle = "rgba(225, 29, 72, 0.10)";
      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x, y, w, h);
      drawBadge(ctx, annotationLabel(annotation), x, y, selected);
      ctx.restore();
    } else {
      const x = annotation.x * width;
      const y = annotation.y * height;
      drawPin(ctx, annotationLabel(annotation), x, y, selected);
    }
  }
}

function drawBadge(
  ctx: CanvasRenderingContext2D,
  label: string,
  x: number,
  y: number,
  selected: boolean,
): void {
  const size = 36;
  const bx = x - 6;
  const by = y - 6;
  ctx.beginPath();
  ctx.fillStyle = selected ? "#9F1239" : CORAL;
  ctx.arc(bx + size / 2, by + size / 2, size / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `bold 20px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, bx + size / 2, by + size / 2 + 1);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
}

function drawPin(
  ctx: CanvasRenderingContext2D,
  label: string,
  x: number,
  y: number,
  selected: boolean,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.fillStyle = selected ? "#9F1239" : CORAL;
  ctx.arc(x, y, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#FFFFFF";
  ctx.stroke();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `bold 20px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x, y + 1);
  ctx.restore();
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  const paragraphs = text.split(/\n/);
  for (const paragraph of paragraphs) {
    if (!paragraph) {
      lines.push("");
      continue;
    }
    let current = "";
    for (const char of paragraph) {
      const next = current + char;
      if (ctx.measureText(next).width > maxWidth && current) {
        lines.push(current);
        current = char;
      } else {
        current = next;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

export async function renderAnnotatedSlideCanvas(slide: LoadedSlide): Promise<HTMLCanvasElement> {
  const image = await loadImage(slide.imageUrl);
  const canvas = document.createElement("canvas");
  canvas.width = slide.width;
  canvas.height = slide.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("无法绘制批注幻灯片");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  drawAnnotations(ctx, slide.annotations, canvas.width, canvas.height);
  return canvas;
}

export async function renderExportPageCanvas(
  slide: LoadedSlide,
  projectName: string,
): Promise<HTMLCanvasElement[]> {
  const annotated = await renderAnnotatedSlideCanvas(slide);
  const pageWidth = 1920;
  const slideHeight = Math.round((annotated.height / annotated.width) * pageWidth);
  const comments = slide.annotations;
  const pages: HTMLCanvasElement[] = [];

  const commentBlocks = comments.map((annotation) => {
    const tags = annotation.tags.length ? ` · ${tagText(annotation.tags)}` : "";
    const title = `[${annotationLabel(annotation)}${tags}]`;
    const body = annotation.note.trim() || "（尚未填写说明）";
    return { title, body };
  });

  const measure = document.createElement("canvas").getContext("2d");
  if (!measure) throw new Error("无法测量批注摘要高度");
  let commentsHeight = 88;
  for (const block of commentBlocks) {
    measure.font = `bold 24px ${FONT}`;
    const titleLines = wrapText(measure, block.title, pageWidth - 120);
    measure.font = `24px ${FONT}`;
    const bodyLines = wrapText(measure, block.body, pageWidth - 120);
    commentsHeight += titleLines.length * 32 + bodyLines.length * 32 + 28;
  }
  if (commentBlocks.length === 0) commentsHeight += 40;

  const first = document.createElement("canvas");
  first.width = pageWidth;
  const maxFirstHeight = 2600;
  first.height = Math.min(maxFirstHeight, Math.max(slideHeight + 280, slideHeight + commentsHeight + 72));
  const ctx = first.getContext("2d");
  if (!ctx) throw new Error("无法生成审阅页");

  paintExportBackground(ctx, first.width, first.height);
  ctx.drawImage(annotated, 40, 40, pageWidth - 80, slideHeight - 20);

  let y = slideHeight + 36;
  ctx.fillStyle = "#1B365D";
  ctx.font = `bold 32px ${FONT}`;
  ctx.fillText(`第 ${slide.pageNumber} 页 · 批注摘要`, 56, y);
  ctx.fillStyle = "#64748B";
  ctx.font = `22px ${FONT}`;
  ctx.fillText(projectName, 56, y + 36);
  y += 72;

  const leftover: { title: string; body: string }[] = [];
  for (const block of commentBlocks) {
    ctx.font = `bold 24px ${FONT}`;
    const titleLines = wrapText(ctx, block.title, pageWidth - 120);
    ctx.font = `24px ${FONT}`;
    const bodyLines = wrapText(ctx, block.body, pageWidth - 120);
    const needed = titleLines.length * 32 + bodyLines.length * 32 + 28;
    if (leftover.length > 0 || y + needed > first.height - 40) {
      leftover.push(block);
      continue;
    }
    ctx.fillStyle = "#E11D48";
    ctx.font = `bold 24px ${FONT}`;
    for (const line of titleLines) {
      ctx.fillText(line, 56, y);
      y += 32;
    }
    ctx.fillStyle = "#1E293B";
    ctx.font = `24px ${FONT}`;
    for (const line of bodyLines) {
      ctx.fillText(line, 56, y);
      y += 32;
    }
    y += 16;
  }

  if (commentBlocks.length === 0) {
    ctx.fillStyle = "#64748B";
    ctx.font = `24px ${FONT}`;
    ctx.fillText("本页暂无批注。", 56, y);
  }

  pages.push(first);

  if (leftover.length > 0) {
    pages.push(...renderCommentContinuation(slide.pageNumber, projectName, leftover));
  }

  return pages;
}

function paintExportBackground(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  ctx.fillStyle = "#F6F7F9";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(24, 24, width - 48, height - 48);
}

function renderCommentContinuation(
  pageNumber: number,
  projectName: string,
  blocks: { title: string; body: string }[],
): HTMLCanvasElement[] {
  const pages: HTMLCanvasElement[] = [];
  let index = 0;
  while (index < blocks.length) {
    const canvas = document.createElement("canvas");
    canvas.width = 1920;
    canvas.height = 1080;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("无法生成批注续页");
    paintExportBackground(ctx, canvas.width, canvas.height);
    ctx.fillStyle = "#1B365D";
    ctx.font = `bold 36px ${FONT}`;
    ctx.fillText(`第 ${pageNumber} 页 · 批注摘要（续）`, 64, 90);
    ctx.fillStyle = "#64748B";
    ctx.font = `22px ${FONT}`;
    ctx.fillText(projectName, 64, 130);

    let y = 190;
    while (index < blocks.length) {
      const block = blocks[index];
      ctx.font = `bold 26px ${FONT}`;
      const titleLines = wrapText(ctx, block.title, 1760);
      ctx.font = `26px ${FONT}`;
      const bodyLines = wrapText(ctx, block.body, 1760);
      const needed = titleLines.length * 36 + bodyLines.length * 36 + 28;
      if (y + needed > 1020) break;
      ctx.fillStyle = "#E11D48";
      ctx.font = `bold 26px ${FONT}`;
      for (const line of titleLines) {
        ctx.fillText(line, 64, y);
        y += 36;
      }
      ctx.fillStyle = "#1E293B";
      ctx.font = `26px ${FONT}`;
      for (const line of bodyLines) {
        ctx.fillText(line, 64, y);
        y += 36;
      }
      y += 20;
      index += 1;
    }
    pages.push(canvas);
  }
  return pages;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("无法读取幻灯片图像"));
    image.src = url;
  });
}
