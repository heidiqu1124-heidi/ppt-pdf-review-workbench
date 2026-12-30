import { canvasToBlob, makeThumb, type RenderedPage } from "./pdf";

const FONT = '"WenQuanYi Micro Hei", "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif';
const W = 1920;
const H = 1080;

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawFooter(ctx: CanvasRenderingContext2D, page: string, darkLeft = false): void {
  ctx.font = `22px ${FONT}`;
  ctx.fillStyle = darkLeft ? "#CBD5E1" : "#94A3B8";
  ctx.fillText("示例幻灯片 · 仅供批注试用 · 不含真实客户材料", 80, 1032);
  ctx.fillStyle = "#94A3B8";
  ctx.textAlign = "right";
  ctx.fillText(page, 1840, 1032);
  ctx.textAlign = "left";
}

async function finish(canvas: HTMLCanvasElement): Promise<RenderedPage> {
  const blob = await canvasToBlob(canvas, "image/jpeg", 0.92);
  const thumbBlob = await makeThumb(canvas);
  return { blob, thumbBlob, width: canvas.width, height: canvas.height };
}

function createCanvas(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("无法生成示例幻灯片");
  return { canvas, ctx };
}

async function slideCover(): Promise<RenderedPage> {
  const { canvas, ctx } = createCanvas();
  ctx.fillStyle = "#F8FAFC";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#1B365D";
  ctx.fillRect(0, 0, 720, H);
  ctx.fillStyle = "#E11D48";
  ctx.fillRect(720, 0, 12, H);

  ctx.fillStyle = "#F8FAFC";
  ctx.font = `28px ${FONT}`;
  ctx.fillText("INTERNAL BRIEFING", 80, 160);
  ctx.font = `bold 72px ${FONT}`;
  ctx.fillText("市场进入", 80, 320);
  ctx.fillText("策略简报", 80, 410);
  ctx.font = `28px ${FONT}`;
  ctx.fillStyle = "#CBD5E1";
  ctx.fillText("示例讨论稿  ·  2026 年第一季度", 80, 490);

  ctx.fillStyle = "#1B365D";
  ctx.font = `bold 40px ${FONT}`;
  ctx.fillText("本次讨论要点", 820, 180);

  const items = [
    ["01", "增长预测口径", "核对 2025E / 2026E 的定义与假设"],
    ["02", "区域优先级", "比较华东、华南与海外试点的投入节奏"],
    ["03", "下一步行动", "明确负责人、时间表与需要补充的材料"],
  ];
  items.forEach((item, index) => {
    const y = 250 + index * 180;
    ctx.fillStyle = "#FFFFFF";
    roundRect(ctx, 820, y, 980, 150, 18);
    ctx.fill();
    ctx.strokeStyle = "#E2E8F0";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#E11D48";
    ctx.font = `bold 36px ${FONT}`;
    ctx.fillText(item[0], 860, y + 88);
    ctx.fillStyle = "#1B365D";
    ctx.font = `bold 34px ${FONT}`;
    ctx.fillText(item[1], 960, y + 64);
    ctx.fillStyle = "#64748B";
    ctx.font = `26px ${FONT}`;
    ctx.fillText(item[2], 960, y + 108);
  });

  drawFooter(ctx, "01  /  03", true);
  return finish(canvas);
}

async function slideForecast(): Promise<RenderedPage> {
  const { canvas, ctx } = createCanvas();
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#1B365D";
  ctx.fillRect(0, 0, W, 16);
  ctx.font = `bold 48px ${FONT}`;
  ctx.fillText("收入增长预测", 80, 100);
  ctx.fillStyle = "#64748B";
  ctx.font = `26px ${FONT}`;
  ctx.fillText("单位：亿元人民币    示例数据，便于练习框选图表与口径说明", 80, 148);

  const bars = [
    { label: "2024A", value: 12.4, color: "#1B365D" },
    { label: "2025E", value: 15.1, color: "#3B6EA5" },
    { label: "2026E", value: 18.6, color: "#E11D48" },
  ];
  const chartX = 120;
  const chartY = 220;
  const chartW = 980;
  const chartH = 620;
  ctx.strokeStyle = "#E2E8F0";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(chartX, chartY);
  ctx.lineTo(chartX, chartY + chartH);
  ctx.lineTo(chartX + chartW, chartY + chartH);
  ctx.stroke();

  bars.forEach((bar, index) => {
    const barW = 160;
    const gap = 140;
    const x = chartX + 120 + index * (barW + gap);
    const h = (bar.value / 22) * (chartH - 80);
    const y = chartY + chartH - h;
    ctx.fillStyle = bar.color;
    roundRect(ctx, x, y, barW, h, 10);
    ctx.fill();
    ctx.fillStyle = "#1B365D";
    ctx.font = `bold 32px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText(bar.value.toFixed(1), x + barW / 2, y - 18);
    ctx.font = `28px ${FONT}`;
    ctx.fillText(bar.label, x + barW / 2, chartY + chartH + 48);
    ctx.textAlign = "left";
  });

  ctx.fillStyle = "#F8FAFC";
  roundRect(ctx, 1180, 220, 660, 620, 20);
  ctx.fill();
  ctx.fillStyle = "#1B365D";
  ctx.font = `bold 32px ${FONT}`;
  ctx.fillText("关键假设", 1220, 280);
  const notes = [
    "2025E 按已签约订单折算",
    "2026E 含尚未立项的渠道扩张",
    "未计入汇率与原材料波动",
    "华南增速假设高于全国均值",
    "口径说明目前只写在页脚小字",
  ];
  notes.forEach((note, index) => {
    const y = 350 + index * 80;
    ctx.fillStyle = "#E11D48";
    ctx.beginPath();
    ctx.arc(1244, y - 8, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#334155";
    ctx.font = `26px ${FONT}`;
    ctx.fillText(note, 1272, y);
  });

  ctx.fillStyle = "#94A3B8";
  ctx.font = `20px ${FONT}`;
  ctx.fillText("注：2026E 为管理层情景，非正式指引。", 80, 980);
  drawFooter(ctx, "02  /  03");
  return finish(canvas);
}

async function slideActions(): Promise<RenderedPage> {
  const { canvas, ctx } = createCanvas();
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#1B365D";
  ctx.fillRect(0, 0, W, 16);
  ctx.font = `bold 48px ${FONT}`;
  ctx.fillText("下一步行动与分工", 80, 100);
  ctx.fillStyle = "#64748B";
  ctx.font = `26px ${FONT}`;
  ctx.fillText("请在表格、责任人和右侧小图上直接框选或定点批注", 80, 148);

  const headers = ["举措", "负责人", "时间", "需要补充"];
  const rows = [
    ["统一 2026E 口径说明", "策略组", "本周五", "假设清单"],
    ["补一页区域对比图", "分析组", "下周二", "分省数据"],
    ["删减附录重复页", "项目经理", "下周内", "—"],
    ["准备客户问答口径", "客户组", "评审前", "风险提示"],
  ];
  const tableX = 80;
  const tableY = 200;
  const colW = [520, 240, 240, 280];
  const rowH = 88;

  ctx.fillStyle = "#1B365D";
  ctx.fillRect(tableX, tableY, colW.reduce((a, b) => a + b, 0), rowH);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `bold 26px ${FONT}`;
  let x = tableX;
  headers.forEach((header, index) => {
    ctx.fillText(header, x + 24, tableY + 56);
    x += colW[index];
  });

  rows.forEach((row, rowIndex) => {
    const y = tableY + rowH * (rowIndex + 1);
    ctx.fillStyle = rowIndex % 2 === 0 ? "#F8FAFC" : "#FFFFFF";
    ctx.fillRect(tableX, y, colW.reduce((a, b) => a + b, 0), rowH);
    ctx.strokeStyle = "#E2E8F0";
    ctx.strokeRect(tableX, y, colW.reduce((a, b) => a + b, 0), rowH);
    ctx.fillStyle = "#1E293B";
    ctx.font = `26px ${FONT}`;
    let cellX = tableX;
    row.forEach((cell, index) => {
      ctx.fillText(cell, cellX + 24, y + 56);
      cellX += colW[index];
    });
  });

  ctx.fillStyle = "#FFF7ED";
  roundRect(ctx, 1420, 200, 420, 560, 20);
  ctx.fill();
  ctx.fillStyle = "#9A3412";
  ctx.font = `bold 28px ${FONT}`;
  ctx.fillText("区域贡献示意", 1460, 260);
  const mini = [
    { label: "华东", value: 0.42 },
    { label: "华南", value: 0.31 },
    { label: "华北", value: 0.18 },
    { label: "海外", value: 0.09 },
  ];
  mini.forEach((item, index) => {
    const y = 320 + index * 90;
    ctx.fillStyle = "#9A3412";
    ctx.font = `22px ${FONT}`;
    ctx.fillText(item.label, 1460, y);
    ctx.fillStyle = "#FED7AA";
    roundRect(ctx, 1540, y - 22, 250, 28, 8);
    ctx.fill();
    ctx.fillStyle = "#EA580C";
    roundRect(ctx, 1540, y - 22, 250 * item.value, 28, 8);
    ctx.fill();
    ctx.fillStyle = "#9A3412";
    ctx.font = `20px ${FONT}`;
    ctx.fillText(`${Math.round(item.value * 100)}%`, 1460, y + 32);
  });

  ctx.fillStyle = "#64748B";
  ctx.font = `22px ${FONT}`;
  ctx.fillText("右侧图例字号偏小，适合练习「调图表」。", 1420, 800);
  drawFooter(ctx, "03  /  03");
  return finish(canvas);
}

export async function buildDemoDeck(): Promise<RenderedPage[]> {
  return [await slideCover(), await slideForecast(), await slideActions()];
}
