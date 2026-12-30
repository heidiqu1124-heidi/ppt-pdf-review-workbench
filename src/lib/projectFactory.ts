import type { LoadedProject, LoadedSlide } from "../types";
import { uid } from "./format";

export function createProject(name: string, slides: LoadedSlide[]): LoadedProject {
  const now = Date.now();
  return {
    id: uid("proj"),
    name,
    createdAt: now,
    updatedAt: now,
    currentSlideIndex: 0,
    slides,
  };
}
