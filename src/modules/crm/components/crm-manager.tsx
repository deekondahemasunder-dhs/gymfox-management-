"use client";

import { useMemo, useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Plus, UserCheck } from "lucide-react";
import { useForm } from "react-hook-form";
import { EmptyState } from "@/components/feedback/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  createEnquiryAction,
  updateEnquiryStageAction,
} from "@/modules/crm/actions";
import {
  createEnquirySchema,
  type CreateEnquiryInput,
  type EnquiryRecord,
  type EnquiryStage,
} from "@/modules/crm/schemas";

const STAGE_BADGE: Record<
  EnquiryStage,
  "info" | "warning" | "default" | "success" | "danger" | "neutral"
> = {
  new: "info",
  contacted: "neutral",
  trial_scheduled: "warning",
  negotiation: "default",
  converted: "success",
  lost: "danger",
};

const NEXT_STAGE: Partial<Record<EnquiryStage, EnquiryStage>> = {
  new: "contacted",
  contacted: "trial_scheduled",
  trial_scheduled: "negotiation",
  negotiation: "converted",
};

export function CrmManager({
  initialEnquiries,
}: {
  initialEnquiries: EnquiryRecord[];
}) {
  const [enquiries, setEnquiries] = useState<EnquiryRecord[]>(initialEnquiries);
  const [stageFilter, setStageFilter] = useState<"all" | EnquiryStage>("all");
  const [showForm, setShowForm] = useState(false);
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateEnquiryInput>({
    resolver: zodResolver(createEnquirySchema),
    defaultValues: {
      fullName: "",
      phone: "",
      email: "",
      source: "walk_in",
      notes: "",
    },
  });

  const filtered = useMemo(() => {
    if (stageFilter === "all") return enquiries;
    return enquiries.filter((e) => e.stage === stageFilter);
  }, [enquiries, stageFilter]);

  const onCreate = (values: CreateEnquiryInput) => {
    startTransition(async () => {
      const res = await createEnquiryAction(values);
      if (res.ok) {
        setEnquiries((prev) => [
          {
            id: `enq-${Date.now()}`,
            fullName: values.fullName,
            phone: values.phone,
            source: values.source,
            stage: "new",
            notes: values.notes || null,
            createdAt: "Just now",
          },
          ...prev,
        ]);
        reset();
        setShowForm(false);
      }
    });
  };

  const onAdvance = (enquiry: EnquiryRecord, targetStage: EnquiryStage) => {
    startTransition(async () => {
      const res = await updateEnquiryStageAction(enquiry.id, targetStage);
      if (res.ok) {
        setEnquiries((prev) =>
          prev.map((e) =>
            e.id === enquiry.id ? { ...e, stage: targetStage } : e,
          ),
        );
      }
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Enquiry CRM</h1>
          <p className="text-sm text-muted-foreground">
            Capture walk-in, referral, and marketplace leads through conversion
          </p>
        </div>
        <Button onClick={() => setShowForm(true)} className="gap-1.5">
          <Plus className="h-4 w-4" />
          Add Enquiry
        </Button>
      </div>

      <Dialog
        open={showForm}
        onClose={() => setShowForm(false)}
        title="Log New Lead"
        description="Capture a walk-in, phone, or referral enquiry into your pipeline."
      >
        <form
          onSubmit={handleSubmit(onCreate)}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2"
          noValidate
        >
          <div className="space-y-1.5">
            <Label htmlFor="enq-name">Full Name</Label>
            <Input
              id="enq-name"
              placeholder="Rohan Sharma"
              {...register("fullName")}
            />
            {errors.fullName ? (
              <p className="text-xs text-red-600">{errors.fullName.message}</p>
            ) : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="enq-phone">Phone</Label>
            <Input
              id="enq-phone"
              type="tel"
              placeholder="+91 98765 11223"
              {...register("phone")}
            />
            {errors.phone ? (
              <p className="text-xs text-red-600">{errors.phone.message}</p>
            ) : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="enq-source">Lead Source</Label>
            <select
              id="enq-source"
              className="flex h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground"
              {...register("source")}
            >
              <option value="walk_in">Walk-In</option>
              <option value="phone">Phone Call</option>
              <option value="instagram">Instagram</option>
              <option value="referral">Referral</option>
              <option value="marketplace">GYMFOX Marketplace</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="enq-notes">Notes</Label>
            <Input
              id="enq-notes"
              placeholder="Interested in morning PT slot"
              {...register("notes")}
            />
          </div>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowForm(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              Save Enquiry
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Stage Filter Pills */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            "all",
            "new",
            "contacted",
            "trial_scheduled",
            "negotiation",
            "converted",
            "lost",
          ] as const
        ).map((stage) => (
          <button
            key={stage}
            type="button"
            onClick={() => setStageFilter(stage)}
            className={`min-h-11 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium capitalize ${
              stageFilter === stage
                ? "bg-secondary text-white"
                : "border border-border bg-surface text-muted-foreground hover:bg-surface-muted hover:text-foreground"
            }`}
          >
            {stage.replace("_", " ")}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No enquiries in this stage"
          description="Log a walk-in or referral lead to start tracking conversions."
          actionLabel="Add Enquiry"
          onAction={() => setShowForm(true)}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((enq) => {
            const next = NEXT_STAGE[enq.stage];
            return (
              <Card key={enq.id} className="flex flex-col justify-between">
                <CardHeader className="flex flex-row items-start justify-between space-y-0">
                  <div>
                    <CardTitle className="text-base">{enq.fullName}</CardTitle>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {enq.phone} • {enq.source.replace("_", " ")}
                    </p>
                  </div>
                  <Badge variant={STAGE_BADGE[enq.stage]}>
                    {enq.stage.replace("_", " ")}
                  </Badge>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="min-h-8 text-xs text-muted-foreground">
                    {enq.notes || "No follow-up notes added yet."}
                  </p>
                  <div className="flex items-center justify-between border-t border-border pt-3">
                    <span className="text-[11px] text-muted-foreground">
                      {enq.createdAt}
                    </span>
                    <div className="flex gap-1.5">
                      {next ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isPending}
                          onClick={() => onAdvance(enq, next)}
                          className="gap-1 text-xs"
                        >
                          {next === "converted" ? (
                            <>
                              <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                              Convert
                            </>
                          ) : (
                            <>
                              Next
                              <ArrowRight className="h-3.5 w-3.5" />
                            </>
                          )}
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
