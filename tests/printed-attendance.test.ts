import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { it } from "node:test";
import { PDFDocument } from "pdf-lib";
import sharp from "sharp";
import { attendanceReceiptSchema, printedCheckInSchema, readPrintedQr } from "../src/modules/attendance/printed-qr.ts";
import { renderAttendancePoster } from "../src/modules/attendance/poster.ts";

const origin = "https://gymfox.example";
const handle = "gfa1_11111111111111111111111111111111";
const url = `${origin}/check-in#${handle}`;

it("accepts branch check-in links only from the app origin and exact route", () => {
  assert.equal(readPrintedQr(url, origin), handle);
  assert.equal(readPrintedQr(`https://other.example/check-in#${handle}`, origin), null);
  assert.equal(readPrintedQr(`${origin}/dashboard#${handle}`, origin), null);
  assert.equal(readPrintedQr(`${origin}/check-in?branch=external#${handle}`, origin), null);
  assert.equal(readPrintedQr(`${origin}/check-in#GFQR:GF-1041:123:invalid`, origin), null);
});

it("accepts an idempotency key while rejecting client timestamps and tenant overrides", () => {
  const input = { handle, requestId: randomUUID() };
  assert.equal(printedCheckInSchema.safeParse(input).success, true);
  assert.equal(printedCheckInSchema.safeParse({ ...input, branchId: randomUUID() }).success, false);
  assert.equal(printedCheckInSchema.safeParse({ ...input, checkInAt: new Date().toISOString() }).success, false);
  assert.equal(printedCheckInSchema.safeParse({ handle }).success, false);
  assert.equal(attendanceReceiptSchema.safeParse({
    status: "recorded", attendanceId: randomUUID(), checkInAt: "2026-12-22T11:01:00+00:00", branchName: "Main",
  }).success, true);
});

it("renders a branded poster as print-resolution PNG and single-page PDF", async () => {
  const branch = {
    handle,
    gymName: "GYMFOX & Friends",
    businessCode: "GF-EXAMPLE",
    branchName: "West <Studio>",
    branchCode: "BR-WEST",
  };
  const png = await renderAttendancePoster(branch, url, "png");
  const metadata = await sharp(Buffer.from(png)).metadata();
  assert.equal(metadata.format, "png");
  assert.equal(metadata.width, 1240);
  assert.equal(metadata.height, 1754);
  const pdf = await PDFDocument.load(await renderAttendancePoster(branch, url, "pdf"));
  assert.equal(pdf.getPageCount(), 1);
  assert.equal(pdf.getPage(0).getWidth(), 595.28);
});
