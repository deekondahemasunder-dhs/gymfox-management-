"use client";

import { useMemo, useState, useTransition } from "react";
import { addBusinessDays } from "@/modules/attendance/history-filters";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  CreditCard,
  Download,
  PauseCircle,
  Phone,
  PlayCircle,
  Plus,
  Search,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { EmptyState } from "@/components/feedback/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DataTable,
  DataTableBody,
  DataTableHead,
  DataTableRow,
} from "@/components/ui/table";
import { createRequestId } from "@/lib/request-id";
import { formatCurrency, formatDate } from "@/lib/utils";
import {
  createMemberAction,
  toggleFreezeMemberAction,
} from "@/modules/members/actions";
import {
  createMemberSchema,
  bloodGroups,
  type CreateMemberInput,
  type EnrollmentQuote,
  type MemberPaymentStatus,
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
  price: number;
  setupFee: number;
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

const PAYMENT_BADGE: Record<
  MemberPaymentStatus,
  { label: string; variant: "success" | "warning" | "danger" | "neutral" }
> = {
  paid: { label: "Paid", variant: "success" },
  partial: { label: "Partial", variant: "warning" },
  unpaid: { label: "Pending", variant: "danger" },
  none: { label: "No Invoice", variant: "neutral" },
};

const FILTERS: Array<{ label: string; value: "all" | "renewals" | MemberStatus }> = [
  { label: "All", value: "all" },
  { label: "Active", value: "active" },
  { label: "Expiring", value: "expiring" },
  { label: "Due in 7 days", value: "renewals" },
  { label: "Frozen", value: "frozen" },
  { label: "Expired", value: "expired" },
];

function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

function AdditionalMemberDetails({ bloodGroup, address }: Pick<MemberRecord, "bloodGroup" | "address">) {
  if (!bloodGroup && !address) return null;
  return <details className="mt-2 text-xs text-muted-foreground">
    <summary className="w-fit cursor-pointer font-semibold">Member details</summary>
    {bloodGroup ? <p className="mt-1.5">Blood group {bloodGroup}</p> : null}
    {address ? <p className="mt-1.5 max-w-64 break-words whitespace-pre-wrap">{address}</p> : null}
  </details>;
}

export function MembersManager({
  initialMembers,
  planOptions,
  startAdd = false,
  startRenewals = false,
  today,
  canEnroll,
  currency,
}: {
  initialMembers: MemberRecord[];
  planOptions: PlanOption[];
  startAdd?: boolean;
  startRenewals?: boolean;
  today: string;
  canEnroll: boolean;
  currency: string;
}) {
  const router = useRouter();
  const [members, setMembers] = useState<MemberRecord[]>(initialMembers);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "renewals" | MemberStatus>(startRenewals ? "renewals" : "all");
  const [showAdd, setShowAdd] = useState(startAdd);
  const [review, setReview] = useState<{ values: CreateMemberInput; plan: PlanOption; quote: EnrollmentQuote } | null>(null);
  const [lastRequest, setLastRequest] = useState<{ key: string; id: string } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateMemberInput>({
    resolver: zodResolver(createMemberSchema),
    defaultValues: {
      fullName: "",
      phone: "",
      email: "",
      gender: "male",
      bloodGroup: "",
      address: "",
      planId: planOptions[0]?.id ?? "",
      startDate: today,
    },
  });


  const reviewTotal = review ? (review.quote.planMinor + review.quote.setupMinor) / 100 : 0;
  const money = (amount: number) => formatCurrency(amount, currency, "en-IN", 2);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const nextWeek = addBusinessDays(today, 7);
    return members.filter((m) => {
      const matchesStatus =
        statusFilter === "all" || m.status === statusFilter || (statusFilter === "renewals" &&
          ["active", "expiring"].includes(m.status) && m.endDate >= today && m.endDate <= nextWeek);
      const matchesQuery =
        !q ||
        m.fullName.toLowerCase().includes(q) ||
        m.phone.toLowerCase().includes(q) ||
        m.memberCode.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [members, search, statusFilter, today]);

  const onReview = (values: CreateMemberInput) => {
    setErrorMsg(null);
    const plan = planOptions.find((option) => option.id === values.planId);
    if (!plan) {
      setErrorMsg("Select an available plan before continuing.");
      return;
    }
    const terms = { planMinor: Math.round(plan.price * 100), setupMinor: Math.round(plan.setupFee * 100), durationDays: plan.durationDays, currency };
    const key = JSON.stringify([values, terms]);
    const id = lastRequest?.key === key ? lastRequest.id : createRequestId();
    setLastRequest({ key, id });
    setReview({ values, plan, quote: { ...terms, requestId: id } });
  };

  const onConfirmEnrollment = () => {
    if (!review || isPending) return;
    setErrorMsg(null);
    startTransition(async () => {
      try {
        const res = await createMemberAction(review.values, review.quote);
        if (!res.ok || !res.enrollment) {
          setErrorMsg(res.message ?? "Could not confirm enrollment. Try again.");
          if (res.message?.startsWith("The plan changed")) {
            setReview(null);
            router.refresh();
          }
          return;
        }
        const saved = res.enrollment;
        setMembers((prev) => [{
          id: saved.id, memberCode: saved.memberCode, fullName: review.values.fullName,
          phone: review.values.phone, email: review.values.email || null, planName: saved.planName,
          endDate: saved.endDate, status: "active", paymentStatus: saved.total > 0 ? "unpaid" : "paid",
          invoiceId: saved.total > 0 ? saved.invoiceId : undefined,
          bloodGroup: review.values.bloodGroup || null, address: review.values.address || null,
        }, ...prev.filter((member) => member.id !== saved.id)]);
        setLastRequest(null);
        reset();
        setReview(null);
        setShowAdd(false);
        router.push(`/payments?invoice=${encodeURIComponent(saved.invoiceId)}`);
      } catch {
        setErrorMsg("Enrollment could not be confirmed. Retry from this review.");
      }
    });
  };

  const closeEnrollment = () => {
    if (isPending) return;
    setReview(null);
    setErrorMsg(null);
    setShowAdd(false);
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
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
            Members
          </h1>
          <p className="text-sm text-muted-foreground">
            {members.length} total • Search profiles, plans, payment dues &amp; freezes
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            className="gap-1.5"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          {canEnroll ? <Button
            size="sm"
            onClick={() => setShowAdd(true)}
            className="gap-1.5"
          >
            <Plus className="h-4 w-4" />
            Add Member
          </Button> : null}
        </div>
      </div>

      {errorMsg ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
        >
          {errorMsg}
        </div>
      ) : null}

      {/* Search & Filter Controls */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full lg:max-w-sm">
          <Search className="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, mobile number, or code..."
            className="pl-10"
            aria-label="Search members"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setStatusFilter(f.value)}
              className={`min-h-11 rounded-full px-3.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer ${
                statusFilter === f.value
                  ? "bg-secondary text-white"
                  : "border border-border bg-surface text-muted-foreground hover:bg-surface-muted hover:text-foreground"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No matching members"
          description="Clear your search filter or enroll a new member to get started."
          actionLabel={canEnroll ? "Add Member" : undefined}
          onAction={canEnroll ? () => setShowAdd(true) : undefined}
        />
      ) : (
        <>
          {/* Mobile Member Cards (< lg) */}
          <div className="space-y-3 lg:hidden">
            {filtered.map((m) => {
              const payBadge = PAYMENT_BADGE[m.paymentStatus];
              return (
                <Card key={m.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-tint text-xs font-bold text-primary">
                        {getInitials(m.fullName)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-foreground">
                          {m.fullName}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                          <Phone className="h-3 w-3 shrink-0" />
                          <span className="truncate">{m.phone}</span>
                        </p>
                      </div>
                    </div>
                    <Badge variant={STATUS_BADGE[m.status]} className="shrink-0 capitalize">
                      {m.status}
                    </Badge>
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl border border-border bg-surface-muted p-2.5 text-xs">
                    <div>
                      <p className="text-[10px] text-muted-foreground">Plan</p>
                      <p className="truncate font-semibold text-foreground">
                        {m.planName}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-muted-foreground">Expiry</p>
                      <p className="font-semibold tabular-nums text-foreground">
                        {m.endDate ? formatDate(m.endDate) : "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-muted-foreground">Payment</p>
                      <Badge variant={payBadge.variant} className="mt-0.5">
                        {payBadge.label}
                      </Badge>
                    </div>
                  </div>

                  <AdditionalMemberDetails bloodGroup={m.bloodGroup} address={m.address} />
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={isPending}
                      onClick={() => onToggleFreeze(m)}
                      className="w-full gap-1.5"
                    >
                      {m.status === "frozen" ? (
                        <>
                          <PlayCircle className="h-4 w-4 text-emerald-600" />
                          Unfreeze
                        </>
                      ) : (
                        <>
                          <PauseCircle className="h-4 w-4 text-amber-600" />
                          Freeze
                        </>
                      )}
                    </Button>
                    <Link href={m.invoiceId ? `/payments?invoice=${m.invoiceId}` : "/payments"} className="w-full">
                      <Button size="sm" variant="secondary" className="w-full gap-1.5">
                        <CreditCard className="h-4 w-4" />
                        Collect Fee
                      </Button>
                    </Link>
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Desktop Data Table (>= lg) */}
          <Card className="hidden overflow-hidden lg:block">
            <DataTable>
              <DataTableHead>
                <tr>
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Mobile</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">Expiry</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </DataTableHead>
              <DataTableBody>
                {filtered.map((m) => {
                  const payBadge = PAYMENT_BADGE[m.paymentStatus];
                  return (
                    <DataTableRow key={m.id}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-tint text-xs font-bold text-primary">
                            {getInitials(m.fullName)}
                          </span>
                          <div>
                            <p className="font-semibold text-foreground">
                              {m.fullName}
                            </p>
                            <p className="font-mono text-[11px] text-muted-foreground">
                              {m.memberCode}
                            </p>
                            <AdditionalMemberDetails bloodGroup={m.bloodGroup} address={m.address} />
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-foreground">
                        {m.phone}
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold">
                        {m.planName}
                      </td>
                      <td className="px-4 py-3 text-xs tabular-nums text-muted-foreground">
                        {m.endDate ? formatDate(m.endDate) : "—"}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={payBadge.variant}>
                          {payBadge.label}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={STATUS_BADGE[m.status]} className="capitalize">
                          {m.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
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
                          <Link href={m.invoiceId ? `/payments?invoice=${m.invoiceId}` : "/payments"}>
                            <Button size="sm" variant="outline" className="text-xs">
                              Collect Fee
                            </Button>
                          </Link>
                        </div>
                      </td>
                    </DataTableRow>
                  );
                })}
              </DataTableBody>
            </DataTable>
          </Card>
        </>
      )}

      {/* Quick Enrollment Dialog / Mobile Bottom Sheet */}
      <Dialog
        open={showAdd}
        onClose={closeEnrollment}
        title={review ? "Review enrollment" : "Add member details"}
        description={review ? "Step 2 of 3 · Check the plan and fee before saving." : "Step 1 of 3 · Enter the member details and choose a plan."}
      >
        {errorMsg ? <p role="alert" className="mb-3 text-sm text-red-700 dark:text-red-300">{errorMsg}</p> : null}
        {review ? <div className="space-y-4">
          <section className="rounded-xl border border-border bg-surface-muted p-4" aria-label="Member and membership">
            <p className="font-semibold break-words">{review.values.fullName}</p>
            <p className="mt-1 text-sm text-muted-foreground">{review.values.phone}</p>
            <dl className="mt-2 grid grid-cols-2 gap-3 text-sm">
              <div><dt className="text-muted-foreground">Plan</dt><dd className="font-semibold break-words">{review.plan.name}</dd></div>
              <div><dt className="text-muted-foreground">Duration</dt><dd className="font-semibold">{review.quote.durationDays} days</dd></div>
              <div><dt className="text-muted-foreground">Starts</dt><dd>{review.values.startDate}</dd></div>
              <div><dt className="text-muted-foreground">Expires</dt><dd>{calculateSubscriptionEndDate(review.values.startDate, review.quote.durationDays)}</dd></div>
              {review.values.bloodGroup ? <div><dt className="text-muted-foreground">Blood group</dt><dd>{review.values.bloodGroup}</dd></div> : null}
              {review.values.address ? <div className="col-span-2"><dt className="text-muted-foreground">Address</dt><dd className="break-words whitespace-pre-wrap">{review.values.address}</dd></div> : null}
            </dl>
          </section>
          <dl className="space-y-2 rounded-xl border border-border p-4 text-sm tabular-nums" aria-label="Fee summary">
            <div className="flex justify-between gap-2"><dt>Plan fee</dt><dd>{money(review.quote.planMinor / 100)}</dd></div>
            {review.quote.setupMinor > 0 ? <div className="flex justify-between gap-2"><dt>One-time setup fee</dt><dd>{money(review.quote.setupMinor / 100)}</dd></div> : null}
            <div className="flex justify-between gap-2 border-t border-border pt-2 text-base font-bold"><dt>Total due</dt><dd>{money(reviewTotal)}</dd></div>
          </dl>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" disabled={isPending} onClick={() => { setReview(null); setErrorMsg(null); }}>Edit details</Button>
            <Button type="button" disabled={isPending} onClick={onConfirmEnrollment}>
              {isPending ? "Saving enrollment…" : reviewTotal > 0 ? "Enroll & continue to payment" : "Confirm enrollment"}
            </Button>
          </div>
        </div> : <form onSubmit={handleSubmit(onReview)} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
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
              <Label htmlFor="mem-phone">Mobile Number</Label>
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
                {planOptions.length === 0 ? (
                  <option value="">Create a plan first</option>
                ) : (
                  planOptions.map((plan) => (
                    <option key={plan.id} value={plan.id}>
                      {plan.name} ({plan.durationDays}d)
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="mem-start">Start Date</Label>
              <Input id="mem-start" type="date" {...register("startDate")} />
              {errors.startDate ? <p role="alert" className="text-xs text-red-700 dark:text-red-300">{errors.startDate.message}</p> : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="mem-blood-group">Blood group (optional)</Label>
              <select id="mem-blood-group" className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm"
                {...register("bloodGroup")}>
                <option value="">Not provided</option>
                {bloodGroups.map((group) => <option key={group} value={group}>{group}</option>)}
              </select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="mem-address">Address (optional)</Label>
              <textarea id="mem-address" rows={2} maxLength={240} autoComplete="street-address"
                className="min-h-16 w-full rounded-lg border border-border bg-surface p-3 text-sm focus-visible:ring-2 focus-visible:ring-ring" {...register("address")} />
              {errors.address ? <p role="alert" className="text-xs text-red-700 dark:text-red-300">{errors.address.message}</p> : null}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={closeEnrollment}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isPending || planOptions.length === 0}
            >
              Review plan & fee
            </Button>
          </div>
        </form>}
      </Dialog>
    </div>
  );
}
