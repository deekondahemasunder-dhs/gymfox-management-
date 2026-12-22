"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Download, PauseCircle, PlayCircle, Plus, Search } from "lucide-react";
import { useForm } from "react-hook-form";
import { EmptyState } from "@/components/feedback/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDate } from "@/lib/utils";
import {
  createMemberAction,
  toggleFreezeMemberAction,
} from "@/modules/members/actions";
import {
  createMemberSchema,
  type CreateMemberInput,
  type MemberRecord,
  type MemberStatus,
} from "@/modules/members/schemas";
import {
  calculateSubscriptionEndDate,
  exportMembersToCsv,
} from "@/modules/members/utils";

interface PlanOption {
  id: string;
  name: string;
  durationDays: number;
}

const STATUS_BADGE: Record<
  MemberStatus,
  "success" | "warning" | "danger" | "info" | "neutral"
> = {
  active: "success",
  expiring: "warning",
  expired: "danger",
  frozen: "info",
  inactive: "neutral",
};

const FILTERS: Array<{ label: string; value: "all" | MemberStatus }> = [
  { label: "All", value: "all" },
  { label: "Active", value: "active" },
  { label: "Expiring", value: "expiring" },
  { label: "Frozen", value: "frozen" },
  { label: "Expired", value: "expired" },
];

export function MembersManager({
  initialMembers,
  planOptions,
}: {
  initialMembers: MemberRecord[];
  planOptions: PlanOption[];
}) {
  const [members, setMembers] = useState<MemberRecord[]>(initialMembers);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | MemberStatus>("all");
  const [showAdd, setShowAdd] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<CreateMemberInput>({
    resolver: zodResolver(createMemberSchema),
    defaultValues: {
      fullName: "",
      phone: "",
      email: "",
      gender: "male",
      planId: planOptions[0]?.id ?? "",
      startDate: "",
    },
  });

  useEffect(() => {
    setValue("startDate", new Date().toISOString().slice(0, 10));
  }, [setValue]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      const matchesStatus =
        statusFilter === "all" || m.status === statusFilter;
      const matchesQuery =
        !q ||
        m.fullName.toLowerCase().includes(q) ||
        m.phone.toLowerCase().includes(q) ||
        m.memberCode.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [members, search, statusFilter]);

  const onCreate = (values: CreateMemberInput) => {
    setErrorMsg(null);
    startTransition(async () => {
      const res = await createMemberAction(values);
      if (!res.ok) {
        setErrorMsg(res.message ?? "Could not add member.");
        return;
      }
      const selectedPlan =
        planOptions.find((p) => p.id === values.planId) ?? planOptions[0];
      const endDate = calculateSubscriptionEndDate(
        values.startDate,
        selectedPlan?.durationDays ?? 30,
      );
      setMembers((prev) => [
        {
          id: `mem-${Date.now()}`,
          memberCode: `GF-${Math.floor(1000 + Math.random() * 9000)}`,
          fullName: values.fullName,
          phone: values.phone,
          email: values.email || null,
          planName: selectedPlan?.name ?? "Monthly",
          endDate,
          status: "active",
        },
        ...prev,
      ]);
      reset();
      setShowAdd(false);
    });
  };

  const onToggleFreeze = (member: MemberRecord) => {
    const freeze = member.status !== "frozen";
    startTransition(async () => {
      const res = await toggleFreezeMemberAction(member.id, freeze);
      if (!res.ok) {
        setErrorMsg(res.message ?? "Unable to update member status.");
        return;
      }
      setMembers((prev) =>
        prev.map((m) =>
          m.id === member.id
            ? { ...m, status: freeze ? "frozen" : "active" }
            : m,
        ),
      );
    });
  };

  const handleExportCsv = () => {
    const csv = exportMembersToCsv(filtered);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gymfox-members-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Members</h1>
          <p className="text-sm text-muted-foreground">
            Manage member profiles, active plans, freezes, and exports
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="outline" size="sm" onClick={handleExportCsv} className="gap-1.5">
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <Button size="sm" onClick={() => setShowAdd((s) => !s)} className="gap-1.5">
            <Plus className="h-4 w-4" />
            {showAdd ? "Close Form" : "Add Member"}
          </Button>
        </div>
      </div>

      {errorMsg ? (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
        >
          {errorMsg}
        </div>
      ) : null}

      {showAdd ? (
        <Card>
          <CardHeader>
            <CardTitle>Enroll New Member</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleSubmit(onCreate)}
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
              noValidate
            >
              <div className="space-y-1.5">
                <Label htmlFor="mem-name">Full Name</Label>
                <Input
                  id="mem-name"
                  placeholder="Priya Nair"
                  {...register("fullName")}
                />
                {errors.fullName ? (
                  <p className="text-xs text-red-600">{errors.fullName.message}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="mem-phone">Phone Number</Label>
                <Input
                  id="mem-phone"
                  type="tel"
                  placeholder="+91 98765 43210"
                  {...register("phone")}
                />
                {errors.phone ? (
                  <p className="text-xs text-red-600">{errors.phone.message}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="mem-email">Email (Optional)</Label>
                <Input
                  id="mem-email"
                  type="email"
                  placeholder="priya@example.com"
                  {...register("email")}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="mem-gender">Gender</Label>
                <select
                  id="mem-gender"
                  className="flex h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground"
                  {...register("gender")}
                >
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="mem-plan">Membership Plan</Label>
                <select
                  id="mem-plan"
                  className="flex h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground"
                  {...register("planId")}
                >
                  {planOptions.map((plan) => (
                    <option key={plan.id} value={plan.id}>
                      {plan.name} ({plan.durationDays}d)
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="mem-start">Start Date</Label>
                <Input id="mem-start" type="date" {...register("startDate")} />
              </div>

              <div className="flex justify-end gap-2 sm:col-span-2 lg:col-span-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowAdd(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isPending}>
                  {isPending ? "Saving..." : "Enroll Member"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {/* Search & Filter Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, phone, or code..."
            className="pl-10"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setStatusFilter(f.value)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                statusFilter === f.value
                  ? "bg-secondary text-white"
                  : "border border-border bg-surface text-slate-600 hover:bg-surface-muted"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Member Directory */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No matching members"
          description="Try clearing your search filter or enroll a new member."
          actionLabel="Add Member"
          onAction={() => setShowAdd(true)}
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface-muted text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">Expiry</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((m) => (
                  <tr key={m.id} className="hover:bg-surface-muted/60">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-foreground">{m.fullName}</p>
                      <p className="text-xs text-muted-foreground">{m.phone}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">
                      {m.memberCode}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium">{m.planName}</td>
                    <td className="px-4 py-3 text-xs tabular-nums text-slate-600">
                      {formatDate(m.endDate)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={STATUS_BADGE[m.status]}>
                        {m.status.charAt(0).toUpperCase() + m.status.slice(1)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={isPending}
                        onClick={() => onToggleFreeze(m)}
                        className="gap-1 text-xs"
                      >
                        {m.status === "frozen" ? (
                          <>
                            <PlayCircle className="h-3.5 w-3.5 text-emerald-600" />
                            Unfreeze
                          </>
                        ) : (
                          <>
                            <PauseCircle className="h-3.5 w-3.5 text-amber-600" />
                            Freeze
                          </>
                        )}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
