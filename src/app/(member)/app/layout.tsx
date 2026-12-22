import { Suspense, type ReactNode } from "react";
import { LoadingSkeleton } from "@/components/feedback/states";
import { MemberShell } from "@/components/layout/member-shell";
import { isSupabaseConfigured, requireAuth } from "@/lib/auth/session";

async function MemberAuthGate({ children }: { children: ReactNode }) {
  if (!isSupabaseConfigured()) {
    return <MemberShell memberName="Sandeep">{children}</MemberShell>;
  }

  const ctx = await requireAuth();
  const displayName = ctx.fullName?.split(" ")[0] || "Member";
  return <MemberShell memberName={displayName}>{children}</MemberShell>;
}

export default function MemberAppLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto min-h-screen max-w-md bg-background p-4">
          <LoadingSkeleton className="h-14 w-full mb-4" />
          <LoadingSkeleton className="h-44 w-full" />
        </div>
      }
    >
      <MemberAuthGate>{children}</MemberAuthGate>
    </Suspense>
  );
}
