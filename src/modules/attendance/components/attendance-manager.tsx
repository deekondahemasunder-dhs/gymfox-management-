"use client";

import { useRef, useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  QrCode,
  ScanLine,
  ShieldAlert,
  UserCheck,
} from "lucide-react";
import { EmptyState } from "@/components/feedback/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DataTable,
  DataTableBody,
  DataTableHead,
  DataTableRow,
} from "@/components/ui/table";
import {
  checkInMemberAction,
  type CheckInActionResult,
} from "@/modules/attendance/actions";
import type { AttendanceLogRecord } from "@/modules/attendance/schemas";

function MemberIdentity({ log }: { log: AttendanceLogRecord }) {
  const [failedPhoto, setFailedPhoto] = useState<string>();
  const initials = log.memberName.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join("").toUpperCase();
  const photo = log.photoUrl;
  return (
    <div className="flex min-w-0 items-center gap-2">
      {photo && photo !== failedPhoto ? (
        <Image src={photo} width={32} height={32} unoptimized alt="" onError={() => setFailedPhoto(photo)}
          className="h-8 w-8 shrink-0 rounded-full object-cover" />
      ) : (
        <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-muted text-xs font-semibold">
          {initials || "?"}
        </span>
      )}
      <span className="truncate font-semibold">{log.memberName}</span>
    </div>
  );
}

export function AttendanceManager({
  initialLogs,
  initialCount,
  timezone,
  historyUnavailable,
  isPreview,
}: {
  initialLogs: AttendanceLogRecord[];
  initialCount: number | null;
  timezone: string;
  historyUnavailable?: boolean;
  isPreview: boolean;
}) {
  const router = useRouter();
  const [previewLogs, setPreviewLogs] = useState(initialLogs);
  const logs = isPreview ? previewLogs : initialLogs;
  const count = isPreview ? previewLogs.length : initialCount;
  const [codeOrToken, setCodeOrToken] = useState("");
  const [method, setMethod] = useState<"qr" | "rfid" | "manual">("qr");
  const [reason, setReason] = useState("");
  const [result, setResult] = useState<CheckInActionResult | null>(null);
  const [isPending, startTransition] = useTransition();
  const request = useRef<{ details: string; id: string } | null>(null);

  const submitCheckIn = (overrideCode?: string) => {
    const value = (overrideCode ?? codeOrToken).trim();
    if (!value || isPending) return;
    const details = JSON.stringify([value, method, reason.trim()]);
    if (request.current?.details !== details) request.current = { details, id: crypto.randomUUID() };
    const requestId = request.current.id;

    startTransition(async () => {
      let res: CheckInActionResult;
      try {
        res = await checkInMemberAction({ codeOrToken: value, method, requestId, reason });
      } catch {
        setResult({ allowed: false, message: "Could not confirm attendance. Retry the same request." });
        return;
      }
      setResult(res);

      if (res.allowed) {
        request.current = null;
        if (!overrideCode) setCodeOrToken("");
        if (!isPreview) {
          router.refresh();
          return;
        }
        const attendanceId = res.attendanceId ?? requestId;
        setPreviewLogs((prev) => prev.some((log) => log.id === attendanceId) ? prev : [
          {
            id: attendanceId,
            memberCode: res.memberCode ?? value,
            memberName: res.memberName ?? "Member",
            method,
            checkInAt: (res.checkInAt ? new Date(res.checkInAt) : new Date()).toLocaleTimeString("en-IN", {
              hour: "2-digit",
              minute: "2-digit",
              timeZone: timezone,
            }),
            memberStatus: "active",
          },
          ...prev,
        ]);
      }
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
            Attendance &amp; QR Check-In
          </h1>
          <p className="text-sm text-muted-foreground">
            Front-desk kiosk for signed QR passes, RFID, and manual check-ins
          </p>
        </div>
        <Badge variant="success" className="w-fit gap-1.5 px-3 py-1">
          <UserCheck className="h-3.5 w-3.5" />
          Today&apos;s Check-Ins: {count ?? "Unavailable"}
        </Badge>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Kiosk Input Card */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ScanLine className="h-5 w-5 text-primary" />
              Check-In Kiosk
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="checkin-code">QR Token or Member Code</Label>
                <Input
                  id="checkin-code"
                  value={codeOrToken}
                  onChange={(e) => setCodeOrToken(e.target.value)}
                  placeholder="e.g. GF-1041 or GFQR:GF-1041:..."
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      submitCheckIn();
                    }
                  }}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="checkin-method">Method</Label>
                <select
                  id="checkin-method"
                  value={method}
                  onChange={(e) =>
                    setMethod(e.target.value as "qr" | "rfid" | "manual")
                  }
                  className="flex h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm"
                >
                  <option value="qr">QR Pass</option>
                  <option value="rfid">RFID Card</option>
                  <option value="manual">Manual Desk</option>
                </select>
              </div>
            </div>

            {method === "manual" && !isPreview ? (
              <div className="space-y-1.5">
                <Label htmlFor="manual-reason">Reason for manual check-in</Label>
                <Input id="manual-reason" value={reason} maxLength={250} onChange={(e) => setReason(e.target.value)} />
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-2">
              {isPreview ? <><Button
                onClick={() => submitCheckIn()}
                disabled={isPending || !codeOrToken.trim()}
              >
                {isPending ? "Verifying..." : "Verify & Check In"}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setCodeOrToken("GF-1041");
                  submitCheckIn("GF-1041");
                }}
              >
                Test Active (GF-1041)
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setCodeOrToken("GF-1019");
                  submitCheckIn("GF-1019");
                }}
              >
                Test Frozen (GF-1019)
              </Button></> : null}
            </div>

            {result ? (
              <div
                role="status"
                className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${
                  result.allowed
                    ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                    : "border-red-200 bg-red-50 text-red-900"
                }`}
              >
                {result.allowed ? (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                ) : (
                  <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                )}
                <div>
                  <p className="font-semibold">
                    {result.allowed ? "Check-In Allowed" : "Check-In Blocked"}
                    {result.memberName ? ` — ${result.memberName}` : ""}
                  </p>
                  <p className="mt-0.5 text-xs">{result.message}</p>
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>

        {/* Member QR Pass Preview */}
        <Card className="bg-secondary text-white">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-white">
              <QrCode className="h-5 w-5 text-primary" />
              Member QR Pass
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col items-center text-center">
            {isPreview ? (
              <>
                <div className="rounded-2xl bg-white p-3.5">
                  <svg
                    viewBox="0 0 100 100"
                    className="h-24 w-24"
                    aria-label="Sample Member QR Pass"
                  >
                    <rect width="100" height="100" fill="#FFFFFF" />
                    <rect x="8" y="8" width="24" height="24" fill="#0B1220" />
                    <rect x="13" y="13" width="14" height="14" fill="#FFFFFF" />
                    <rect x="17" y="17" width="6" height="6" fill="#FF6A00" />
                    <rect x="68" y="8" width="24" height="24" fill="#0B1220" />
                    <rect x="73" y="13" width="14" height="14" fill="#FFFFFF" />
                    <rect x="77" y="17" width="6" height="6" fill="#FF6A00" />
                    <rect x="8" y="68" width="24" height="24" fill="#0B1220" />
                    <rect x="13" y="73" width="14" height="14" fill="#FFFFFF" />
                    <rect x="17" y="77" width="6" height="6" fill="#FF6A00" />
                    <rect x="42" y="14" width="8" height="8" fill="#0B1220" />
                    <rect x="42" y="34" width="16" height="16" fill="#FF6A00" />
                    <rect x="68" y="42" width="10" height="10" fill="#0B1220" />
                    <rect x="42" y="68" width="12" height="12" fill="#0B1220" />
                    <rect x="64" y="68" width="18" height="8" fill="#0B1220" />
                    <rect x="74" y="82" width="12" height="10" fill="#FF6A00" />
                  </svg>
                </div>
                <p className="mt-3 text-xs font-medium text-slate-300">
                  Rotating HMAC-signed pass
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  120s token TTL + 15m duplicate check-in protection
                </p>
              </>
            ) : (
              <p className="text-xs font-medium text-slate-300">
                Member passes are unavailable. Enter a member code to check in.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Attendance Log */}
      {historyUnavailable ? (
        <p role="alert" className="text-sm">Attendance history is temporarily unavailable.</p>
      ) : logs.length === 0 ? (
        <EmptyState
          title="No check-ins in this view"
          description="Try another branch, member search, or date range."
        />
      ) : (
        <>
          {/* Mobile Cards (< lg) */}
          <div className="space-y-2.5 lg:hidden">
            {logs.map((log) => (
              <Card key={log.id} className="flex items-center justify-between p-3.5">
                <div className="min-w-0">
                  <MemberIdentity log={log} />
                  <p className="font-mono text-xs text-muted-foreground">
                    {log.memberCode} • {log.method.toUpperCase()} • {log.checkInAt}
                  </p>
                  {log.branchName ? <p className="text-xs text-muted-foreground">{log.branchName}</p> : null}
                </div>
                {log.memberStatus ? <Badge
                  variant={log.memberStatus === "active" ? "success" : "warning"}
                >
                  {log.memberStatus}
                </Badge> : null}
              </Card>
            ))}
          </div>

          {/* Desktop Data Table (>= lg) */}
          <Card className="hidden overflow-hidden lg:block">
            <CardHeader>
              <CardTitle>Attendance history</CardTitle>
            </CardHeader>
            <DataTable>
              <DataTableHead>
                <tr>
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Branch</th>
                  <th className="px-4 py-3">Time</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </DataTableHead>
              <DataTableBody>
                {logs.map((log) => (
                  <DataTableRow key={log.id}>
                    <td className="px-4 py-3"><MemberIdentity log={log} /></td>
                    <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                      {log.memberCode}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium uppercase">
                      {log.method}
                    </td>
                    <td className="px-4 py-3 text-xs">{log.branchName ?? "—"}</td>
                    <td className="px-4 py-3 text-xs tabular-nums text-muted-foreground">
                      {log.checkInAt}
                    </td>
                    <td className="px-4 py-3">
                      {log.memberStatus ? <Badge
                        variant={
                          log.memberStatus === "active" ? "success" : "warning"
                        }
                      >
                        {log.memberStatus}
                      </Badge> : "—"}
                    </td>
                  </DataTableRow>
                ))}
              </DataTableBody>
            </DataTable>
          </Card>
        </>
      )}
    </div>
  );
}
