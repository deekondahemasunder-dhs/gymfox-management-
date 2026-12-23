import QRCode from "qrcode";
import { PDFDocument, rgb } from "pdf-lib";
import sharp from "sharp";
import { BRAND } from "../../config/brand.ts";
import type { BranchQr } from "./printed-qr";

const posterWidth = 1240;
const posterHeight = 1754;

function text(value: string, limit: number) {
  const clean = Array.from(value.replace(/[\u0000-\u001f]/g, " ").trim());
  const clipped = clean.length > limit ? clean.slice(0, limit).join("") + "…" : clean.join("");
  return clipped.replace(/[<>&"']/g, (char) => ({
    "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;",
  }[char] ?? char));
}

export async function renderAttendancePoster(details: BranchQr, url: string, format: "pdf" | "png") {
  const matrix = QRCode.create(url, { errorCorrectionLevel: "M" }).modules;
  const scale = Math.floor(760 / (matrix.size + 8));
  const size = (matrix.size + 8) * scale;
  const x = (posterWidth - size) / 2;
  const y = 620;
  const cells: Array<{ x: number; y: number }> = [];
  for (let row = 0; row < matrix.size; row++) {
    for (let column = 0; column < matrix.size; column++) {
      if (matrix.get(row, column)) cells.push({ x: x + (column + 4) * scale, y: y + (row + 4) * scale });
    }
  }
  const navy = BRAND.colors.secondary;
  const orange = BRAND.colors.primary;
  const qr = format === "png" ? cells.map((cell) =>
    `<rect x="${cell.x}" y="${cell.y}" width="${scale}" height="${scale}"/>`
  ).join("") : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${posterWidth}" height="${posterHeight}" viewBox="0 0 ${posterWidth} ${posterHeight}">
  <rect width="${posterWidth}" height="${posterHeight}" fill="white"/>
  <rect width="${posterWidth}" height="320" fill="${navy}"/>
  <rect y="320" width="${posterWidth}" height="14" fill="${orange}"/>
  <g text-anchor="middle" font-family="Inter, DejaVu Sans, sans-serif">
    <g transform="translate(319 74) scale(1.63)">
      <path d="M18 14L27 25L44 21L38 12L31 20L18 14Z M15 20L24 31L18 46L30 40L48 34L44 24L27 25L15 20Z" fill="${orange}"/>
      <path d="M27 32L44 33L33 44L21 48L27 32Z" fill="white"/>
      <path d="M44 33L49 34L45 37L44 33Z M31 29L36 30L33 32L31 29Z" fill="${navy}"/>
    </g>
    <text x="657" y="165" font-size="104" font-weight="bold" font-style="italic" fill="white">GYM<tspan fill="${orange}">FOX</tspan></text>
    <text x="620" y="239" font-size="40" fill="${orange}">MEMBER CHECK-IN</text>
    <text x="620" y="443" font-size="46" font-weight="bold" fill="${navy}">${text(details.gymName, 38)}</text>
    <text x="620" y="508" font-size="37" fill="${navy}">${text(details.branchName, 46)}</text>
    <text x="620" y="576" font-size="27" fill="${navy}">Branch ${text(details.branchCode, 24)} · Gym ${text(details.businessCode, 24)}</text>
    <text x="620" y="1470" font-size="40" font-weight="bold" fill="${navy}">Scan to check in</text>
    <text x="620" y="1542" font-size="28" fill="${navy}">Open your camera, scan the code and sign in.</text>
    <text x="620" y="1684" font-size="24" fill="${navy}">A product by MERU Technologies</text>
  </g>
  <g fill="#000000" shape-rendering="crispEdges">${qr}</g>
</svg>`;

  const image = await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();
  if (format === "png") return new Uint8Array(image);

  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595.28, 841.89]);
  const ratio = page.getWidth() / posterWidth;
  const art = await pdf.embedPng(image);
  page.drawImage(art, { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() });
  for (const cell of cells) {
    page.drawRectangle({
      x: cell.x * ratio,
      y: page.getHeight() - (cell.y + scale) * ratio,
      width: scale * ratio,
      height: scale * ratio,
      color: rgb(0, 0, 0),
    });
  }
  return pdf.save();
}
