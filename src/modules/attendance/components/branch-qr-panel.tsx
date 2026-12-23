"use client";

import { useState, useTransition } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { changeBranchQrAction } from "../actions";

export function BranchQrPanel({ branches }: { branches: { id: string; name: string }[] }) {
  const [branch, setBranch] = useState("");
  const [active, setActive] = useState<boolean | null>(null);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  function update(id: string, operation: "read" | "enable" | "replace" | "revoke") {
    if (!id || pending) return;
    if ((operation === "replace" || operation === "revoke") &&
      !window.confirm("This will stop the current poster from working. Continue?")) return;
    setMessage("");
    startTransition(async () => {
      try {
        const result = await changeBranchQrAction(id, operation);
        if (!result.ok) {
          setActive(null);
          setMessage("Could not confirm the QR status. Refresh the branch status and try again.");
          return;
        }
        setActive(result.active);
        setMessage(result.active ? "Printed QR is active." : "Printed QR is disabled.");
      } catch {
        setActive(null);
        setMessage("Could not confirm the QR status. Refresh the branch status and try again.");
      }
    });
  }

  return (
    <Card className="overflow-hidden border-t-4 border-t-primary">
      <CardHeader><CardTitle>Branch check-in poster</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <Label htmlFor="poster-branch">Branch</Label>
        <select id="poster-branch" className="block h-11 rounded-lg border border-border bg-surface px-3 text-sm"
          value={branch} disabled={pending}
          onChange={(event) => {
            setBranch(event.target.value);
            setActive(null);
            update(event.target.value, "read");
          }}>
          <option value="">Select a branch</option>
          {branches.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        {branch ? <div className="flex flex-wrap gap-2">
          {active === null ? (
            <Button variant="outline" onClick={() => update(branch, "read")} disabled={pending}>Refresh QR status</Button>
          ) : null}
          {active === false ? <Button onClick={() => update(branch, "enable")} disabled={pending}>Enable printed QR</Button> : null}
          {active ? <>
            <a className={buttonVariants()} target="_blank" rel="noopener"
              href={`/api/attendance/poster?branch=${branch}&format=pdf&print=1`}>Print poster</a>
            <a className={buttonVariants({ variant: "outline" })}
              href={`/api/attendance/poster?branch=${branch}&format=pdf`}>Download PDF</a>
            <a className={buttonVariants({ variant: "outline" })}
              href={`/api/attendance/poster?branch=${branch}&format=png`}>Download PNG</a>
            <Button variant="outline" onClick={() => update(branch, "replace")} disabled={pending}>Replace QR</Button>
            <Button variant="danger" onClick={() => update(branch, "revoke")} disabled={pending}>Revoke QR</Button>
          </> : null}
        </div> : null}
        {message ? <p role="status" className="text-sm text-muted-foreground">{message}</p> : null}
      </CardContent>
    </Card>
  );
}
