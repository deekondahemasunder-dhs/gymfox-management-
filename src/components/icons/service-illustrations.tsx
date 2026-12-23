import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

function ServiceIcon({ children, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="2.25"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...props}>
      {children}
    </svg>
  );
}

export function AddMemberIllustration(props: IconProps) {
  return (
    <ServiceIcon {...props}>
      <circle cx="16" cy="12" r="5.5" fill="currentColor" fillOpacity=".17" />
      <path d="M5 32v-2a8 8 0 0 1 8-8h6a8 8 0 0 1 5 1.8V32Z" fill="currentColor" fillOpacity=".14" />
      <path d="M31 22v12m-6-6h12" />
    </ServiceIcon>
  );
}

export function CollectFeeIllustration(props: IconProps) {
  return (
    <ServiceIcon {...props}>
      <path d="M6 14v-1a4 4 0 0 1 3.1-3.9L28 5l2 7" fill="currentColor" fillOpacity=".18" />
      <path d="M33 19v-3a4 4 0 0 0-4-4H10a4 4 0 0 0-4 4v13a4 4 0 0 0 4 4h19a4 4 0 0 0 4-4v-3" fill="currentColor" fillOpacity=".12" />
      <path d="M35 19h-8a3.5 3.5 0 1 0 0 7h8a1 1 0 0 0 1-1v-5a1 1 0 0 0-1-1Z" fill="currentColor" fillOpacity=".24" />
      <circle cx="27.5" cy="22.5" r="1.1" fill="currentColor" stroke="none" />
    </ServiceIcon>
  );
}

export function AttendanceIllustration(props: IconProps) {
  return (
    <ServiceIcon {...props}>
      <path d="M5 13V8a3 3 0 0 1 3-3h5m14 0h5a3 3 0 0 1 3 3v5m0 14v5a3 3 0 0 1-3 3h-5m-14 0H8a3 3 0 0 1-3-3v-5" />
      <path d="M12 12h6v6h-6zm10 0h6v6h-6zM12 22h6v6h-6z" fill="currentColor" fillOpacity=".18" strokeWidth="1.9" />
      <path d="M22 22h4v4h3m-7 3v-3" strokeWidth="1.9" />
    </ServiceIcon>
  );
}

export function RenewalsIllustration(props: IconProps) {
  return (
    <ServiceIcon {...props}>
      <rect x="6" y="8.5" width="28" height="25" rx="4" fill="currentColor" fillOpacity=".13" />
      <path d="M13 5v7m14-7v7M6 16h28" />
      <path d="M24.5 25a4.8 4.8 0 1 1-1.1-3.5m1.6-2v4h-4" />
    </ServiceIcon>
  );
}

export function TrainersIllustration(props: IconProps) {
  return (
    <ServiceIcon {...props}>
      <path d="M4.5 17v6M35.5 17v6M15 20h10" strokeWidth="2.6" />
      <rect x="8" y="10" width="7" height="20" rx="2.5" fill="currentColor" fillOpacity=".19" />
      <rect x="25" y="10" width="7" height="20" rx="2.5" fill="currentColor" fillOpacity=".19" />
    </ServiceIcon>
  );
}

export function EnquiriesIllustration(props: IconProps) {
  return (
    <ServiceIcon {...props}>
      <path d="M30 17h2a4 4 0 0 1 4 4v7a4 4 0 0 1-4 4h-1v4l-5-4h-5a4 4 0 0 1-4-4v-1" fill="currentColor" fillOpacity=".2" />
      <path d="M9 7h16a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H13l-6 4v-4.4A5 5 0 0 1 4 22V12a5 5 0 0 1 5-5Z" fill="currentColor" fillOpacity=".10" />
      <path d="M11 15h12m-12 5h8" />
    </ServiceIcon>
  );
}

export function ExpensesIllustration(props: IconProps) {
  return (
    <ServiceIcon {...props}>
      <path d="M8 5h24v29l-4-3-4 3-4-3-4 3-4-3-4 3Z" fill="currentColor" fillOpacity=".14" />
      <path d="M14 12h12m-12 5.5h12m-12 5.5h5m4 0h3" />
    </ServiceIcon>
  );
}

export function AllServicesIllustration(props: IconProps) {
  return (
    <ServiceIcon {...props}>
      <rect x="6" y="6" width="11" height="11" rx="2.5" fill="currentColor" fillOpacity=".2" />
      <rect x="23" y="6" width="11" height="11" rx="2.5" />
      <rect x="6" y="23" width="11" height="11" rx="2.5" />
      <rect x="23" y="23" width="11" height="11" rx="2.5" fill="currentColor" fillOpacity=".2" />
    </ServiceIcon>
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
