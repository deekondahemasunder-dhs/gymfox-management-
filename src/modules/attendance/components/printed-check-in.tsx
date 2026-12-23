"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Check, QrCode } from "lucide-react";
import type { IScannerControls } from "@zxing/browser";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  CHECK_IN_PATH,
  PRINTED_SCAN_STORAGE,
  attendanceReceiptSchema,
  printedHandle,
  readPrintedQr,
} from "../printed-qr";

function subscribe(refresh: () => void) {
  window.addEventListener("hashchange", refresh);
  return () => window.removeEventListener("hashchange", refresh);
}

function initialScan() {
  if (window.location.hash) return window.location.hash.slice(1);
  try {
    return window.sessionStorage.getItem(PRINTED_SCAN_STORAGE) ?? "";
  } catch {
    return "";
  }
}

export function PrintedCheckIn() {
  const router = useRouter();
  const initial = useSyncExternalStore(subscribe, initialScan, () => "");
  const [selected, setSelected] = useState<string | null>(null);
  const [paste, setPaste] = useState("");
  const [message, setMessage] = useState("");
  const [confirmation, setConfirmation] = useState<Extract<ReturnType<typeof attendanceReceiptSchema.parse>, { status: "recorded" | "already_checked_in" }> | null>(null);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [camera, setCamera] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const request = useRef<{ handle: string; id: string } | null>(null);
  const handle = printedHandle.safeParse(selected ?? initial);

  useEffect(() => {
    if (!camera || !video.current) return;
    let stopped = false;
    let controls: IScannerControls | undefined;
    const preview = video.current;

    async function start() {
      try {
        const { BrowserQRCodeReader } = await import("@zxing/browser");
        if (stopped) return;
        const reader = new BrowserQRCodeReader();
        controls = await reader.decodeFromConstraints(
          { video: { facingMode: { ideal: "environment" } }, audio: false },
          preview,
          (result, _error, scan) => {
            if (!result || stopped) return;
            const next = readPrintedQr(result.getText(), window.location.origin);
            if (!next) {
              setMessage("Scan a GYMFOX branch poster.");
              return;
            }
            scan.stop();
            setSelected(next);
            setNeedsLogin(false);
            setMessage("");
            setCamera(false);
          },
        );
        if (stopped) controls.stop();
      } catch {
        if (stopped) return;
        setMessage("Camera unavailable. Use your phone camera to open the poster link or paste it below.");
        setCamera(false);
      }
    }

    void start();
    return () => {
      stopped = true;
      controls?.stop();
      if (preview.srcObject instanceof MediaStream) {
        preview.srcObject.getTracks().forEach((track) => track.stop());
      }
    };
  }, [camera]);

  async function submit() {
    if (!handle.success || busy) return;
    if (request.current?.handle !== handle.data) {
      request.current = { handle: handle.data, id: crypto.randomUUID() };
    }
    setBusy(true);
    setNeedsLogin(false);
    setMessage("");
    try {
      const res = await fetch("/api/attendance/check-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ handle: handle.data, requestId: request.current.id }),
        signal: AbortSignal.timeout(12_000),
      });
      if (res.status === 401) {
        setNeedsLogin(true);
        setMessage("Sign in to record attendance.");
        return;
      }
      const receipt = attendanceReceiptSchema.safeParse(await res.json());
      if (!receipt.success) {
        setMessage("Check-in is unavailable. Retry when you are online.");
        return;
      }
      const data = receipt.data;
      if (data.status === "recorded" || data.status === "already_checked_in") {
        setConfirmation(data);
        try {
          window.sessionStorage.removeItem(PRINTED_SCAN_STORAGE);
        } catch {}
        window.history.replaceState(null, "", CHECK_IN_PATH);
        request.current = null;
        setSelected("");
        return;
      }
      if (data.status === "rate_limited") {
        setMessage("Too many attempts. Wait one minute and try again.");
      } else if (data.status === "qr_inactive") {
        setMessage("This poster has been replaced. Scan the current poster at the branch.");
      } else if (data.status === "ineligible") {
        setMessage("An active membership is required. Contact the front desk for help.");
      } else {
        setMessage("This check-in is unavailable for your account or branch.");
      }
      request.current = null;
    } catch {
      setMessage("Could not confirm attendance. Retry this scan when you are online.");
    } finally {
      setBusy(false);
    }
  }

  function signIn() {
    if (!handle.success) return;
    try {
      window.sessionStorage.setItem(PRINTED_SCAN_STORAGE, handle.data);
    } catch {}
    router.push("/login?next=%2Fcheck-in");
  }

  if (confirmation) return <section className="gf-checkin-confirmation" role="status">
    <span className="gf-checkin-mark"><Check size={34} strokeWidth={3} aria-hidden="true" /></span>
    <h1 className="mt-4 text-2xl font-bold tracking-tight">{confirmation.status === "recorded" ? "Check-in successful" : "Already checked in"}</h1>
    {confirmation.status === "recorded" ? <>
      {confirmation.memberName ? <p className="mt-2 text-sm">Welcome, {confirmation.memberName}</p> : null}
      <p className="mt-1 text-sm text-white/80">{[confirmation.gymName, confirmation.branchName].filter(Boolean).join(" · ")}</p>
    </> : null}
    <time className="mt-4 inline-flex rounded-full border border-white/20 bg-black/25 px-4 py-2 text-sm" dateTime={confirmation.checkInAt}>
      {new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(confirmation.checkInAt))}
    </time>
    <div className="mt-5 flex flex-wrap justify-center gap-2">
      <Link className={buttonVariants()} href="/check-in/history">Attendance history</Link>
      <Button variant="outline" onClick={() => setConfirmation(null)}>Scan again</Button>
    </div>
  </section>;

  return (
    <Card>
      <CardHeader><CardTitle>Member check-in</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        {camera ? <video ref={video} className="w-full rounded-lg" playsInline muted /> : null}
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => setCamera(!camera)}
        >
          <QrCode size={18} aria-hidden="true" />
          {camera ? "Stop camera" : "Scan branch QR"}
        </Button>
        <form className="space-y-2" onSubmit={(event) => {
          event.preventDefault();
          const next = readPrintedQr(paste, window.location.origin);
          if (!next) {
            setMessage("Enter a GYMFOX branch poster link.");
            return;
          }
          setSelected(next);
          setNeedsLogin(false);
          setMessage("");
        }}>
          <Label htmlFor="poster-link">Or paste the poster link</Label>
          <Input id="poster-link" type="url" value={paste} onChange={(event) => setPaste(event.target.value)} />
          <Button type="submit" variant="outline" disabled={busy || !paste.trim()}>Use link</Button>
        </form>
        {handle.success && !needsLogin ? (
          <Button onClick={() => void submit()} disabled={busy || camera}>
            {busy ? "Confirming…" : "Confirm check-in"}
          </Button>
        ) : null}
        {needsLogin ? <Button onClick={signIn}>Sign in</Button> : null}
        {message ? <p role="status" className="text-sm text-muted-foreground">{message}</p> : null}
      </CardContent>
    </Card>
  );
}
