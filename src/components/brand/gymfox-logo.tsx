import { BRAND } from "@/config/brand";
import { cn } from "@/lib/utils";

interface GymFoxLogoProps {
  variant?: "dark" | "light";
  compact?: boolean;
  className?: string;
}

/**
 * Reusable GYMFOX vector brand mark + wordmark.
 * `variant="dark"` is for dark backgrounds (e.g., #0B1220 sidebar).
 * `variant="light"` is for light surfaces (e.g., #FFFFFF login/header).
 */
export function GymFoxLogo({
  variant = "light",
  compact = false,
  className,
}: GymFoxLogoProps) {
  const isDarkBg = variant === "dark";

  return (
    <div className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <svg
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className={cn(compact ? "h-8 w-8" : "h-10 w-10", "shrink-0")}
      >
        <path d="M14 10L26 24L47 19L39 8L30 18L14 10Z" fill="#FF6A00" />
        <path
          d="M11 18L22 31L15 50L30 43L52 35L47 22L26 24L11 18Z"
          fill="#FF6A00"
        />
        <path
          d="M26 32L47 33L33 47L19 52L26 32Z"
          fill={isDarkBg ? "#FFFFFF" : "#0B1220"}
        />
        <path d="M47 33L53 34L48 38L47 33Z" fill="#0B1220" />
        <path d="M31 28L37 29L33 32L31 28Z" fill="#0B1220" />
      </svg>

      {!compact && (
        <div className="flex flex-col leading-none">
          <span className="text-lg font-bold tracking-tight italic">
            <span className={isDarkBg ? "text-white" : "text-[#0B1220]"}>
              GYM
            </span>
            <span className="text-[#FF6A00]">FOX</span>
          </span>
          <span
            className={cn(
              "mt-0.5 text-[9px] font-semibold tracking-[0.18em] uppercase",
              isDarkBg ? "text-slate-400" : "text-slate-500",
            )}
          >
            {BRAND.subName}
          </span>
        </div>
      )}
    </div>
  );
}

/** Attribution badge for MERU Technologies. */
export function MeruBadge({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 text-xs font-medium text-slate-400",
        className,
      )}
    >
      <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-white/10 text-[10px] font-bold text-white">
        M
      </span>
      <span>{BRAND.parentCompany}</span>
    </div>
  );
}
