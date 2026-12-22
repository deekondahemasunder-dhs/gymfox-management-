"use client";

import { useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { MessageSquare, Send, ShieldCheck } from "lucide-react";
import { useForm } from "react-hook-form";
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
import { dispatchWhatsAppTemplateAction } from "@/modules/whatsapp/actions";
import {
  dispatchWhatsAppSchema,
  type DispatchWhatsAppInput,
  type WhatsAppLogRecord,
  type WhatsAppTemplateRecord,
} from "@/modules/whatsapp/schemas";

export function WhatsAppManager({
  templates,
  initialLogs,
}: {
  templates: WhatsAppTemplateRecord[];
  initialLogs: WhatsAppLogRecord[];
}) {
  const [logs, setLogs] = useState<WhatsAppLogRecord[]>(initialLogs);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    null,
  );
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<DispatchWhatsAppInput>({
    resolver: zodResolver(dispatchWhatsAppSchema),
    defaultValues: {
      recipientPhone: "",
      templateKey: templates[0]?.key ?? "expiry_reminder",
      optInVerified: true,
    },
  });

  const onDispatch = (values: DispatchWhatsAppInput) => {
    setFeedback(null);
    startTransition(async () => {
      const res = await dispatchWhatsAppTemplateAction(values);
      if (!res.ok) {
        setFeedback({ ok: false, text: res.message ?? "Dispatch failed." });
        return;
      }
      setLogs((prev) => [
        {
          id: `wa-${Date.now()}`,
          recipientPhone: values.recipientPhone,
          templateKey: values.templateKey,
          status: "queued",
          sentAt: "Just now",
        },
        ...prev,
      ]);
      setFeedback({ ok: true, text: "Template message queued with opt-in verified." });
      reset({
        recipientPhone: "",
        templateKey: values.templateKey,
        optInVerified: true,
      });
    });
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
          WhatsApp Automation
        </h1>
        <p className="text-sm text-muted-foreground">
          Opt-in verified renewal reminders, payment receipts, and enquiry follow-ups
        </p>
      </div>

      <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs text-emerald-900">
        <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
        <span>
          Protected by explicit opt-in consent enforcement and per-tenant
          sliding-window rate limits.
        </span>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Templates */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-primary" />
              Approved Templates
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {templates.map((tpl) => (
              <div
                key={tpl.key}
                className="rounded-xl border border-border bg-surface-muted p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold">{tpl.title}</p>
                  <Badge variant="info">{tpl.category}</Badge>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  {tpl.body}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Quick Send */}
        <Card>
          <CardHeader>
            <CardTitle>Send Template</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onDispatch)} className="space-y-4" noValidate>
              {feedback ? (
                <div
                  role="alert"
                  className={
                    feedback.ok
                      ? "rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700"
                      : "rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
                  }
                >
                  {feedback.text}
                </div>
              ) : null}

              <div className="space-y-1.5">
                <Label htmlFor="wa-phone">Recipient Phone</Label>
                <Input
                  id="wa-phone"
                  type="tel"
                  placeholder="+91 98450 11223"
                  {...register("recipientPhone")}
                />
                {errors.recipientPhone ? (
                  <p className="text-xs text-red-600">
                    {errors.recipientPhone.message}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="wa-tpl">Template</Label>
                <select
                  id="wa-tpl"
                  className="flex h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm"
                  {...register("templateKey")}
                >
                  {templates.map((tpl) => (
                    <option key={tpl.key} value={tpl.key}>
                      {tpl.title}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex items-start gap-2.5 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 accent-[#FF6A00]"
                  {...register("optInVerified")}
                />
                <span>Member WhatsApp opt-in consent is verified</span>
              </label>
              {errors.optInVerified ? (
                <p className="text-xs text-red-600">
                  {errors.optInVerified.message}
                </p>
              ) : null}

              <Button type="submit" className="w-full gap-1.5" disabled={isPending}>
                <Send className="h-4 w-4" />
                {isPending ? "Queueing..." : "Queue Message"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Mobile Delivery Cards (< lg) */}
      <div className="space-y-2.5 lg:hidden">
        {logs.map((log) => (
          <Card key={log.id} className="flex items-center justify-between p-3.5">
            <div>
              <p className="font-mono text-xs font-semibold text-foreground">
                {log.recipientPhone}
              </p>
              <p className="text-xs text-muted-foreground">
                {log.templateKey} • {log.sentAt}
              </p>
            </div>
            <Badge
              variant={
                log.status === "delivered" || log.status === "sent"
                  ? "success"
                  : log.status === "failed"
                    ? "danger"
                    : "warning"
              }
            >
              {log.status}
            </Badge>
          </Card>
        ))}
      </div>

      {/* Desktop Delivery Logs Table (>= lg) */}
      <Card className="hidden overflow-hidden lg:block">
        <CardHeader>
          <CardTitle>Recent Delivery Logs</CardTitle>
        </CardHeader>
        <DataTable>
          <DataTableHead>
            <tr>
              <th className="px-4 py-3">Recipient</th>
              <th className="px-4 py-3">Template</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Time</th>
            </tr>
          </DataTableHead>
          <DataTableBody>
            {logs.map((log) => (
              <DataTableRow key={log.id}>
                <td className="px-4 py-3 font-mono text-xs">
                  {log.recipientPhone}
                </td>
                <td className="px-4 py-3 text-xs font-medium">
                  {log.templateKey}
                </td>
                <td className="px-4 py-3">
                  <Badge
                    variant={
                      log.status === "delivered" || log.status === "sent"
                        ? "success"
                        : log.status === "failed"
                          ? "danger"
                          : "warning"
                    }
                  >
                    {log.status}
                  </Badge>
                </td>
                <td className="px-4 py-3 text-right text-xs text-muted-foreground">
                  {log.sentAt}
                </td>
              </DataTableRow>
            ))}
          </DataTableBody>
        </DataTable>
      </Card>
    </div>
  );
}
