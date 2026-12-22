import type { ReactNode } from "react";
import { MemberShell } from "@/components/layout/member-shell";
import { isSupabaseConfigured, requireAuth } from "@/lib/auth/session";

export default async function MemberAppLayout({
  children,
}: {
  children: ReactNode;
}) {
  if (!isSupabaseConfigured()) {
    return <MemberShell memberName="Sandeep">{children}</MemberShell>;
  }

  const ctx = await requireAuth();
  const displayName = ctx.fullName?.split(" ")[0] || "Member";
  return <MemberShell memberName={displayName}>{children}</MemberShell>;
}
