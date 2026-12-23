import Link from "next/link";
import { GymFoxLogo } from "@/components/brand/gymfox-logo";
import { PrintedCheckIn } from "@/modules/attendance/components/printed-check-in";

export default function CheckInPage() {
  return (
    <main className="mx-auto min-h-screen max-w-md space-y-6 bg-background p-5 text-foreground">
      <GymFoxLogo variant="light" />
      <PrintedCheckIn />
      <nav aria-label="Member shortcuts" className="flex flex-wrap gap-4">
        <Link href="/check-in/history" className="gf-text-action">Attendance history</Link>
        <Link href="/app/home" className="gf-text-action">Member home</Link>
      </nav>
    </main>
  );
}
