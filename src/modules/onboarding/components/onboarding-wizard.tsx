"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  MapPin,
  Rocket,
} from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatCurrency } from "@/lib/utils";
import { completeOnboardingAction } from "@/modules/onboarding/actions";
import {
  onboardingSchema,
  type OnboardingInput,
} from "@/modules/onboarding/schemas";

const STEPS = [
  { id: 1, title: "Gym Profile", icon: Building2 },
  { id: 2, title: "First Branch", icon: MapPin },
  { id: 3, title: "Initial Plans", icon: CreditCard },
  { id: 4, title: "Launch", icon: Rocket },
] as const;

const DEFAULT_PLANS: OnboardingInput["plans"] = [
  { name: "Monthly", durationDays: 30, price: 1500, enabled: true },
  { name: "Quarterly", durationDays: 90, price: 4000, enabled: true },
  { name: "Half Yearly", durationDays: 180, price: 7500, enabled: true },
  { name: "Yearly", durationDays: 365, price: 13500, enabled: true },
];

export function OnboardingWizard() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const {
    register,
    control,
    trigger,
    setValue,
    handleSubmit,
    formState: { errors },
  } = useForm<OnboardingInput>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      gymName: "",
      currency: "INR",
      timezone: "Asia/Kolkata",
      branchName: "Main Branch",
      branchCity: "",
      branchAddress: "",
      branchPhone: "",
      plans: DEFAULT_PLANS,
    },
  });

  const watchedValues = useWatch({ control });
  const currency = watchedValues.currency ?? "INR";
  const plans = watchedValues.plans ?? DEFAULT_PLANS;

  const handleNext = async () => {
    setServerError(null);
    if (step === 1) {
      const valid = await trigger(["gymName", "currency", "timezone"]);
      if (valid) setStep(2);
    } else if (step === 2) {
      const valid = await trigger([
        "branchName",
        "branchCity",
        "branchAddress",
        "branchPhone",
      ]);
      if (valid) setStep(3);
    } else if (step === 3) {
      const hasEnabled = plans.some((p) => p.enabled);
      if (!hasEnabled) {
        setServerError("Select at least one membership plan to continue.");
        return;
      }
      setStep(4);
    }
  };

  const onSubmit = (values: OnboardingInput) => {
    setServerError(null);
    startTransition(async () => {
      const res = await completeOnboardingAction(values);
      if (!res.ok) {
        setServerError(res.message ?? "Unable to complete onboarding.");
        return;
      }
      router.push(res.redirectTo ?? "/dashboard");
      router.refresh();
    });
  };

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      {/* Stepper */}
      <nav aria-label="Onboarding progress" className="grid grid-cols-4 gap-2">
        {STEPS.map((item) => {
          const Icon = item.icon;
          const isCompleted = step > item.id;
          const isCurrent = step === item.id;
          return (
            <div
              key={item.id}
              className={`flex flex-col items-center rounded-xl border p-3 text-center transition-colors ${
                isCurrent
                  ? "border-primary bg-primary-tint/60 text-foreground"
                  : isCompleted
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-border bg-surface text-muted-foreground"
              }`}
            >
              <span
                className={`mb-1.5 flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${
                  isCurrent
                    ? "bg-primary text-white"
                    : isCompleted
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-100 text-slate-500"
                }`}
              >
                {isCompleted ? <Check className="h-4 w-4" /> : <Icon className="h-3.5 w-3.5" />}
              </span>
              <span className="text-[11px] font-semibold sm:text-xs">
                {item.title}
              </span>
            </div>
          );
        })}
      </nav>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">
            {STEPS[step - 1]?.title}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
            {serverError ? (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
              >
                {serverError}
              </div>
            ) : null}

            {step === 1 ? (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="gymName">Gym / Studio Name</Label>
                  <Input
                    id="gymName"
                    placeholder="IronPeak Fitness Club"
                    {...register("gymName")}
                  />
                  {errors.gymName ? (
                    <p className="text-xs text-red-600">{errors.gymName.message}</p>
                  ) : null}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="currency">Billing Currency</Label>
                    <select
                      id="currency"
                      className="flex h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                      {...register("currency")}
                    >
                      <option value="INR">INR (₹)</option>
                      <option value="USD">USD ($)</option>
                      <option value="AED">AED</option>
                      <option value="GBP">GBP (£)</option>
                      <option value="EUR">EUR (€)</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="timezone">Timezone</Label>
                    <select
                      id="timezone"
                      className="flex h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                      {...register("timezone")}
                    >
                      <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                      <option value="Asia/Dubai">Asia/Dubai (GST)</option>
                      <option value="America/New_York">America/New_York (EST)</option>
                      <option value="Europe/London">Europe/London (GMT)</option>
                    </select>
                  </div>
                </div>
              </div>
            ) : null}

            {step === 2 ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="branchName">Branch Name</Label>
                    <Input id="branchName" {...register("branchName")} />
                    {errors.branchName ? (
                      <p className="text-xs text-red-600">{errors.branchName.message}</p>
                    ) : null}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="branchCity">City</Label>
                    <Input
                      id="branchCity"
                      placeholder="Bengaluru"
                      {...register("branchCity")}
                    />
                    {errors.branchCity ? (
                      <p className="text-xs text-red-600">{errors.branchCity.message}</p>
                    ) : null}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="branchAddress">Street Address</Label>
                  <Input
                    id="branchAddress"
                    placeholder="100 Feet Road, Indiranagar"
                    {...register("branchAddress")}
                  />
                  {errors.branchAddress ? (
                    <p className="text-xs text-red-600">{errors.branchAddress.message}</p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="branchPhone">Front Desk Phone</Label>
                  <Input
                    id="branchPhone"
                    type="tel"
                    placeholder="+91 98765 43210"
                    {...register("branchPhone")}
                  />
                  {errors.branchPhone ? (
                    <p className="text-xs text-red-600">{errors.branchPhone.message}</p>
                  ) : null}
                </div>
              </div>
            ) : null}

            {step === 3 ? (
              <div className="space-y-3">
                <p className="text-xs text-muted-foreground">
                  Customize your starting membership plans. You can add or edit plans anytime.
                </p>
                {plans.map((plan, index) => (
                  <div
                    key={plan.name}
                    className="flex flex-col gap-3 rounded-xl border border-border p-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <label className="flex items-center gap-2.5 text-sm font-medium">
                      <input
                        type="checkbox"
                        checked={plan.enabled}
                        onChange={(e) =>
                          setValue(`plans.${index}.enabled`, e.target.checked)
                        }
                        className="h-4 w-4 accent-[#FF6A00]"
                      />
                      <span>{plan.name}</span>
                      <Badge variant="neutral">{plan.durationDays} days</Badge>
                    </label>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">{currency}</span>
                      <Input
                        type="number"
                        min={0}
                        className="h-9 w-28 text-right tabular-nums"
                        value={plan.price}
                        onChange={(e) =>
                          setValue(
                            `plans.${index}.price`,
                            Math.max(0, Number(e.target.value) || 0),
                          )
                        }
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : null}

            {step === 4 ? (
              <div className="space-y-4 rounded-xl border border-border bg-surface-muted p-4 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Gym Name</span>
                  <span className="font-semibold">{watchedValues.gymName || "—"}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Primary Branch</span>
                  <span className="font-semibold">
                    {watchedValues.branchName} ({watchedValues.branchCity || "—"})
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Currency & Timezone</span>
                  <span className="font-semibold">
                    {currency} • {watchedValues.timezone}
                  </span>
                </div>
                <div className="border-t border-border pt-3">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Selected Plans
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {plans
                      .filter((p) => p.enabled)
                      .map((p) => (
                        <Badge key={p.name} variant="default">
                          {p.name}: {formatCurrency(p.price ?? 0, currency)}
                        </Badge>
                      ))}
                  </div>
                </div>
              </div>
            ) : null}

            <div className="flex items-center justify-between pt-2">
              {step > 1 ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep((s) => s - 1)}
                  className="gap-1"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Back
                </Button>
              ) : (
                <div />
              )}

              {step < 4 ? (
                <Button type="button" onClick={handleNext} className="gap-1">
                  Continue
                  <ChevronRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button type="submit" disabled={isPending} className="gap-1.5">
                  <Rocket className="h-4 w-4" />
                  {isPending ? "Launching Gym..." : "Launch My Gym"}
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
