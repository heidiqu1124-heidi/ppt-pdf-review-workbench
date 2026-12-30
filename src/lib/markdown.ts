import type { LoadedProject } from "../types";
import { annotatedSlideCount, annotationCount, annotationLabel, tagText } from "./format";

export function buildReviewMarkdown(project: LoadedProject): string {
  const lines: string[] = [];
  lines.push("# PPT 批注审阅清单");
  lines.push("");
  lines.push(`项目：${project.name}`);
  lines.push(
    `共 ${project.slides.length} 页 · 已批注 ${annotatedSlideCount(project.slides)} 页 · 共 ${annotationCount(project.slides)} 条意见`,
  );
  lines.push("");

  const annotated = project.slides.filter((slide) => slide.annotations.length > 0);
  if (annotated.length === 0) {
    lines.push("目前还没有批注。");
    lines.push("");
    return lines.join("\n");
  }

  for (const slide of annotated) {
    lines.push(`## 第 ${slide.pageNumber} 页`);
    lines.push("");
    for (const annotation of slide.annotations) {
      const tags = annotation.tags.length ? tagText(annotation.tags) : "";
      const label =
        annotation.kind === "page"
          ? `[整页${tags ? ` · ${tags}` : ""}]`
          : `[${annotationLabel(annotation)}${tags ? ` ${tags}` : ""}]`;
      const note = annotation.note.trim() || "（尚未填写说明）";
      lines.push(`- ${label} ${note}`);
    }
    lines.push("");
  }

  lines.push("---");
  lines.push("请根据以上意见逐页修订演示文稿，并在回复中标明对应页码与批注编号。");
  lines.push("");
  return lines.join("\n");
}
