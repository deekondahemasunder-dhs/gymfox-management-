import { BRAND } from "@/config/brand";
import { cn } from "@/lib/utils";

interface GymFoxLogoProps {
  variant?: "dark" | "light";
  compact?: boolean;
  hideSubtitle?: boolean;
  className?: string;
}

/**
 * Refined GYMFOX geometric fox-head vector mark + wordmark.
 * Matches the sharp ear, cheek-fur, and snout geometry from the GYMFOX brand sheet.
 * Never includes the registered trademark symbol.
 */
export function GymFoxLogo({
  variant = "light",
  compact = false,
  hideSubtitle = false,
  className,
}: GymFoxLogoProps) {
  const isDarkBg = variant === "dark";

  return (
    <div className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <svg
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className={cn(compact ? "h-8 w-8" : "h-9 w-9", "shrink-0")}
      >
        {/* Back / right ear */}
        <path d="M29 10L39 20L27 24L29 10Z" fill="#D94E00" />
        {/* Front / left ear & crown */}
        <path d="M15 9L28 21L46 21L38 11L29 18L15 9Z" fill="#FF6A00" />
        {/* Main head & swept mane */}
        <path
          d="M11 19L23 30L14 48L24 44L34 40L52 34L47 22L28 21L11 19Z"
          fill="#FF6A00"
        />
        {/* Dynamic fur accent */}
        <path d="M11 26L21 35L17 45L11 26Z" fill="#0B1220" opacity="0.22" />
        {/* White / contrasting cheek & muzzle */}
        <path
          d="M27 31L48 33L52 34L38 42L24 46L19 52L27 31Z"
          fill={isDarkBg ? "#FFFFFF" : "#F8FAFC"}
        />
        {/* Cheek outline on light bg */}
        {!isDarkBg ? (
          <path
            d="M27 31L48 33L38 42L24 46"
            stroke="#0B1220"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        ) : null}
        {/* Nose */}
        <path d="M47 32L54 34L48 38L47 32Z" fill="#0B1220" />
        {/* Sharp eye */}
        <path d="M31 27L38 28.5L33.5 31L31 27Z" fill="#0B1220" />
      </svg>

      {!compact && (
        <div className="flex flex-col leading-none">
          <span className="text-lg font-bold tracking-tight italic">
            <span
              className={
                isDarkBg ? "text-white" : "text-[#0B1220] dark:text-white"
              }
            >
              GYM
            </span>
            <span className={isDarkBg ? "text-primary" : "text-[#B64500] dark:text-primary"}>FOX</span>
          </span>
          {!hideSubtitle ? (
            <span
              className={cn(
                "mt-0.5 text-[9px] font-semibold tracking-[0.18em] uppercase",
                isDarkBg
                  ? "text-slate-400"
                  : "text-slate-500 dark:text-slate-400",
              )}
            >
              {BRAND.subName}
            </span>
          ) : null}
        </div>
      )}
    </div>
  );
}

/** Attribution badge for MERU Technologies. */
export function MeruBadge({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 text-xs font-medium text-slate-400",
        className,
      )}
    >
      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white/10 text-[11px] font-bold text-white">
        M
      </span>
      {!compact ? <span className="truncate">{BRAND.parentCompany}</span> : null}
    </div>
  );
}
