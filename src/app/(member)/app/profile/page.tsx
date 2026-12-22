import Link from "next/link";
import {
  Calendar,
  CreditCard,
  QrCode,
  Receipt,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { GymFoxLogo, MeruBadge } from "@/components/brand/gymfox-logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const PAYMENT_HISTORY = [
  {
    id: "INV-2026-1041",
    date: "15 Dec 2026",
    label: "Quarterly Pro Renewal",
    amount: "₹4,500",
    status: "Paid",
  },
  {
    id: "INV-2026-0792",
    date: "15 Sep 2026",
    label: "Quarterly Pro",
    amount: "₹4,500",
    status: "Paid",
  },
] as const;

export default function MemberProfilePage() {
  return (
    <div className="space-y-4">
      <Card id="qr-pass" className="bg-secondary text-white">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-base text-white">
            <QrCode className="h-4 w-4 text-primary" />
            Gym Entry QR Pass
          </CardTitle>
          <Badge variant="success">Active</Badge>
        </CardHeader>
        <CardContent className="flex flex-col items-center text-center">
          <div className="rounded-2xl bg-white p-3.5">
            <svg viewBox="0 0 100 100" className="h-28 w-28" aria-label="Member QR">
              <rect width="100" height="100" fill="#FFFFFF" />
              <rect x="8" y="8" width="24" height="24" fill="#0B1220" />
              <rect x="13" y="13" width="14" height="14" fill="#FFFFFF" />
              <rect x="17" y="17" width="6" height="6" fill="#FF6A00" />
              <rect x="68" y="8" width="24" height="24" fill="#0B1220" />
              <rect x="73" y="13" width="14" height="14" fill="#FFFFFF" />
              <rect x="77" y="17" width="6" height="6" fill="#FF6A00" />
              <rect x="8" y="68" width="24" height="24" fill="#0B1220" />
              <rect x="13" y="73" width="14" height="14" fill="#FFFFFF" />
              <rect x="17" y="77" width="6" height="6" fill="#FF6A00" />
              <rect x="42" y="36" width="16" height="16" fill="#FF6A00" />
              <rect x="44" y="66" width="18" height="10" fill="#0B1220" />
            </svg>
          </div>
          <p className="mt-3 font-mono text-xs text-slate-300">
            Code: GF-1041 • Indiranagar Branch
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CreditCard className="h-4 w-4 text-primary" />
            Active Membership
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Plan</span>
            <span className="font-semibold">Quarterly Pro</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Valid Until</span>
            <span className="flex items-center gap-1.5 font-semibold">
              <Calendar className="h-3.5 w-3.5 text-primary" />
              15 Mar 2027
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Access</span>
            <span className="flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <ShieldCheck className="h-3.5 w-3.5" />
              Verified
            </span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <UserCheck className="h-4 w-4 text-primary" />
            Assigned Trainer
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Coach</span>
            <span className="font-semibold">Coach Arjun</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Specialization</span>
            <span className="font-medium">Strength &amp; Conditioning</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Slot</span>
            <span className="font-medium">Mon–Sat • 7:00 AM</span>
          </div>
        </CardContent>
      </Card>

      <Card id="payments">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Receipt className="h-4 w-4 text-primary" />
            Payment History
          </CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-border">
          {PAYMENT_HISTORY.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0 text-sm"
            >
              <div>
                <p className="font-semibold text-foreground">{item.label}</p>
                <p className="text-xs text-muted-foreground">
                  {item.id} • {item.date}
                </p>
              </div>
              <div className="text-right">
                <p className="font-bold tabular-nums">{item.amount}</p>
                <Badge variant="success">{item.status}</Badge>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="flex flex-col items-center gap-3 pt-2">
        <Link href="/dashboard" className="w-full">
          <Button variant="outline" className="w-full">
            Switch to Owner Dashboard
          </Button>
        </Link>
        <GymFoxLogo variant="light" compact />
        <MeruBadge className="text-muted-foreground [&>span:first-child]:bg-secondary [&>span:first-child]:text-white" />
      </div>
    </div>
  );
}
