import { jsPDF } from "jspdf";
import JSZip from "jszip";
import type { LoadedProject } from "../types";
import { renderAnnotatedSlideCanvas, renderExportPageCanvas } from "./annotateDraw";
import { canvasToBlob } from "./pdf";
import { downloadBlob, safeFilename, stampDate } from "./format";
import { buildReviewMarkdown } from "./markdown";

export async function copyReviewMarkdown(project: LoadedProject): Promise<string> {
  const markdown = buildReviewMarkdown(project);
  try {
    await navigator.clipboard.writeText(markdown);
  } catch {
    const area = document.createElement("textarea");
    area.value = markdown;
    area.setAttribute("readonly", "true");
    area.style.position = "fixed";
    area.style.left = "-9999px";
    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    area.remove();
  }
  return markdown;
}

export async function exportAnnotatedPdf(
  project: LoadedProject,
  scope: "annotated" | "all",
  onProgress?: (current: number, total: number) => void,
): Promise<void> {
  const slides =
    scope === "all" ? project.slides : project.slides.filter((slide) => slide.annotations.length > 0);
  if (slides.length === 0) {
    throw new Error("还没有可导出的批注页面");
  }

  const canvases: HTMLCanvasElement[] = [];
  for (let i = 0; i < slides.length; i += 1) {
    onProgress?.(i + 1, slides.length);
    const pages = await renderExportPageCanvas(slides[i], project.name);
    canvases.push(...pages);
  }

  const first = canvases[0];
  const pdf = new jsPDF({
    orientation: first.width >= first.height ? "landscape" : "portrait",
    unit: "px",
    format: [first.width, first.height],
    compress: true,
    hotfixes: ["px_scaling"],
  });

  canvases.forEach((canvas, index) => {
    if (index > 0) {
      pdf.addPage([canvas.width, canvas.height], canvas.width >= canvas.height ? "landscape" : "portrait");
    }
    const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
    pdf.addImage(dataUrl, "JPEG", 0, 0, canvas.width, canvas.height);
  });

  const filename = `审阅批注-${safeFilename(project.name)}-${stampDate()}.pdf`;
  pdf.save(filename);
}

export async function exportReviewZip(
  project: LoadedProject,
  onProgress?: (current: number, total: number) => void,
): Promise<void> {
  const slides = project.slides.filter((slide) => slide.annotations.length > 0);
  if (slides.length === 0) {
    throw new Error("还没有可导出的批注页面");
  }

  const zip = new JSZip();
  zip.file("review-summary.md", buildReviewMarkdown(project));

  for (let i = 0; i < slides.length; i += 1) {
    onProgress?.(i + 1, slides.length);
    const canvas = await renderAnnotatedSlideCanvas(slides[i]);
    const blob = await canvasToBlob(canvas, "image/png");
    const page = String(slides[i].pageNumber).padStart(2, "0");
    zip.file(`slide-${page}-annotated.png`, blob);
  }

  const blob = await zip.generateAsync({ type: "blob" });
  downloadBlob(blob, `审阅包-${safeFilename(project.name)}-${stampDate()}.zip`);
}
