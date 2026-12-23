import { Suspense, type ReactNode } from "react";
import { LoadingSkeleton } from "@/components/feedback/states";
import { MemberShell } from "@/components/layout/member-shell";
import { getMemberWorkspace } from "@/modules/members/member-workspace";

async function MemberAuthGate({ children }: { children: ReactNode }) {
  const workspace = await getMemberWorkspace();
  return <MemberShell memberName={workspace?.member?.full_name || workspace?.ctx.fullName || "Member"}>{children}</MemberShell>;
}

export default function MemberAppLayout({ children }: { children: ReactNode }) {
  return <Suspense fallback={<div className="mx-auto max-w-lg space-y-4 p-4">
    <LoadingSkeleton className="h-14" />
    <LoadingSkeleton className="h-48" />
  </div>}><MemberAuthGate>{children}</MemberAuthGate></Suspense>;
}
