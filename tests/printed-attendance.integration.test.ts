import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { it } from "node:test";
import { attendanceReceiptSchema } from "../src/modules/attendance/printed-qr.ts";

// Explicitly opt in on a disposable staging fixture with no recent attendance.
it("isolates tenants and commits one visit across concurrent staging scans", {
  skip: process.env.GYMFOX_ATTENDANCE_STAGING !== "1",
}, async () => {
  const { GYMFOX_ATTENDANCE_TEST_URL: origin, GYMFOX_ATTENDANCE_TEST_MEMBER_TOKEN: member,
    GYMFOX_ATTENDANCE_TEST_OTHER_GYM_TOKEN: otherGym, GYMFOX_ATTENDANCE_TEST_HANDLE: handle,
    GYMFOX_ATTENDANCE_TEST_REVOKED_HANDLE: revoked } = process.env;
  assert.ok(origin && member && otherGym && handle && revoked, "Supply the disposable staging fixtures.");
  const endpoint = new URL("/api/attendance/check-in", origin);
  async function submit(token: string, qr: string, requestId: string = randomUUID()) {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ handle: qr, requestId }),
      signal: AbortSignal.timeout(12_000),
    });
    return { requestId, status: response.status, receipt: attendanceReceiptSchema.parse(await response.json()) };
  }
  assert.equal((await submit(otherGym!, handle!)).status, 403);
  assert.equal((await submit(member!, revoked!)).status, 410);
  const visits = await Promise.all(Array.from({ length: 12 }, () => submit(member!, handle!)));
  const recorded = visits.filter((item) => item.receipt.status === "recorded");
  assert.equal(recorded.length, 1);
  assert.equal(visits.filter((item) => item.receipt.status === "already_checked_in").length, 11);
  const retry = await submit(member!, handle!, recorded[0].requestId);
  assert.deepEqual(retry.receipt, recorded[0].receipt);
});
