"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  getAuthContext,
  isSupabaseConfigured,
  resolvePostAuthRoute,
} from "@/lib/auth/session";
import { writeAuditLog } from "@/lib/security/audit";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  forgotPasswordSchema,
  loginSchema,
  signupSchema,
  type ForgotPasswordInput,
  type LoginInput,
  type SignupInput,
} from "./schemas";

export interface ActionResult {
  ok: boolean;
  message?: string;
  redirectTo?: string;
}

async function getClientKey(prefix: string, email: string): Promise<string> {
  const hdrs = await headers();
  const ip = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  return `${prefix}:${ip}:${email.toLowerCase()}`;
}

export async function signInAction(input: LoginInput): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const rl = checkRateLimit(
    await getClientKey("login", parsed.data.email),
    10,
    60_000,
  );
  if (!rl.allowed) {
    return {
      ok: false,
      message: `Too many login attempts. Try again in ${rl.retryAfterSeconds}s.`,
    };
  }

  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      message:
        "Supabase environment variables are not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return { ok: false, message: error.message };
  }

  await writeAuditLog({
    actorId: data.user?.id,
    action: "auth.login",
    entityType: "user",
    entityId: data.user?.id,
  });

  const ctx = await getAuthContext();
  return {
    ok: true,
    redirectTo: ctx ? resolvePostAuthRoute(ctx) : "/onboarding",
  };
}

export async function signUpAction(input: SignupInput): Promise<ActionResult> {
  const parsed = signupSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const rl = checkRateLimit(
    await getClientKey("signup", parsed.data.email),
    5,
    60_000,
  );
  if (!rl.allowed) {
    return {
      ok: false,
      message: `Too many signup attempts. Try again in ${rl.retryAfterSeconds}s.`,
    };
  }

  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      message:
        "Supabase environment variables are not configured yet. Add them to .env.local to create accounts.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${appUrl}/auth/callback`,
      data: {
        full_name: parsed.data.fullName,
        phone: parsed.data.phone ?? "",
      },
    },
  });

  if (error) {
    return { ok: false, message: error.message };
  }

  if (data.session) {
    return { ok: true, redirectTo: "/onboarding" };
  }

  return {
    ok: true,
    message: "Account created. Check your email to verify and continue.",
  };
}

export async function forgotPasswordAction(
  input: ForgotPasswordInput,
): Promise<ActionResult> {
  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid email" };
  }

  const rl = checkRateLimit(
    await getClientKey("forgot", parsed.data.email),
    5,
    60_000,
  );
  if (!rl.allowed) {
    return {
      ok: false,
      message: `Too many requests. Try again in ${rl.retryAfterSeconds}s.`,
    };
  }

  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      message: "Supabase is not configured yet in this local environment.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const { error } = await supabase.auth.resetPasswordForEmail(
    parsed.data.email,
    { redirectTo: `${appUrl}/auth/callback?next=/login` },
  );

  if (error) {
    return { ok: false, message: error.message };
  }

  return {
    ok: true,
    message: "If an account exists for that email, a reset link has been sent.",
  };
}

export async function signOutAction(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  }
  redirect("/login");
}
