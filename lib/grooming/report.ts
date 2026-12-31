import path from "node:path";
import PDFDocument from "pdfkit";
import sharp from "sharp";
import { categoryLabel } from "@/app/components/grooming/ui";
import { BOOKING_URL } from "@/lib/booking";
import type { GroomingPhoto, GroomingSessionBundle } from "./types";

const forest = "#173D2B";
const leaf = "#397353";
const muted = "#52685B";
const mint = "#EAF4EB";
const paper = "#FAFAF6";
const font = path.join(process.cwd(), "node_modules/@fontsource/noto-sans-sc/files/noto-sans-sc-chinese-simplified-400-normal.woff");

// signed_url is issued by storage after the public visibility check, never submitted by the customer.
async function loadImage(photo: GroomingPhoto) {
  if (!photo.signed_url) return null;
  try {
    const response = await fetch(photo.signed_url, {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) return null;
    return await sharp(Buffer.from(await response.arrayBuffer()), { limitInputPixels: 60_000_000 })
      .rotate()
      .resize({ width: 1120, height: 960, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 82 })
      .toBuffer({ resolveWithObject: true });
  } catch {
    return null;
  }
}

export async function groomingReport({ dog, session, healthCheck, photos }: GroomingSessionBundle) {
  const doc = new PDFDocument({
    size: "LETTER", margin: 0, autoFirstPage: false,
    info: { Title: dog.name + " 的美容报告", Author: "DeRoi Grooming" },
  });
  doc.registerFont("SC", font);
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  const done = new Promise<void>((resolve, reject) => {
    doc.on("end", resolve);
    doc.on("error", reject);
  });
  const date = new Date(session.completed_at || session.updated_at).toLocaleDateString("zh-CN", {
    timeZone: "America/Vancouver", year: "numeric", month: "long", day: "numeric",
  });
  const health = healthCheck?.visible_to_client ? healthCheck : null;
  const publicPhotos = photos.filter((p) => p.visible_to_client);
  const single = publicPhotos.length === 1 ? await loadImage(publicPhotos[0]) : null;
  const portrait = single && health && single.info.height >= single.info.width ? single : null;
  const width = 532;
  let page = 0;
  let y = 0;
  let bottom = 0;
  function text(value: string, x: number, top: number, size = 11, color = forest, face = "SC") {
    doc.font(face).fontSize(size).fillColor(color).text(value, x, top, { lineBreak: false });
  }
  function box(x: number, top: number, w: number, h: number, fill: string, radius = 10) {
    doc.roundedRect(x, top, w, h, radius).fill(fill);
  }
  function nextPage() {
    doc.addPage();
    page++;
    doc.rect(0, 0, 612, 792).fill(paper);
    doc.rect(0, 0, 612, 100).fill(forest);
    text("DeRoi", 40, 19, 23, "#FFFFFF", "Times-BoldItalic");
    text("G R O O M I N G   /   B U R N A B Y", 114, 28, 8, "#CEDECF", "Helvetica-Bold");
    text(date, 465, 23, 10, "#FFFFFF");
    const title = dog.name + " 的美容报告" + (dog.breed ? "   /   " + dog.breed : "");
    doc.font("SC").fontSize(18).fillColor("#FFFFFF").text(title.replace(/\s+/g, " "), 40, 51, {
      width, height: 32, ellipsis: true,
    });
    doc.moveTo(40, 748).lineTo(572, 748).strokeColor("#CADACD").stroke();
    text("DeRoi Grooming    /    deroiwestie.com", 40, 761, 10, muted, "Helvetica");
    text(String(page).padStart(2, "0"), 555, 760, 10, muted, "Helvetica-Bold");
    y = 119;
    bottom = page === 1 ? 617 : 733;
  }
  function ensure(space: number) {
    if (y + space > bottom) nextPage();
  }
  function heading(label: string) {
    text(label, 40, y, 15);
    y += 31;
  }
  // Flow arbitrary old free-text values and long notes without truncating them.
  function note(label: string, value?: string | null) {
    if (!value?.trim()) return;
    let line = "";
    let first = true;
    let length = 0;
    const flush = () => {
      ensure(18);
      if (first) text(label, 40, y, 10, leaf);
      text(line, 136, y, 11);
      y += 18;
      line = "";
      length = 0;
      first = false;
    };
    doc.font("SC").fontSize(11);
    for (const char of value.trim().replace(/\r\n?/g, "\n")) {
      if (char === "\n") { flush(); continue; }
      const advance = doc.widthOfString(char);
      if (length + advance > 434) flush();
      line += char;
      length += advance;
    }
    if (line) flush();
    y += 5;
  }

  nextPage();
  box(40, 632, width, 98, forest, 13);
  text("$10", 59, 648, 42, "#E1F4CB", "Times-BoldItalic");
  text("推荐好友", 69, 693, 11, "#FFFFFF");
  text("新老客各减 $10", 168, 649, 16, "#FFFFFF");
  text("预约或到店时，告诉我们谁推荐了您，或您推荐了哪位朋友。", 168, 679, 9, "#E1F4E6");
  text("新客完成首次美容后，双方各享 $10 优惠，无需领券。", 168, 698, 9, "#E1F4E6");
  box(458, 659, 96, 39, mint, 19);
  text("预约美容", 482, 668, 12);
  doc.link(458, 659, 96, 39, BOOKING_URL);

  if (portrait) {
    const w = Math.min(246, 300 * portrait.info.width / portrait.info.height);
    const h = w * portrait.info.height / portrait.info.width;
    const x = 572 - w;
    doc.save().roundedRect(x, y + 5, w, h, 12).clip();
    doc.image(portrait.data, x, y + 5, { width: w });
    doc.restore();
    text(categoryLabel(publicPhotos[0].category), x, y + h + 11, 10, muted);
  }
  heading("健康检查");
  const fields = [
    ["耳朵", health?.ears], ["指甲", health?.nails], ["脚底", health?.paw_pads],
    ["皮肤", health?.skin], ["牙齿", health?.teeth], ["毛结", health?.matting],
  ] as const;
  const details: [string, string][] = [];
  if (health) {
    if (!portrait) box(40, y, width, 82, mint);
    fields.forEach(([label, value], i) => {
      const x = portrait ? 48 : 56 + (i % 3) * 175;
      const top = portrait ? y + 10 + i * 45 : y + 12 + Math.floor(i / 3) * 34;
      if (portrait) {
        doc.moveTo(40, top + 30).lineTo(298, top + 30).strokeColor("#DCE4D8").stroke();
      }
      text(label, x, top + 1, 10, muted);
      const long = value && (/\n/.test(value) || doc.fontSize(12).widthOfString(value) > 106);
      if (long) details.push([label, value]);
      text(long ? "见下方记录" : value || "未记录", x + (portrait ? 98 : 41), top, 12);
    });
    y += portrait ? 326 : 96;
    if (portrait && publicPhotos[0].note !== categoryLabel(publicPhotos[0].category)) {
      note("照片说明", publicPhotos[0].note);
    }
    for (const [label, value] of details) note(label, value);
    note("异常情况", health.abnormalities);
    note("护理建议", health.vet_recommendation);
  } else {
    note("本次检查", "暂无可展示的检查记录");
  }
  note("回家护理建议", session.care_recommendations);
  y += 8;

  // Keep each photo and its category together. Decode at most two originals at a time.
  for (let i = 0; !portrait && i < publicPhotos.length; i += 2) {
    const pair = publicPhotos.slice(i, i + 2);
    const height = page === 1 && y + 242 <= bottom ? Math.min(244, bottom - y - 60) : 212;
    const showHeading = i === 0 || y + height + 36 > bottom;
    ensure(height + (showHeading ? 60 : 36));
    if (showHeading) heading("美容照片");
    const w = pair.length === 1 ? width : 260;
    const images = publicPhotos.length === 1 ? [single] : await Promise.all(pair.map(loadImage));
    const longCaptions: [string, string][] = [];
    pair.forEach((photo, j) => {
      const x = 40 + j * 272;
      const image = images[j];
      box(x, y, w, height, "#EDEFE9");
      if (image) {
        doc.save().roundedRect(x, y, w, height, 10).clip();
        doc.image(image.data, x, y, { fit: [w, height], align: "center", valign: "center" });
        doc.restore();
      } else {
        text("照片暂不可用", x + w / 2 - 33, y + height / 2 - 8, 11, muted);
      }
      const number = String(i + j + 1).padStart(2, "0");
      const category = categoryLabel(photo.category);
      let caption = number + "   /   " + category;
      if (photo.note && photo.note !== category) {
        const full = caption + "  ·  " + photo.note;
        if (!full.includes("\n") && doc.font("SC").fontSize(10).widthOfString(full) <= w) caption = full;
        else longCaptions.push(["照片 " + number, photo.note]);
      }
      text(caption, x, y + height + 5, 10, muted);
    });
    y += height + 29;
    for (const [label, value] of longCaptions) note(label, value);
    y += 7;
  }
  if (!publicPhotos.length) note("美容照片", "暂无可展示的照片");
  doc.end();
  await done;
  return new Uint8Array(Buffer.concat(chunks));
}
