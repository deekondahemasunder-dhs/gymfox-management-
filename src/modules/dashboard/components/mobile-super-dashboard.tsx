"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight, Camera, ChevronRight, Megaphone, RotateCcw } from "lucide-react";
import {
  AddMemberIllustration,
  AllServicesIllustration,
  AttendanceIllustration,
  CollectFeeIllustration,
  EnquiriesIllustration,
  ExpensesIllustration,
  RenewalsIllustration,
  RevenueWalletIllustration,
  TrainersIllustration,
} from "@/components/icons/service-illustrations";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatCurrency } from "@/lib/utils";
import type { OwnerDashboardData } from "@/modules/dashboard/queries";

const BANNER_STORAGE_KEY = "gymfox-custom-banner";

const subscribeBanner = (cb: () => void) => {
  window.addEventListener("gymfox-banner", cb);
  return () => window.removeEventListener("gymfox-banner", cb);
};

const QUICK_SERVICES = [
  {
    label: "Add Member",
    href: "/members",
    bgClass: "bg-[#FFF3EB] dark:bg-orange-950/50",
    Icon: AddMemberIllustration,
  },
  {
    label: "Collect Fee",
    href: "/payments",
    bgClass: "bg-[#ECFDF5] dark:bg-emerald-950/50",
    Icon: CollectFeeIllustration,
  },
  {
    label: "Attendance",
    href: "/attendance",
    bgClass: "bg-[#EFF6FF] dark:bg-blue-950/50",
    Icon: AttendanceIllustration,
  },
  {
    label: "Renewals",
    href: "/members",
    bgClass: "bg-[#F5F3FF] dark:bg-purple-950/50",
    Icon: RenewalsIllustration,
  },
  {
    label: "Trainers",
    href: "/trainers",
    bgClass: "bg-[#FEF2F2] dark:bg-red-950/50",
    Icon: TrainersIllustration,
  },
  {
    label: "Enquiries",
    href: "/crm",
    bgClass: "bg-[#ECFEFF] dark:bg-cyan-950/50",
    Icon: EnquiriesIllustration,
  },
  {
    label: "Expenses",
    href: "/reports",
    bgClass: "bg-[#FFFBEB] dark:bg-amber-950/50",
    Icon: ExpensesIllustration,
  },
  {
    label: "All Services",
    href: "/settings",
    bgClass: "bg-[#F1F5F9] dark:bg-slate-800/80",
    Icon: AllServicesIllustration,
  },
] as const;

export function MobileSuperDashboard({ data }: { data: OwnerDashboardData }) {
  const [editOpen, setEditOpen] = useState(false);
  const [urlDraft, setUrlDraft] = useState("");

  const customBanner = useSyncExternalStore(
    subscribeBanner,
    () => window.localStorage.getItem(BANNER_STORAGE_KEY) ?? "",
    () => "",
  );

  const bannerSrc = customBanner || "/images/gym-banner-hero.svg";

  const saveBanner = (nextUrl: string) => {
    const clean = nextUrl.trim();
    if (clean) {
      window.localStorage.setItem(BANNER_STORAGE_KEY, clean);
    } else {
      window.localStorage.removeItem(BANNER_STORAGE_KEY);
    }
    window.dispatchEvent(new Event("gymfox-banner"));
    setEditOpen(false);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        saveBanner(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="min-w-0 space-y-3 overflow-x-hidden lg:hidden">
      {/* 1. Welcome Hero Banner (compact 132px height, gym name as main heading, welcome above) */}
      <section className="relative h-[132px] overflow-hidden rounded-2xl bg-[#0B1220] text-white shadow-sm">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={bannerSrc}
          alt={`${data.gymName} studio banner`}
          className="absolute inset-0 h-full w-full object-cover object-right opacity-90"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0B1220] via-[#0B1220]/88 to-[#0B1220]/30"
        />
        <div className="relative z-10 flex h-full flex-col justify-between p-3.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-orange-300">
                Welcome, {data.userName}
              </p>
              <h1 className="mt-0.5 truncate text-lg font-bold tracking-tight text-white">
                {data.gymName}
              </h1>
            </div>

            <button
              type="button"
              onClick={() => {
                setUrlDraft(customBanner);
                setEditOpen(true);
              }}
              aria-label="Edit gym banner image"
              title="Edit banner"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white backdrop-blur-xs hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6A00] cursor-pointer"
            >
              <Camera className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-300">
            <span>
              Today&apos;s check-ins:{" "}
              <strong className="text-white tabular-nums">
                {data.metrics.todaysAttendance}
              </strong>
            </span>
            <Link
              href="/attendance"
              className="inline-flex items-center gap-1 font-semibold text-[#FF6A00]"
            >
              Quick Scan <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* 2. Paytm-Inspired 4-Column Quick Services Grid (25-30% larger semi-3D icons) */}
      <section className="rounded-2xl border border-border bg-surface p-3 shadow-xs">
        <div className="mb-2.5 flex items-center justify-between px-0.5">
          <h2 className="text-sm font-bold tracking-tight text-foreground">
            Quick Services
          </h2>
          <Link
            href="/settings"
            className="text-xs font-semibold text-primary hover:underline"
          >
            View all
          </Link>
        </div>

        <div className="grid grid-cols-4 gap-x-2 gap-y-2.5">
          {QUICK_SERVICES.map((svc) => {
            const Icon = svc.Icon;
            return (
              <Link
                key={svc.label}
                href={svc.href}
                className="flex flex-col items-center gap-1 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xl"
              >
                <span
                  className={`flex h-[60px] w-[60px] items-center justify-center rounded-[17px] border border-black/5 shadow-2xs transition-transform active:scale-95 ${svc.bgClass}`}
                >
                  <Icon className="h-[46px] w-[46px]" />
                </span>
                <span className="line-clamp-1 text-[11px] font-semibold leading-tight text-foreground">
                  {svc.label}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 3. Business Overview: Compact Soft-Orange Revenue Card + 3 Pastel Metric Cards */}
      <section className="space-y-2 rounded-2xl border border-border bg-surface p-3 shadow-xs">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-sm font-bold tracking-tight text-foreground">
            Business Overview
          </h2>
          {!data.isLive ? (
            <Badge variant="warning">Sample</Badge>
          ) : null}
        </div>

        {/* Compact Soft-Orange Revenue Card */}
        <Link
          href="/payments"
          className="flex items-center justify-between rounded-2xl border border-orange-200/80 bg-[#FFF3EB] p-3.5 transition-colors hover:border-primary/50 dark:border-primary/30 dark:bg-primary-tint"
        >
          <div>
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Revenue This Month
            </p>
            <p className="mt-0.5 text-2xl font-bold tracking-tight tabular-nums text-[#0B1220] dark:text-white">
              {formatCurrency(data.metrics.revenueThisMonth, data.currency)}
            </p>
            <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#C2410C] dark:text-orange-300">
              Open fee ledger <ChevronRight className="h-3.5 w-3.5" />
            </p>
          </div>
          <RevenueWalletIllustration className="h-14 w-14 shrink-0" />
        </Link>

        {/* 3 Smaller Pastel Metric Cards */}
        <div className="grid grid-cols-3 gap-2">
          <Link
            href="/members"
            className="rounded-xl border border-emerald-200/70 bg-[#ECFDF5] p-3 dark:border-emerald-900/50 dark:bg-emerald-950/40"
          >
            <p className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
              Members
            </p>
            <p className="mt-1 text-lg font-bold tabular-nums text-foreground">
              {data.metrics.activeMembers}
            </p>
            <p className="text-[10px] text-emerald-700 dark:text-emerald-400">
              Active
            </p>
          </Link>

          <Link
            href="/payments"
            className="rounded-xl border border-amber-200/70 bg-[#FFFBEB] p-3 dark:border-amber-900/50 dark:bg-amber-950/40"
          >
            <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-300">
              Pending
            </p>
            <p className="mt-1 truncate text-lg font-bold tabular-nums text-foreground">
              {formatCurrency(data.metrics.pendingPaymentsAmount, data.currency)}
            </p>
            <p className="text-[10px] text-amber-700 dark:text-amber-400">
              {data.metrics.pendingPaymentsCount} dues
            </p>
          </Link>

          <Link
            href="/members"
            className="rounded-xl border border-purple-200/70 bg-[#F5F3FF] p-3 dark:border-purple-900/50 dark:bg-purple-950/40"
          >
            <p className="text-[11px] font-semibold text-purple-800 dark:text-purple-300">
              Expiring
            </p>
            <p className="mt-1 text-lg font-bold tabular-nums text-foreground">
              {data.metrics.expiringMemberships}
            </p>
            <p className="text-[10px] text-purple-700 dark:text-purple-400">
              Next 7 days
            </p>
          </Link>
        </div>
      </section>

      {/* 4. Compact Promotional Growth Banner */}
      <section className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-3.5 shadow-xs">
        <div className="flex items-center gap-3 min-w-0">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-tint text-primary">
            <Megaphone className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-foreground">
              Boost Renewals &amp; Walk-Ins
            </p>
            <p className="truncate text-[11px] text-muted-foreground">
              Automate WhatsApp reminders &amp; list on Marketplace
            </p>
          </div>
        </div>
        <Link href="/whatsapp" className="shrink-0">
          <Button size="sm" className="gap-1 rounded-xl px-3">
            Launch
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </Link>
      </section>

      {/* Editable Banner Modal / Bottom Sheet */}
      <Dialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Customize Gym Banner"
        description="Upload a studio photo or paste an image URL"
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="banner-file">Upload Image (Saved Locally)</Label>
            <Input
              id="banner-file"
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="pt-2"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="banner-url">Or Image URL</Label>
            <Input
              id="banner-url"
              type="url"
              placeholder="https://..."
              value={urlDraft}
              onChange={(e) => setUrlDraft(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => saveBanner("")}
              className="gap-1.5"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Default
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => saveBanner(urlDraft)}
            >
              Save Banner
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
