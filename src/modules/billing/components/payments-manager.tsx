"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  CheckCircle2,
  CreditCard,
  FileText,
  Plus,
  Printer,
  ShieldCheck,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { EmptyState } from "@/components/feedback/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DataTable,
  DataTableBody,
  DataTableHead,
  DataTableRow,
} from "@/components/ui/table";
import { formatCurrency, formatDate } from "@/lib/utils";
import { createRequestId } from "@/lib/request-id";
import {
  createInvoiceAction,
  recordManualPaymentAction,
  startStripeCheckoutAction,
} from "@/modules/billing/actions";
import {
  createInvoiceSchema,
  type CreateInvoiceInput,
  type InvoiceRecord,
} from "@/modules/billing/schemas";
import {
  calculateInvoiceTotal,
  resolveInvoiceStatus,
  type InvoiceStatus,
} from "@/modules/billing/utils";

const STATUS_BADGE: Record<
  InvoiceStatus,
  "success" | "warning" | "danger" | "info" | "neutral"
> = {
  paid: "success",
  partial: "warning",
  unpaid: "danger",
  draft: "neutral",
  void: "neutral",
};

function balanceFor(invoice: InvoiceRecord) {
  return Math.max(0, Math.round(invoice.totalAmount * 100) - Math.round(invoice.amountPaid * 100)) / 100;
}

export function PaymentsManager({
  initialInvoices,
  currency,
  stripeEnabled,
  selectedInvoiceId,
}: {
  initialInvoices: InvoiceRecord[];
  currency: string;
  stripeEnabled: boolean;
  selectedInvoiceId?: string;
}) {
  const selected = initialInvoices.find((invoice) => invoice.id === selectedInvoiceId);
  const initialPayment = selected && ["unpaid", "partial"].includes(selected.status) && balanceFor(selected) > 0 ? selected : null;
  const [invoices, setInvoices] = useState<InvoiceRecord[]>(initialInvoices);
  const [filter, setFilter] = useState<"all" | InvoiceStatus>("all");
  const [showCreate, setShowCreate] = useState(false);
  const [payingInvoice, setPayingInvoice] = useState<InvoiceRecord | null>(initialPayment);
  const [payAmount, setPayAmount] = useState<number>(initialPayment ? Math.min(balanceFor(initialPayment), 1_000_000) : 0);
  const [payMethod, setPayMethod] = useState<
    "cash" | "upi" | "card" | "bank_transfer"
  >("upi");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const paymentRequest = useRef<{ details: string; id: string } | null>(null);
  const selectedInvoice = invoices.find((invoice) => invoice.id === selectedInvoiceId);
  const money = (amount: number) => formatCurrency(amount, currency, "en-IN", 2);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<CreateInvoiceInput>({
    resolver: zodResolver(createInvoiceSchema),
    defaultValues: {
      memberName: "",
      itemLabel: "Quarterly Membership",
      subtotal: 4000,
      discountAmount: 0,
      taxAmount: 0,
      dueDate: "",
    },
  });

  useEffect(() => {
    setValue("dueDate", new Date().toISOString().slice(0, 10));
  }, [setValue]);

  const filtered = useMemo(() => {
    if (filter === "all") return invoices;
    return invoices.filter((inv) => inv.status === filter);
  }, [invoices, filter]);

  const summary = useMemo(() => {
    const collected = invoices.reduce((s, i) => s + i.amountPaid, 0);
    const pending = invoices.reduce(
      (s, i) => s + Math.max(0, i.totalAmount - i.amountPaid),
      0,
    );
    const paidCount = invoices.filter((i) => i.status === "paid").length;
    return { collected, pending, paidCount };
  }, [invoices]);

  const onCreateInvoice = (values: CreateInvoiceInput) => {
    setErrorMsg(null);
    startTransition(async () => {
      const res = await createInvoiceAction(values);
      if (!res.ok) {
        setErrorMsg(res.message ?? "Could not create invoice.");
        return;
      }
      const total = calculateInvoiceTotal(
        values.subtotal,
        values.discountAmount,
        values.taxAmount,
      );
      setInvoices((prev) => [
        res.invoice ?? {
          id: `inv-${Date.now()}`,
          invoiceNumber: `INV-${Math.floor(100000 + Math.random() * 899999)}`,
          memberName: values.memberName,
          itemLabel: values.itemLabel,
          totalAmount: total,
          amountPaid: 0,
          dueDate: values.dueDate,
          status: "unpaid",
        },
        ...prev,
      ]);
      reset({
        memberName: "",
        itemLabel: "Quarterly Membership",
        subtotal: 4000,
        discountAmount: 0,
        taxAmount: 0,
        dueDate: new Date().toISOString().slice(0, 10),
      });
      setShowCreate(false);
    });
  };

  const onRecordPayment = () => {
    if (!payingInvoice || payAmount <= 0) return;
    setErrorMsg(null);
    startTransition(async () => {
      try {
        const details = JSON.stringify([payingInvoice.id, payAmount, payMethod]);
        if (paymentRequest.current?.details !== details) paymentRequest.current = { details, id: createRequestId() };
        const res = await recordManualPaymentAction({
          invoiceId: payingInvoice.id,
          amount: payAmount,
          method: payMethod,
          requestId: paymentRequest.current.id,
        });
        if (!res.ok) {
          setErrorMsg(res.message ?? "Could not record payment.");
          return;
        }
        setInvoices((prev) =>
          prev.map((inv) => {
            if (inv.id !== payingInvoice.id) return inv;
            const nextPaid = inv.amountPaid + payAmount;
            return {
              ...inv,
              ...(res.settlement ?? {
                amountPaid: nextPaid,
                status: resolveInvoiceStatus(inv.totalAmount, nextPaid),
              }),
            };
          }),
        );
        paymentRequest.current = null;
        setPayingInvoice(null);
      } catch {
        setErrorMsg("Could not confirm the payment. Retry this request.");
      }
    });
  };

  const onStartCheckout = () => {
    if (!payingInvoice) return;
    setErrorMsg(null);
    startTransition(async () => {
      try {
        const res = await startStripeCheckoutAction(payingInvoice.id);
        if (!res.checkoutUrl) {
          setErrorMsg(res.message ?? "Could not open Stripe checkout.");
          return;
        }
        window.location.assign(res.checkoutUrl);
      } catch {
        setErrorMsg("Could not open Stripe checkout. Retry this request.");
      }
    });
  };

  return (
    <div className="space-y-5">
      {selectedInvoiceId ? selectedInvoice ? (
        <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold">Step 3 of 3 · Payment</h2>
            <p className="text-sm text-muted-foreground">{selectedInvoice.memberName} · {selectedInvoice.invoiceNumber}</p>
            <p className="mt-1 font-semibold tabular-nums">Total {money(selectedInvoice.totalAmount)} · Balance {money(balanceFor(selectedInvoice))}</p>
          </div>
          {balanceFor(selectedInvoice) > 0 && ["unpaid", "partial"].includes(selectedInvoice.status) ? (
            <Button type="button" onClick={() => {
              setPayingInvoice(selectedInvoice);
              setPayAmount(Math.min(balanceFor(selectedInvoice), 1_000_000));
              setErrorMsg(null);
            }}>Record payment</Button>
          ) : <Badge variant={STATUS_BADGE[selectedInvoice.status]} className="capitalize">{selectedInvoice.status}</Badge>}
        </Card>
      ) : <p role="status" className="rounded-xl border border-border bg-surface p-4 text-sm">This invoice is unavailable in your current workspace.</p> : null}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
            Payments &amp; Invoices
          </h1>
          <p className="text-sm text-muted-foreground">
            Track dues, record manual payments, and print invoices
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="gap-1.5"
          >
            <Printer className="h-4 w-4" />
            Print View
          </Button>
          <Button
            size="sm"
            onClick={() => setShowCreate(true)}
            className="gap-1.5"
          >
            <Plus className="h-4 w-4" />
            New Invoice
          </Button>
        </div>
      </div>

      {/* Summary KPIs */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center justify-between p-4 sm:p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Total Collected
              </p>
              <p className="mt-1 text-xl font-bold tabular-nums text-emerald-700 sm:text-2xl">
                {money(summary.collected)}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-4 sm:p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Pending Dues
              </p>
              <p className="mt-1 text-xl font-bold tabular-nums text-primary sm:text-2xl">
                {money(summary.pending)}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-tint text-primary">
              <CreditCard className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-4 sm:p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Settled Invoices
              </p>
              <p className="mt-1 text-xl font-bold tabular-nums sm:text-2xl">
                {summary.paidCount} / {invoices.length}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <FileText className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>
      </section>

      <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs text-emerald-900">
        <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
        <span>
          Online gateway payments transition to <strong>Paid</strong> only via
          HMAC-verified server webhooks. Staff entries are audit-logged as{" "}
          <code>manual_staff</code>.
        </span>
      </div>

      {errorMsg ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
        >
          {errorMsg}
        </div>
      ) : null}

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {(["all", "unpaid", "partial", "paid", "void"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`min-h-11 rounded-full px-3.5 text-xs font-semibold capitalize focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer ${
              filter === tab
                ? "bg-secondary text-white"
                : "border border-border bg-surface text-muted-foreground hover:bg-surface-muted hover:text-foreground"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No invoices found"
          description="Create an invoice to start collecting and tracking gym payments."
          actionLabel="New Invoice"
          onAction={() => setShowCreate(true)}
        />
      ) : (
        <>
          {/* Mobile Invoice Cards (< lg) */}
          <div className="space-y-3 lg:hidden">
            {filtered.map((inv) => {
              const balance = balanceFor(inv);
              return (
                <Card key={inv.id} className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-foreground">
                        {inv.memberName}
                      </p>
                      <p className="font-mono text-xs text-muted-foreground">
                        {inv.invoiceNumber} • {inv.itemLabel}
                      </p>
                    </div>
                    <Badge variant={STATUS_BADGE[inv.status]}>
                      {inv.status.toUpperCase()}
                    </Badge>
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl border border-border bg-surface-muted p-2.5 text-xs">
                    <div>
                      <p className="text-[10px] text-muted-foreground">Total</p>
                      <p className="font-bold tabular-nums">
                        {money(inv.totalAmount)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-muted-foreground">Paid</p>
                      <p className="font-bold tabular-nums text-emerald-700">
                        {money(inv.amountPaid)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-muted-foreground">Due</p>
                      <p className="font-medium tabular-nums">
                        {formatDate(inv.dueDate)}
                      </p>
                    </div>
                  </div>

                  {balance > 0 && inv.status !== "void" ? (
                    <Button
                      size="sm"
                      className="mt-3 w-full"
                      onClick={() => {
                        setPayingInvoice(inv);
                        setPayAmount(Math.min(balance, 1_000_000));
                      }}
                    >
                      Record Payment ({money(balance)})
                    </Button>
                  ) : null}
                </Card>
              );
            })}
          </div>

          {/* Desktop Data Table (>= lg) */}
          <Card className="hidden overflow-hidden lg:block">
            <DataTable>
              <DataTableHead>
                <tr>
                  <th className="px-4 py-3">Invoice</th>
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Paid</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </DataTableHead>
              <DataTableBody>
                {filtered.map((inv) => {
                  const balance = balanceFor(inv);
                  return (
                    <DataTableRow key={inv.id}>
                      <td className="px-4 py-3">
                        <p className="font-mono text-xs font-semibold">
                          {inv.invoiceNumber}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {inv.itemLabel}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-medium">{inv.memberName}</td>
                      <td className="px-4 py-3 font-semibold tabular-nums">
                        {money(inv.totalAmount)}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-emerald-700">
                        {money(inv.amountPaid)}
                      </td>
                      <td className="px-4 py-3 text-xs tabular-nums text-muted-foreground">
                        {formatDate(inv.dueDate)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={STATUS_BADGE[inv.status]}>
                          {inv.status.toUpperCase()}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {balance > 0 && inv.status !== "void" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setPayingInvoice(inv);
                                setPayAmount(Math.min(balance, 1_000_000));
                            }}
                          >
                            Record Pay
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            Settled
                          </span>
                        )}
                      </td>
                    </DataTableRow>
                  );
                })}
              </DataTableBody>
            </DataTable>
          </Card>
        </>
      )}

      {/* Create Invoice Dialog */}
      <Dialog
        open={showCreate}
        onClose={() => setShowCreate(false)}
        title="Create Invoice"
        description="Issue a membership or POS invoice"
      >
        <form
          onSubmit={handleSubmit(onCreateInvoice)}
          className="space-y-4"
          noValidate
        >
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="inv-member">Member Name</Label>
              <Input
                id="inv-member"
                placeholder="Priya N"
                {...register("memberName")}
              />
              {errors.memberName ? (
                <p className="text-xs text-red-600">
                  {errors.memberName.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="inv-item">Description</Label>
              <Input id="inv-item" {...register("itemLabel")} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="inv-sub">Subtotal ({currency})</Label>
              <Input
                id="inv-sub"
                type="number"
                {...register("subtotal", { valueAsNumber: true })}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="inv-disc">Discount ({currency})</Label>
              <Input
                id="inv-disc"
                type="number"
                {...register("discountAmount", { valueAsNumber: true })}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="inv-tax">Tax ({currency})</Label>
              <Input
                id="inv-tax"
                type="number"
                {...register("taxAmount", { valueAsNumber: true })}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="inv-due">Due Date</Label>
              <Input id="inv-due" type="date" {...register("dueDate")} />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowCreate(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Creating..." : "Create Invoice"}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Record Manual Payment Dialog */}
      <Dialog
        open={Boolean(payingInvoice)}
        onClose={() => setPayingInvoice(null)}
        title={`Record Payment — ${payingInvoice?.invoiceNumber ?? ""}`}
        description={payingInvoice?.memberName}
      >
        <div className="space-y-4">
          {payingInvoice ? <p className="rounded-lg bg-surface-muted p-3 text-sm font-medium tabular-nums">
            Invoice total {money(payingInvoice.totalAmount)} · Balance {money(balanceFor(payingInvoice))}
          </p> : null}
          <div className="space-y-1.5">
            <Label htmlFor="pay-amt">Amount ({currency})</Label>
            <Input
              id="pay-amt"
              type="number"
              min="0.01"
              step="0.01"
              value={payAmount}
              onChange={(e) => setPayAmount(Number(e.target.value) || 0)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pay-method">Payment Method</Label>
            <select
              id="pay-method"
              value={payMethod}
              onChange={(e) =>
                setPayMethod(
                  e.target.value as "cash" | "upi" | "card" | "bank_transfer",
                )
              }
              className="flex h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm"
            >
              <option value="upi">UPI (Offline / Verified)</option>
              <option value="cash">Cash</option>
              <option value="card">Card POS</option>
              <option value="bank_transfer">Bank Transfer</option>
            </select>
          </div>
          {errorMsg ? <p role="alert" className="text-sm text-red-600">{errorMsg}</p> : null}
          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPayingInvoice(null)}
              disabled={isPending}
            >
              Cancel
            </Button>
            {stripeEnabled && (
              <Button type="button" variant="outline" onClick={onStartCheckout} disabled={isPending}>
                Open Stripe Checkout
              </Button>
            )}
            <Button onClick={onRecordPayment} disabled={isPending}>
              Confirm Payment
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
