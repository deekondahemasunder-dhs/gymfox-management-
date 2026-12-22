"use client";

import { useState } from "react";
import { Scale, TrendingDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface ProgressEntry {
  id: string;
  date: string;
  weightKg: number;
  bodyFatPct: number;
}

const INITIAL_PROGRESS: ProgressEntry[] = [
  { id: "pr-1", date: "2026-12-21", weightKg: 74.2, bodyFatPct: 16.5 },
  { id: "pr-2", date: "2026-12-07", weightKg: 75.4, bodyFatPct: 17.2 },
  { id: "pr-3", date: "2026-11-23", weightKg: 76.8, bodyFatPct: 18.0 },
];

export default function MemberProgressPage() {
  const [entries, setEntries] = useState<ProgressEntry[]>(INITIAL_PROGRESS);
  const [weight, setWeight] = useState("74.0");
  const [bodyFat, setBodyFat] = useState("16.3");

  const handleLog = (e: React.FormEvent) => {
    e.preventDefault();
    const w = Number(weight);
    const bf = Number(bodyFat);
    if (!Number.isFinite(w) || w <= 20) return;

    setEntries((prev) => [
      {
        id: `pr-${Date.now()}`,
        date: new Date().toISOString().slice(0, 10),
        weightKg: w,
        bodyFatPct: Number.isFinite(bf) ? bf : 16.0,
      },
      ...prev,
    ]);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight">My Progress</h1>
          <p className="text-xs text-muted-foreground">
            Track body weight, fat %, and milestones
          </p>
        </div>
        <Badge variant="success" className="gap-1">
          <TrendingDown className="h-3.5 w-3.5" />
          -2.6 kg
        </Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Scale className="h-4 w-4 text-primary" />
            Log Measurement
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLog} className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="pr-weight">Weight (kg)</Label>
              <Input
                id="pr-weight"
                type="number"
                step="0.1"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="pr-bf">Body Fat (%)</Label>
              <Input
                id="pr-bf"
                type="number"
                step="0.1"
                value={bodyFat}
                onChange={(e) => setBodyFat(e.target.value)}
              />
            </div>
            <Button type="submit" size="lg" className="col-span-2">
              Save Progress Entry
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">History</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-border">
          {entries.map((entry) => (
            <div
              key={entry.id}
              className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0 text-sm"
            >
              <span className="text-xs text-muted-foreground">{entry.date}</span>
              <span className="font-bold tabular-nums">{entry.weightKg} kg</span>
              <Badge variant="neutral">{entry.bodyFatPct}% BF</Badge>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
