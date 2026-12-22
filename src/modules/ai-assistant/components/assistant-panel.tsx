"use client";

import { useState, useTransition } from "react";
import { Bot, Send, ShieldCheck, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { askAssistantAction } from "@/modules/ai-assistant/actions";
import type { AssistantInsight } from "@/modules/ai-assistant/schemas";

const SUGGESTIONS = [
  "Who is at churn risk this week?",
  "Summarize revenue vs last month",
  "Draft a renewal WhatsApp campaign",
] as const;

export function AssistantPanel({
  initialInsight,
}: {
  initialInsight: AssistantInsight;
}) {
  const [prompt, setPrompt] = useState("");
  const [insight, setInsight] = useState<AssistantInsight>(initialInsight);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const submitPrompt = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setErrorMsg(null);
    startTransition(async () => {
      const res = await askAssistantAction(clean);
      if (!res.ok || !res.insight) {
        setErrorMsg(res.message ?? "Unable to generate insight.");
        return;
      }
      setInsight(res.insight);
      setPrompt("");
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            AI Business Assistant
          </h1>
          <p className="text-sm text-muted-foreground">
            Tenant-scoped operational insights over aggregated gym metrics
          </p>
        </div>
        <Badge variant="success" className="w-fit gap-1.5 px-3 py-1">
          <ShieldCheck className="h-3.5 w-3.5" />
          RLS-Scoped • Zero Raw PII
        </Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Bot className="h-5 w-5 text-primary" />
            Ask GYMFOX Intelligence
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitPrompt(prompt);
            }}
            className="flex flex-col gap-2.5 sm:flex-row"
          >
            <Input
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ask about churn risk, revenue trends, or renewal campaigns..."
              className="flex-1"
            />
            <Button
              type="submit"
              disabled={isPending || !prompt.trim()}
              className="gap-1.5"
            >
              <Send className="h-4 w-4" />
              {isPending ? "Analyzing..." : "Ask"}
            </Button>
          </form>

          <div className="flex flex-wrap gap-2">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => submitPrompt(s)}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-muted px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-primary/40 hover:text-primary cursor-pointer"
              >
                <Sparkles className="h-3 w-3 text-primary" />
                {s}
              </button>
            ))}
          </div>

          {errorMsg ? (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
            >
              {errorMsg}
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Insight Result */}
      <Card className="border-primary/25">
        <CardHeader>
          <CardTitle>{insight.headline}</CardTitle>
          <p className="text-sm text-muted-foreground">{insight.summary}</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <ul className="space-y-2 text-sm">
            {insight.highlights.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2 rounded-lg bg-surface-muted px-3.5 py-2.5 text-xs font-medium text-slate-700"
              >
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="rounded-xl border border-primary/20 bg-primary-tint/50 px-4 py-3 text-xs">
            <span className="font-semibold text-primary">Recommended Action: </span>
            <span className="text-foreground">{insight.recommendedAction}</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
