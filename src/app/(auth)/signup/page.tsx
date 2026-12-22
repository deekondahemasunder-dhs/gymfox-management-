"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { Lock, Mail, Phone, User } from "lucide-react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signUpAction } from "@/modules/auth/actions";
import { AuthShell } from "@/modules/auth/components/auth-shell";
import { signupSchema, type SignupInput } from "@/modules/auth/schemas";

export default function SignupPage() {
  const router = useRouter();
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    null,
  );
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignupInput>({
    resolver: zodResolver(signupSchema),
    defaultValues: { fullName: "", email: "", phone: "", password: "" },
  });

  const onSubmit = (values: SignupInput) => {
    setFeedback(null);
    startTransition(async () => {
      const res = await signUpAction(values);
      if (!res.ok) {
        setFeedback({ ok: false, text: res.message ?? "Signup failed." });
        return;
      }
      if (res.redirectTo) {
        router.push(res.redirectTo);
        router.refresh();
        return;
      }
      setFeedback({
        ok: true,
        text: res.message ?? "Account created. Verify your email to continue.",
      });
    });
  };

  return (
    <AuthShell
      title="Create Your Account"
      subtitle="Launch your gym on GYMFOX in minutes"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {feedback ? (
          <div
            role="alert"
            className={
              feedback.ok
                ? "rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700"
                : "rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            }
          >
            {feedback.text}
          </div>
        ) : null}

        <div className="space-y-1.5">
          <Label htmlFor="fullName">Full Name</Label>
          <div className="relative">
            <User className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
            <Input
              id="fullName"
              placeholder="Sandeep Kumar"
              className="pl-10"
              {...register("fullName")}
            />
          </div>
          {errors.fullName ? (
            <p className="text-xs text-red-600">{errors.fullName.message}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="email">Email Address</Label>
          <div className="relative">
            <Mail className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
            <Input
              id="email"
              type="email"
              placeholder="owner@yourgym.com"
              className="pl-10"
              {...register("email")}
            />
          </div>
          {errors.email ? (
            <p className="text-xs text-red-600">{errors.email.message}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="phone">Phone (Optional)</Label>
          <div className="relative">
            <Phone className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
            <Input
              id="phone"
              type="tel"
              placeholder="+91 98765 43210"
              className="pl-10"
              {...register("phone")}
            />
          </div>
          {errors.phone ? (
            <p className="text-xs text-red-600">{errors.phone.message}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Lock className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
            <Input
              id="password"
              type="password"
              placeholder="At least 8 characters"
              className="pl-10"
              {...register("password")}
            />
          </div>
          {errors.password ? (
            <p className="text-xs text-red-600">{errors.password.message}</p>
          ) : null}
        </div>

        <Button type="submit" size="lg" className="w-full" disabled={isPending}>
          {isPending ? "Creating account..." : "Create Account"}
        </Button>

        <p className="pt-2 text-center text-xs text-muted-foreground">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-primary hover:underline">
            Login
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
