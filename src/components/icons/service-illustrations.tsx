import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

/** 1. Add Member — Polished Semi-3D Orange Duotone */
export function AddMemberIllustration(props: IconProps) {
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" {...props}>
      <defs>
        <linearGradient id="gf-orange" x1="8" y1="6" x2="34" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF8A33" />
          <stop offset="100%" stopColor="#EA580C" />
        </linearGradient>
      </defs>
      {/* Soft depth shadow */}
      <ellipse cx="21" cy="40" rx="13" ry="3" fill="#FF6A00" opacity="0.18" />
      {/* Shoulders */}
      <path
        d="M7 37C7 29.8 13.3 24 21 24C28.7 24 35 29.8 35 37C35 38.7 33.7 40 32 40H10C8.3 40 7 38.7 7 37Z"
        fill="#FDBA74"
      />
      <path
        d="M7 37C7 31.5 11.5 26.8 17.5 25C15.5 28 14.5 32.5 14.5 40H10C8.3 40 7 38.7 7 37Z"
        fill="#FB923C"
        opacity="0.45"
      />
      {/* Head */}
      <circle cx="21" cy="15" r="8" fill="url(#gf-orange)" />
      <circle cx="18.5" cy="12.5" r="2.2" fill="#FFFFFF" opacity="0.35" />
      {/* Plus badge */}
      <circle cx="35.5" cy="28.5" r="8.5" fill="#0B1220" />
      <circle cx="35.5" cy="28.5" r="7.5" stroke="#FFFFFF" strokeOpacity="0.15" strokeWidth="1" />
      <path
        d="M35.5 24.5V32.5M31.5 28.5H39.5"
        stroke="#FFFFFF"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** 2. Collect Fee — Polished Semi-3D Emerald Green Duotone */
export function CollectFeeIllustration(props: IconProps) {
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" {...props}>
      <defs>
        <linearGradient id="gf-green" x1="6" y1="10" x2="38" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#047857" />
        </linearGradient>
      </defs>
      <ellipse cx="23" cy="40" rx="15" ry="2.8" fill="#059669" opacity="0.18" />
      {/* Back card flap */}
      <rect x="9" y="8" width="26" height="12" rx="4" fill="#6EE7B7" />
      {/* Main wallet body */}
      <rect x="5" y="13" width="34" height="24" rx="6" fill="url(#gf-green)" />
      <rect x="5" y="17" width="34" height="5" fill="#064E3B" opacity="0.35" />
      {/* Clasp */}
      <rect x="27" y="21" width="15" height="10" rx="4" fill="#A7F3D0" />
      <circle cx="32.5" cy="26" r="2.4" fill="#064E3B" />
    </svg>
  );
}

/** 3. Attendance — Polished Semi-3D Royal Blue Duotone */
export function AttendanceIllustration(props: IconProps) {
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" {...props}>
      <defs>
        <linearGradient id="gf-blue" x1="6" y1="6" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
      </defs>
      <ellipse cx="24" cy="42" rx="14" ry="2.5" fill="#2563EB" opacity="0.16" />
      <rect x="7" y="7" width="15" height="15" rx="4" fill="url(#gf-blue)" />
      <rect x="11.5" y="11.5" width="6" height="6" rx="1.5" fill="#FFFFFF" />
      <rect x="26" y="7" width="15" height="15" rx="4" fill="#93C5FD" />
      <rect x="30.5" y="11.5" width="6" height="6" rx="1.5" fill="#2563EB" />
      <rect x="7" y="26" width="15" height="15" rx="4" fill="#93C5FD" />
      <rect x="11.5" y="30.5" width="6" height="6" rx="1.5" fill="#2563EB" />
      <rect x="26" y="26" width="15" height="15" rx="4" fill="#1E3A8A" />
      <path
        d="M30 33.5L32.8 36.2L37.5 31"
        stroke="#FFFFFF"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** 4. Renewals — Polished Semi-3D Purple Duotone */
export function RenewalsIllustration(props: IconProps) {
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" {...props}>
      <defs>
        <linearGradient id="gf-purple" x1="8" y1="8" x2="38" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#6D28D9" />
        </linearGradient>
      </defs>
      <ellipse cx="24" cy="42" rx="14" ry="2.5" fill="#7C3AED" opacity="0.16" />
      <rect x="7" y="9" width="34" height="30" rx="7" fill="#DDD6FE" />
      <path
        d="M7 16C7 12.1 10.1 9 14 9H34C37.9 9 41 12.1 41 16V19H7V16Z"
        fill="url(#gf-purple)"
      />
      <rect x="15" y="6" width="4" height="7" rx="2" fill="#4C1D95" />
      <rect x="29" y="6" width="4" height="7" rx="2" fill="#4C1D95" />
      <path
        d="M31.5 29.5C30.2 32.5 27.1 34.3 23.6 33.9C19.8 33.5 17 30.2 17.4 26.4C17.8 23 20.6 20.6 24 20.6C26.5 20.6 28.8 22 29.9 24"
        stroke="#4C1D95"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        d="M31.5 20.5V25H27"
        stroke="#4C1D95"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** 5. Trainers — Polished Semi-3D Red Duotone */
export function TrainersIllustration(props: IconProps) {
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" {...props}>
      <defs>
        <linearGradient id="gf-red" x1="6" y1="12" x2="42" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#EF4444" />
          <stop offset="100%" stopColor="#B91C1C" />
        </linearGradient>
      </defs>
      <ellipse cx="24" cy="39" rx="16" ry="2.6" fill="#DC2626" opacity="0.16" />
      <rect x="17" y="21" width="14" height="6" rx="2" fill="#7F1D1D" />
      <rect x="5" y="15" width="6" height="18" rx="3" fill="url(#gf-red)" />
      <rect x="37" y="15" width="6" height="18" rx="3" fill="url(#gf-red)" />
      <rect x="11" y="11" width="7" height="26" rx="3.5" fill="#FCA5A5" />
      <rect x="30" y="11" width="7" height="26" rx="3.5" fill="#FCA5A5" />
      <rect x="12.5" y="13" width="2" height="22" rx="1" fill="#FFFFFF" opacity="0.45" />
      <rect x="31.5" y="13" width="2" height="22" rx="1" fill="#FFFFFF" opacity="0.45" />
    </svg>
  );
}

/** 6. Enquiries — Polished Semi-3D Cyan Duotone */
export function EnquiriesIllustration(props: IconProps) {
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" {...props}>
      <defs>
        <linearGradient id="gf-cyan" x1="7" y1="7" x2="41" y2="39" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#22D3EE" />
          <stop offset="100%" stopColor="#0891B2" />
        </linearGradient>
      </defs>
      <ellipse cx="24" cy="42" rx="14" ry="2.5" fill="#0891B2" opacity="0.16" />
      <path
        d="M7 14C7 10.1 10.1 7 14 7H34C37.9 7 41 10.1 41 14V27C41 30.9 37.9 34 34 34H19L10 41V34C8.2 32.8 7 30.2 7 27V14Z"
        fill="url(#gf-cyan)"
      />
      <circle cx="17" cy="20.5" r="2.8" fill="#FFFFFF" />
      <circle cx="24" cy="20.5" r="2.8" fill="#FFFFFF" />
      <circle cx="31" cy="20.5" r="2.8" fill="#164E63" />
    </svg>
  );
}

/** 7. Expenses — Polished Semi-3D Amber Duotone */
export function ExpensesIllustration(props: IconProps) {
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" {...props}>
      <defs>
        <linearGradient id="gf-amber" x1="9" y1="7" x2="36" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>
      <ellipse cx="22" cy="42" rx="13" ry="2.5" fill="#D97706" opacity="0.18" />
      <path
        d="M9 8C9 6.3 10.3 5 12 5H30C31.7 5 33 6.3 33 8V38L28.5 35L24 38L19.5 35L15 38L9 35V8Z"
        fill="#FDE68A"
      />
      <rect x="14" y="12" width="14" height="3.5" rx="1.75" fill="#D97706" />
      <rect x="14" y="19" width="10" height="3.5" rx="1.75" fill="#78350F" />
      <circle cx="33" cy="33" r="8" fill="url(#gf-amber)" />
      <path
        d="M33 29V37M29.5 33.5L33 37L36.5 33.5"
        stroke="#FFFFFF"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** 8. All Services — Polished Semi-3D Slate Duotone */
export function AllServicesIllustration(props: IconProps) {
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" {...props}>
      <ellipse cx="24" cy="42" rx="14" ry="2.4" fill="#475569" opacity="0.16" />
      <rect x="7" y="7" width="15" height="15" rx="4.5" fill="#475569" />
      <rect x="26" y="7" width="15" height="15" rx="4.5" fill="#CBD5E1" />
      <rect x="7" y="26" width="15" height="15" rx="4.5" fill="#CBD5E1" />
      <rect x="26" y="26" width="15" height="15" rx="4.5" fill="#0B1220" />
      <circle cx="33.5" cy="33.5" r="2.5" fill="#FF6A00" />
    </svg>
  );
}

/** Large Semi-3D Duotone Wallet Illustration for Compact Revenue Card */
export function RevenueWalletIllustration(props: IconProps) {
  return (
    <svg viewBox="0 0 56 56" fill="none" aria-hidden="true" {...props}>
      <defs>
        <linearGradient id="gf-wallet" x1="6" y1="12" x2="46" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF8533" />
          <stop offset="100%" stopColor="#EA580C" />
        </linearGradient>
      </defs>
      <ellipse cx="27" cy="47" rx="18" ry="3" fill="#FF6A00" opacity="0.2" />
      <path
        d="M12 10H36C38.2 10 40 11.8 40 14V17H10V12C10 10.9 10.9 10 12 10Z"
        fill="#FDBA74"
      />
      <rect x="6" y="14" width="40" height="30" rx="8" fill="url(#gf-wallet)" />
      <rect x="32" y="23" width="18" height="12" rx="4" fill="#0B1220" />
      <circle cx="38" cy="29" r="2.6" fill="#FF6A00" />
    </svg>
  );
}
