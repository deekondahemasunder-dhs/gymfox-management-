import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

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

  const [{ data: profile }, { data: gymUsers }] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, is_super_admin")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("gym_users")
      .select("gym_id, branch_id, role, gyms(name, currency, onboarding_completed)")
      .eq("user_id", user.id)
      .eq("status", "active"),
  ]);

  const memberships: TenantMembership[] = (gymUsers ?? []).map((row) => {
    const gymInfo = Array.isArray(row.gyms) ? row.gyms[0] : row.gyms;
    return {
      gymId: row.gym_id as string,
      branchId: (row.branch_id as string | null) ?? null,
      role: row.role as GymRole,
      gymName: (gymInfo?.name as string | undefined) ?? "GYMFOX Studio",
      currency: (gymInfo?.currency as string | undefined) ?? "INR",
      onboardingCompleted: Boolean(gymInfo?.onboarding_completed),
    };
  });

  return {
    userId: user.id,
    email: user.email ?? "",
    fullName:
      (profile?.full_name as string | undefined) ||
      (user.user_metadata?.full_name as string | undefined) ||
      "",
    isSuperAdmin: Boolean(profile?.is_super_admin),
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

/** Compute the default landing route for a user based on role & onboarding state. */
export function resolvePostAuthRoute(ctx: AuthContext): string {
  if (ctx.isSuperAdmin) {
    return "/meru";
  }
  if (ctx.memberships.length === 0) {
    return "/onboarding";
  }
  const primary = ctx.memberships[0];
  if (!primary.onboardingCompleted && primary.role === "gym_owner") {
    return "/onboarding";
  }
  if (primary.role === "member") {
    return "/app/home";
  }
  return "/dashboard";
}
