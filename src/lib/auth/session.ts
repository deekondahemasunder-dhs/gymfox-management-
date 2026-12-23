import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { isPreviewMode } from "@/lib/auth/preview";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export { isPreviewMode } from "@/lib/auth/preview";

export type GymRole =
  | "gym_owner"
  | "branch_manager"
  | "staff"
  | "trainer"
  | "member";

export interface TenantMembership {
  gymId: string;
  branchId: string | null;
  role: GymRole;
  gymName: string;
  currency: string;
  onboardingCompleted: boolean;
}

export interface AuthContext {
  userId: string;
  email: string;
  fullName: string;
  isSuperAdmin: boolean;
  hasGymMembership: boolean;
  memberships: TenantMembership[];
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}

/** Resolve current authenticated user and their tenant memberships from Supabase. */
export async function getAuthContext(): Promise<AuthContext | null> {
  await connection();

  if (!isSupabaseConfigured()) {
    return null;
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const [profileResult, membershipResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, is_super_admin")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("gym_users")
      .select("gym_id, branch_id, role, status, gyms(name, currency, status, onboarding_completed), branch:branches!gym_users_branch_id_fkey(status)")
      .eq("user_id", user.id)
      .order("gym_id"),
  ]);

  if (profileResult.error || membershipResult.error) {
    throw new Error("Could not verify workspace access.");
  }

  const profile = profileResult.data;
  const gymUsers = membershipResult.data ?? [];
  const memberships: TenantMembership[] = [];
  for (const row of gymUsers) {
    const gymInfo = Array.isArray(row.gyms) ? row.gyms[0] : row.gyms;
    if (row.status !== "active" || !gymInfo || gymInfo.status === "suspended") {
      continue;
    }
    const branch = Array.isArray(row.branch) ? row.branch[0] : row.branch;
    if (!["gym_owner", "member"].includes(row.role) && branch?.status !== "active") continue;
    memberships.push({
      gymId: row.gym_id as string,
      branchId: row.role === "gym_owner" ? null : row.branch_id,
      role: row.role as GymRole,
      gymName: (gymInfo?.name as string | undefined) ?? "GYMFOX Studio",
      currency: (gymInfo?.currency as string | undefined) ?? "INR",
      onboardingCompleted: Boolean(gymInfo?.onboarding_completed),
    });
  }

  return {
    userId: user.id,
    email: user.email ?? "",
    fullName:
      (profile?.full_name as string | undefined) ||
      (user.user_metadata?.full_name as string | undefined) ||
      "",
    isSuperAdmin: Boolean(profile?.is_super_admin),
    hasGymMembership: gymUsers.length > 0,
    memberships,
  };
}

/** Require an authenticated session or redirect to /login. */
export async function requireAuth(): Promise<AuthContext> {
  const ctx = await getAuthContext();
  if (!ctx) {
    redirect("/login");
  }
  return ctx;
}

/** Reads and writes select the same workspace before checking its role. */
export function getActiveMembership(
  ctx: AuthContext | null,
  allowedRoles?: readonly GymRole[],
): TenantMembership | undefined {
  const membership = ctx?.memberships[0];
  if (membership && (!allowedRoles || allowedRoles.includes(membership.role))) {
    return membership;
  }
}

export async function requireWorkspaceRole(allowedRoles: readonly GymRole[]) {
  if (isPreviewMode()) return null;
  const ctx = await requireAuth();
  const membership = getActiveMembership(ctx, allowedRoles);
  if (!membership) redirect(resolvePostAuthRoute(ctx));
  return membership;
}

/** Compute the default landing route for a user based on role & onboarding state. */
export function resolvePostAuthRoute(ctx: AuthContext): string {
  if (ctx.isSuperAdmin) {
    return "/meru";
  }
  const primary = getActiveMembership(ctx);
  if (!primary) return ctx.hasGymMembership ? "/welcome" : "/onboarding";
  if (!primary.onboardingCompleted && primary.role === "gym_owner") {
    return "/onboarding";
  }
  if (primary.role === "member") {
    return "/check-in";
  }
  return "/dashboard";
}
