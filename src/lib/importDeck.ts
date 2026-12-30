import type { LoadedSlide } from "../types";
import { naturalCompare, uid } from "./format";
import { renderImageFile, renderPdfPages, type RenderedPage } from "./pdf";

const IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const IMAGE_EXT = /\.(png|jpe?g|webp)$/i;

export function isPdfFile(file: File): boolean {
  return file.type === "application/pdf" || /\.pdf$/i.test(file.name);
}

export function isImageFile(file: File): boolean {
  return IMAGE_TYPES.has(file.type) || IMAGE_EXT.test(file.name);
}

export function classifyFiles(files: File[]): { pdfs: File[]; images: File[]; rejected: File[] } {
  const pdfs: File[] = [];
  const images: File[] = [];
  const rejected: File[] = [];
  for (const file of files) {
    if (isPdfFile(file)) pdfs.push(file);
    else if (isImageFile(file)) images.push(file);
    else rejected.push(file);
  }
  images.sort((a, b) => naturalCompare(a.name, b.name));
  return { pdfs, images, rejected };
}

function toLoadedSlides(pages: RenderedPage[]): LoadedSlide[] {
  return pages.map((page, index) => ({
    id: uid("slide"),
    pageNumber: index + 1,
    width: page.width,
    height: page.height,
    annotations: [],
    imageBlob: page.blob,
    thumbBlob: page.thumbBlob,
    imageUrl: URL.createObjectURL(page.blob),
    thumbUrl: URL.createObjectURL(page.thumbBlob),
  }));
}

export async function slidesFromPdf(
  file: File,
  onProgress?: (current: number, total: number) => void,
): Promise<LoadedSlide[]> {
  const data = await file.arrayBuffer();
  const pages = await renderPdfPages(data, onProgress);
  if (pages.length === 0) throw new Error("这份 PDF 没有可渲染的页面");
  return toLoadedSlides(pages);
}

export async function slidesFromImages(
  files: File[],
  onProgress?: (current: number, total: number) => void,
): Promise<LoadedSlide[]> {
  const pages: RenderedPage[] = [];
  for (let i = 0; i < files.length; i += 1) {
    onProgress?.(i + 1, files.length);
    pages.push(await renderImageFile(files[i]));
  }
  return toLoadedSlides(pages);
}

export function slidesFromRendered(pages: RenderedPage[]): LoadedSlide[] {
  return toLoadedSlides(pages);
}

export function projectNameFromFiles(files: File[]): string {
  if (files.length === 1) {
    return files[0].name.replace(/\.(pdf|png|jpe?g|webp)$/i, "");
  }
  if (files.every(isImageFile)) return "图片幻灯片审阅";
  return "新建审阅项目";
}
