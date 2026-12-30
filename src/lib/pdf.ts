import { GlobalWorkerOptions, getDocument } from "pdfjs-dist";

const PDFJS_BASE = "/pdfjs/";

GlobalWorkerOptions.workerSrc = `${PDFJS_BASE}pdf.worker.min.mjs`;

export type RenderedPage = {
  blob: Blob;
  thumbBlob: Blob;
  width: number;
  height: number;
};

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("无法导出画布图像"));
      },
      type,
      quality,
    );
  });
}

async function makeThumb(source: HTMLCanvasElement): Promise<Blob> {
  const maxWidth = 360;
  const scale = Math.min(1, maxWidth / source.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(source.width * scale));
  canvas.height = Math.max(1, Math.round(source.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("无法创建缩略图画布");
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvasToBlob(canvas, "image/jpeg", 0.82);
}

export async function renderPdfPages(
  data: ArrayBuffer,
  onProgress?: (current: number, total: number) => void,
): Promise<RenderedPage[]> {
  const loadingTask = getDocument({
    data: new Uint8Array(data),
    cMapUrl: `${PDFJS_BASE}cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `${PDFJS_BASE}standard_fonts/`,
    wasmUrl: `${PDFJS_BASE}wasm/`,
    iccUrl: `${PDFJS_BASE}iccs/`,
    useSystemFonts: true,
  });

  const pdf = await loadingTask.promise;
  const pages: RenderedPage[] = [];

  try {
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      onProgress?.(pageNumber, pdf.numPages);
      const page = await pdf.getPage(pageNumber);
      const base = page.getViewport({ scale: 1 });
      const targetWidth = 1920;
      const scale = Math.min(2.4, Math.max(1.4, targetWidth / base.width));
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      const context = canvas.getContext("2d", { alpha: false });
      if (!context) throw new Error("无法创建 PDF 渲染画布");
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, viewport }).promise;
      const blob = await canvasToBlob(canvas, "image/jpeg", 0.9);
      const thumbBlob = await makeThumb(canvas);
      pages.push({
        blob,
        thumbBlob,
        width: canvas.width,
        height: canvas.height,
      });
      page.cleanup();
    }
  } finally {
    await loadingTask.destroy();
  }

  return pages;
}

export async function renderImageFile(file: File): Promise<RenderedPage> {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new Error("无法读取图片");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const blob = await canvasToBlob(canvas, "image/jpeg", 0.92);
  const thumbBlob = await makeThumb(canvas);
  return { blob, thumbBlob, width: canvas.width, height: canvas.height };
}

export { canvasToBlob, makeThumb };
