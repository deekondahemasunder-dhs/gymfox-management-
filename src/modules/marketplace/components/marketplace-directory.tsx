"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Dumbbell, MapPin, Search } from "lucide-react";
import { useForm } from "react-hook-form";
import { GymFoxLogo, MeruBadge } from "@/components/brand/gymfox-logo";
import { EmptyState } from "@/components/feedback/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatCurrency } from "@/lib/utils";
import { submitTrialEnquiryAction } from "@/modules/marketplace/actions";
import {
  trialEnquirySchema,
  type MarketplaceGymCard,
  type TrialEnquiryInput,
} from "@/modules/marketplace/schemas";

export function MarketplaceDirectory({
  gyms,
}: {
  gyms: MarketplaceGymCard[];
}) {
  const [query, setQuery] = useState("");
  const [cityFilter, setCityFilter] = useState("all");
  const [selectedGym, setSelectedGym] = useState<MarketplaceGymCard | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    null,
  );
  const [isPending, startTransition] = useTransition();

  const cities = useMemo(
    () => Array.from(new Set(gyms.map((g) => g.city))),
    [gyms],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return gyms.filter((g) => {
      const matchCity = cityFilter === "all" || g.city === cityFilter;
      const matchQ =
        !q ||
        g.name.toLowerCase().includes(q) ||
        g.area.toLowerCase().includes(q) ||
        g.amenities.some((a) => a.toLowerCase().includes(q));
      return matchCity && matchQ;
    });
  }, [gyms, query, cityFilter]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<TrialEnquiryInput>({
    resolver: zodResolver(trialEnquirySchema),
  });

  const openTrialForm = (gym: MarketplaceGymCard) => {
    setSelectedGym(gym);
    setFeedback(null);
    reset({
      gymId: gym.gymId,
      gymName: gym.name,
      fullName: "",
      phone: "",
      email: "",
      notes: "",
      website: "",
    });
  };

  const onSubmitTrial = (values: TrialEnquiryInput) => {
    setFeedback(null);
    startTransition(async () => {
      const res = await submitTrialEnquiryAction(values);
      setFeedback({ ok: res.ok, text: res.message });
      if (res.ok) {
        setSelectedGym(null);
      }
    });
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Public Marketplace Header */}
      <header className="border-b border-border bg-surface px-4 py-4 sm:px-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <GymFoxLogo variant="light" />
            <Badge variant="default" className="hidden sm:inline-flex">
              Gym Discovery Marketplace
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/login">
              <Button variant="outline" size="sm">
                Gym Login
              </Button>
            </Link>
            <Link href="/signup">
              <Button size="sm">List Your Gym</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <div className="rounded-2xl bg-secondary p-6 text-white sm:p-8">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Find Verified Gyms &amp; Fitness Studios Near You
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-300">
            Compare transparent membership plans, amenities, and book a free
            trial session directly with the studio.
          </p>

          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by gym name, area, or amenity (CrossFit, Sauna...)"
                className="border-white/15 bg-white text-foreground pl-10"
              />
            </div>
            <select
              aria-label="Filter by city"
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              className="h-11 rounded-lg border border-white/15 bg-white px-3.5 text-sm font-medium text-foreground"
            >
              <option value="all">All Cities</option>
              {cities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        {feedback ? (
          <div
            role="status"
            className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium ${
              feedback.ok
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{feedback.text}</span>
          </div>
        ) : null}

        {selectedGym ? (
          <Card className="border-primary/40">
            <CardHeader>
              <CardTitle>
                Book Free Trial — {selectedGym.name}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={handleSubmit(onSubmitTrial)}
                className="grid grid-cols-1 gap-4 sm:grid-cols-2"
                noValidate
              >
                <input type="hidden" {...register("gymId")} />
                <input type="hidden" {...register("gymName")} />
                <input
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  className="hidden"
                  {...register("website")}
                />

                <div className="space-y-1.5">
                  <Label htmlFor="tr-user-name">Your Name</Label>
                  <Input
                    id="tr-user-name"
                    placeholder="Ananya Rao"
                    {...register("fullName")}
                  />
                  {errors.fullName ? (
                    <p className="text-xs text-red-600">
                      {errors.fullName.message}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="tr-user-phone">Phone Number</Label>
                  <Input
                    id="tr-user-phone"
                    type="tel"
                    placeholder="+91 98450 11223"
                    {...register("phone")}
                  />
                  {errors.phone ? (
                    <p className="text-xs text-red-600">
                      {errors.phone.message}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="tr-user-notes">Preferred Time / Goal</Label>
                  <Input
                    id="tr-user-notes"
                    placeholder="Morning 7 AM trial, strength training"
                    {...register("notes")}
                  />
                </div>

                <div className="flex justify-end gap-2 sm:col-span-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setSelectedGym(null)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isPending}>
                    {isPending ? "Sending..." : "Request Free Trial"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        ) : null}

        {filtered.length === 0 ? (
          <EmptyState
            title="No gyms match your search"
            description="Try a different city or clear your search filter."
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((gym) => (
              <Card key={gym.gymId} className="flex flex-col justify-between">
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-lg">{gym.name}</CardTitle>
                      <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                        <MapPin className="h-3.5 w-3.5 text-primary" />
                        {gym.area}, {gym.city}
                      </p>
                    </div>
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-tint text-primary">
                      <Dumbbell className="h-4 w-4" />
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-xs leading-relaxed text-slate-600">
                    {gym.headline}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {gym.amenities.map((a) => (
                      <Badge key={a} variant="neutral">
                        {a}
                      </Badge>
                    ))}
                  </div>
                  <div className="flex items-center justify-between border-t border-border pt-3">
                    <div>
                      <p className="text-[11px] text-muted-foreground">
                        Starting from
                      </p>
                      <p className="text-base font-bold tabular-nums">
                        {formatCurrency(gym.startingPrice, gym.currency)}/mo
                      </p>
                    </div>
                    <Button size="sm" onClick={() => openTrialForm(gym)}>
                      Book Free Trial
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>

      <footer className="mx-auto flex max-w-6xl justify-center py-6">
        <MeruBadge className="text-slate-500 [&>span:first-child]:bg-secondary [&>span:first-child]:text-white" />
      </footer>
    </div>
  );
}
