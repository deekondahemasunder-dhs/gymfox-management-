import { getAuthContext, isSupabaseConfigured } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PaymentsManager } from "@/modules/billing/components/payments-manager";
import type { InvoiceRecord } from "@/modules/billing/schemas";
import type { InvoiceStatus } from "@/modules/billing/utils";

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

export default async function PaymentsPage() {
  let invoices: InvoiceRecord[] = PREVIEW_INVOICES;
  let currency = "INR";

  if (isSupabaseConfigured()) {
    const ctx = await getAuthContext();
    const activeGym = ctx?.memberships[0];
    if (activeGym) {
      currency = activeGym.currency;
      const supabase = await createSupabaseServerClient();
      const { data } = await supabase
        .from("invoices")
        .select(
          "id, invoice_number, total_amount, amount_paid, due_date, status, line_items",
        )
        .eq("gym_id", activeGym.gymId)
        .order("created_at", { ascending: false })
        .limit(100);

      invoices = (data ?? []).map((row) => {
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
  }

  return <PaymentsManager initialInvoices={invoices} currency={currency} />;
}
