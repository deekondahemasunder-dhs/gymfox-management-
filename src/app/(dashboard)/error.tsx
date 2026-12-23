"use client";

import { Button } from "@/components/ui/button";

export default function DashboardError({ reset }: { reset: () => void }) {
  return <main className="mx-auto w-full max-w-lg px-4 py-10">
    <section className="gf-card gf-panel" role="alert">
      <h1 className="text-xl font-bold tracking-tight">Workspace unavailable</h1>
      <p className="my-3 text-sm text-muted-foreground">Try loading this page again.</p>
      <Button type="button" onClick={reset}>Try again</Button>
    </section>
  </main>;
}
