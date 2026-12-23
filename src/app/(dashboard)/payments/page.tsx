import { Suspense } from "react";
import { z } from "zod";
import { LoadingSkeleton } from "@/components/feedback/states";
import { isPreviewMode, requireWorkspaceRole } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PaymentsManager } from "@/modules/billing/components/payments-manager";
import type { InvoiceRecord } from "@/modules/billing/schemas";
import type { InvoiceStatus } from "@/modules/billing/utils";
import { getStripeConfig } from "@/modules/billing/stripe";

const PREVIEW_INVOICES: InvoiceRecord[] = [
  {
    id: "inv-1",
    invoiceNumber: "INV-240901",
    memberName: "Priya N",
    itemLabel: "Membership Renewal (Quarterly)",
    totalAmount: 4500,
    amountPaid: 4500,
    dueDate: "2026-12-21",
    status: "paid",
  },
  {
    id: "inv-2",
    invoiceNumber: "INV-240902",
    memberName: "Rahul Kumar",
    itemLabel: "New Membership (Yearly)",
    totalAmount: 12000,
    amountPaid: 12000,
    dueDate: "2026-12-21",
    status: "paid",
  },
  {
    id: "inv-3",
    invoiceNumber: "INV-240903",
    memberName: "Anil Reddy",
    itemLabel: "Plan Upgrade (Half Yearly)",
    totalAmount: 7500,
    amountPaid: 3000,
    dueDate: "2026-12-28",
    status: "partial",
  },
  {
    id: "inv-4",
    invoiceNumber: "INV-240904",
    memberName: "Vikram Singh",
    itemLabel: "Monthly Membership",
    totalAmount: 1500,
    amountPaid: 0,
    dueDate: "2026-12-23",
    status: "unpaid",
  },
];

async function PaymentsContent({ searchParams }: { searchParams: Promise<{ invoice?: string }> }) {
  const activeGym = await requireWorkspaceRole(["gym_owner", "branch_manager", "staff"]);
  const requested = z.uuid().safeParse((await searchParams).invoice);
  let invoices: InvoiceRecord[] = isPreviewMode() ? PREVIEW_INVOICES : [];
  let currency = "INR";

  if (activeGym) {
    currency = activeGym.currency;
    const supabase = await createSupabaseServerClient();
    const invoiceQuery = () => supabase.from("invoices")
      .select("id, invoice_number, total_amount, amount_paid, due_date, status, line_items")
      .eq("gym_id", activeGym.gymId);
    const [list, requestedInvoice] = await Promise.all([
      invoiceQuery().order("created_at", { ascending: false }).limit(100),
      requested.success ? invoiceQuery().eq("id", requested.data).maybeSingle() : null,
    ]);
    const rows = list.data ?? [];
    const extra = requestedInvoice?.data;
    if (extra && !rows.some((row) => row.id === extra.id)) rows.unshift(extra);

    invoices = rows.map((row) => {
      const items = Array.isArray(row.line_items) ? row.line_items : [];
      const first = (items[0] as Record<string, unknown> | undefined) ?? {};
      return {
        id: row.id as string,
        invoiceNumber: row.invoice_number as string,
        memberName: (first.memberName as string | undefined) ?? "Member",
        itemLabel: (first.label as string | undefined) ?? "Membership",
        totalAmount: Number(row.total_amount),
        amountPaid: Number(row.amount_paid),
        dueDate: row.due_date as string,
        status: row.status as InvoiceStatus,
      };
    });
  }

  return (
    <PaymentsManager
      initialInvoices={invoices}
      currency={currency}
      selectedInvoiceId={requested.success ? requested.data : undefined}
      stripeEnabled={Boolean(activeGym && getStripeConfig() && process.env.SUPABASE_SERVICE_ROLE_KEY)}
    />
  );
}
export default function PaymentsPage({ searchParams }: { searchParams: Promise<{ invoice?: string }> }) {
  return <Suspense fallback={<LoadingSkeleton className="h-48 w-full" />}><PaymentsContent searchParams={searchParams} /></Suspense>;
}
