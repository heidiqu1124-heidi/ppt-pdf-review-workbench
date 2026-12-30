import type { LoadedProject, LoadedSlide, ProjectMeta, ProjectRecord, SlideRecord } from "../types";
import { annotatedSlideCount } from "./format";

const DB_NAME = "ppt-review-workbench";
const DB_VERSION = 1;
const PROJECTS = "projects";
const IMAGES = "images";
const ACTIVE_KEY = "ppt-review-active-project";

type ImageRecord = {
  key: string;
  imageBlob: Blob;
  thumbBlob: Blob;
};

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(PROJECTS)) {
        db.createObjectStore(PROJECTS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(IMAGES)) {
        db.createObjectStore(IMAGES, { keyPath: "key" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("无法打开本地存储"));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("本地存储写入失败"));
    tx.onabort = () => reject(tx.error ?? new Error("本地存储已中止"));
  });
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("本地存储读取失败"));
  });
}

function imageKey(projectId: string, slideId: string): string {
  return `${projectId}:${slideId}`;
}

export function getActiveProjectId(): string | null {
  return localStorage.getItem(ACTIVE_KEY);
}

export function setActiveProjectId(id: string | null): void {
  if (id) localStorage.setItem(ACTIVE_KEY, id);
  else localStorage.removeItem(ACTIVE_KEY);
}

export async function listProjects(): Promise<ProjectMeta[]> {
  const db = await openDb();
  const tx = db.transaction(PROJECTS, "readonly");
  const records = await requestToPromise(tx.objectStore(PROJECTS).getAll() as IDBRequest<ProjectRecord[]>);
  await txDone(tx);
  return records
    .map((record) => ({
      id: record.id,
      name: record.name,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      slideCount: record.slides.length,
      annotatedCount: annotatedSlideCount(record.slides),
    }))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveProject(project: LoadedProject): Promise<void> {
  const db = await openDb();
  const record: ProjectRecord = {
    id: project.id,
    name: project.name,
    createdAt: project.createdAt,
    updatedAt: Date.now(),
    currentSlideIndex: project.currentSlideIndex,
    slides: project.slides.map(
      (slide): SlideRecord => ({
        id: slide.id,
        pageNumber: slide.pageNumber,
        width: slide.width,
        height: slide.height,
        annotations: slide.annotations,
      }),
    ),
  };

  const tx = db.transaction([PROJECTS, IMAGES], "readwrite");
  tx.objectStore(PROJECTS).put(record);
  for (const slide of project.slides) {
    const payload: ImageRecord = {
      key: imageKey(project.id, slide.id),
      imageBlob: slide.imageBlob,
      thumbBlob: slide.thumbBlob,
    };
    tx.objectStore(IMAGES).put(payload);
  }
  await txDone(tx);
}

export async function loadProject(id: string): Promise<LoadedProject | null> {
  const db = await openDb();
  const tx = db.transaction([PROJECTS, IMAGES], "readonly");
  const record = await requestToPromise(tx.objectStore(PROJECTS).get(id) as IDBRequest<ProjectRecord | undefined>);
  if (!record) {
    await txDone(tx);
    return null;
  }

  const slides: LoadedSlide[] = [];
  for (const slide of record.slides) {
    const image = await requestToPromise(
      tx.objectStore(IMAGES).get(imageKey(id, slide.id)) as IDBRequest<ImageRecord | undefined>,
    );
    if (!image) continue;
    slides.push({
      ...slide,
      imageBlob: image.imageBlob,
      thumbBlob: image.thumbBlob,
      imageUrl: URL.createObjectURL(image.imageBlob),
      thumbUrl: URL.createObjectURL(image.thumbBlob),
    });
  }
  await txDone(tx);

  return {
    id: record.id,
    name: record.name,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    currentSlideIndex: Math.min(record.currentSlideIndex, Math.max(0, slides.length - 1)),
    slides,
  };
}

export async function deleteProject(id: string): Promise<void> {
  const db = await openDb();
  const readTx = db.transaction(PROJECTS, "readonly");
  const record = await requestToPromise(readTx.objectStore(PROJECTS).get(id) as IDBRequest<ProjectRecord | undefined>);
  await txDone(readTx);

  const tx = db.transaction([PROJECTS, IMAGES], "readwrite");
  tx.objectStore(PROJECTS).delete(id);
  if (record) {
    for (const slide of record.slides) {
      tx.objectStore(IMAGES).delete(imageKey(id, slide.id));
    }
  }
  await txDone(tx);
}

export function revokeProjectUrls(project: LoadedProject | null): void {
  if (!project) return;
  for (const slide of project.slides) {
    URL.revokeObjectURL(slide.imageUrl);
    URL.revokeObjectURL(slide.thumbUrl);
  }
}
