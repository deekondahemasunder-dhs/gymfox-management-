import { Suspense } from "react";
import { LoadingSkeleton } from "@/components/feedback/states";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { signOutAction } from "@/modules/auth/actions";
import { getMemberWorkspace } from "@/modules/members/member-workspace";

async function MemberProfileContent() {
  const data = await getMemberWorkspace();
  return <div className="space-y-4">
    <h1 className="text-2xl font-bold tracking-tight">Profile</h1>
    <section className="gf-card gf-panel space-y-2">
      <h2 className="font-bold">{data?.member?.full_name ?? data?.ctx.fullName ?? "Member"}</h2>
      {data ? <p className="text-sm text-muted-foreground">{data.gym.gymName}</p> : null}
      <Link className={buttonVariants({ variant: "outline" })} href="/app/home#payments">Payment history</Link>
    </section>
    {data ? <form action={signOutAction}><button className={buttonVariants({ variant: "outline" })}>Sign out</button></form> : null}
  </div>;
}

export default function MemberProfilePage() {
  return <Suspense fallback={<LoadingSkeleton className="h-48 w-full" />}><MemberProfileContent /></Suspense>;
}
