import { CATEGORY_LABEL, formatAwardDate } from "./labels";
import type { HonorCategory } from "./api";

export type CertificateInput = {
  studentName: string;
  title: string;
  category: HonorCategory;
  awardedOn: string;
  teacherName: string;
};

const W = 1600;
const H = 1131; // A4 landscape ratio
const FONT = '"IBM Plex Sans Arabic", "Segoe UI", Tahoma, sans-serif';

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

/** Draws the certificate on a canvas (no server, no library) and returns it as a PNG. */
export async function renderCertificate(c: CertificateInput): Promise<Blob> {
  try {
    await Promise.all([document.fonts.load(`700 60px ${FONT}`), document.fonts.load(`400 30px ${FONT}`)]);
  } catch {
    /* the fallback font is used */
  }
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.direction = "rtl";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // paper
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);
  const band = ctx.createLinearGradient(0, 0, W, 0);
  band.addColorStop(0, "#2f4fb0");
  band.addColorStop(1, "#4565d6");
  ctx.fillStyle = band;
  ctx.fillRect(0, 0, W, 26);
  ctx.fillRect(0, H - 26, W, 26);

  // frame
  ctx.strokeStyle = "#2f4fb0";
  ctx.lineWidth = 6;
  ctx.strokeRect(70, 70, W - 140, H - 140);
  ctx.strokeStyle = "#f5b83d";
  ctx.lineWidth = 2;
  ctx.strokeRect(90, 90, W - 180, H - 180);

  // brand
  ctx.fillStyle = "#2f4fb0";
  ctx.font = `700 44px ${FONT}`;
  ctx.fillText("نبراس", W / 2, 165);
  ctx.fillStyle = "#f5b83d";
  ctx.beginPath();
  ctx.arc(W / 2 + 62, 148, 8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#0f172a";
  ctx.font = `700 96px ${FONT}`;
  ctx.fillText("شهادة تكريم", W / 2, 300);

  ctx.fillStyle = "#64748b";
  ctx.font = `400 34px ${FONT}`;
  ctx.fillText("تُمنح هذه الشهادة للطالب", W / 2, 400);

  ctx.fillStyle = "#2f4fb0";
  ctx.font = `700 84px ${FONT}`;
  ctx.fillText(c.studentName, W / 2, 500, W - 300);
  ctx.strokeStyle = "#f5b83d";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 260, 555);
  ctx.lineTo(W / 2 + 260, 555);
  ctx.stroke();

  ctx.fillStyle = "#64748b";
  ctx.font = `400 34px ${FONT}`;
  ctx.fillText(`تقديراً له في فئة «${CATEGORY_LABEL[c.category]}»`, W / 2, 620);

  ctx.fillStyle = "#0f172a";
  ctx.font = `700 50px ${FONT}`;
  const lines = wrap(ctx, c.title, W - 400);
  lines.forEach((l, i) => ctx.fillText(l, W / 2, 725 + i * 68));

  // footer
  ctx.fillStyle = "#475569";
  ctx.font = `400 32px ${FONT}`;
  ctx.fillText(formatAwardDate(c.awardedOn), W / 2 - 400, 930);
  ctx.fillText(c.teacherName ? `الأستاذ ${c.teacherName}` : "المدرّس", W / 2 + 400, 930);
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 2;
  for (const x of [W / 2 - 400, W / 2 + 400]) {
    ctx.beginPath();
    ctx.moveTo(x - 160, 895);
    ctx.lineTo(x + 160, 895);
    ctx.stroke();
  }

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("canvas"))), "image/png"));
}

export async function downloadCertificate(c: CertificateInput) {
  const blob = await renderCertificate(c);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `شهادة-تكريم-${c.studentName}.png`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/** Opens the phone's share sheet with the picture (WhatsApp included). Falls back to a text link on browsers that can't share files. */
export async function shareCertificate(c: CertificateInput) {
  const blob = await renderCertificate(c);
  const file = new File([blob], "شهادة-تكريم.png", { type: "image/png" });
  const text = `تم تكريم ${c.studentName}: ${c.title}`;
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text });
    } catch {
      /* the person closed the share sheet */
    }
    return;
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(`${text}\n${window.location.origin}`)}`, "_blank", "noopener");
}
