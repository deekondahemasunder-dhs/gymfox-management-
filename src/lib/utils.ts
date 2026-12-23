import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Merge Tailwind CSS class names safely. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Format a monetary amount using the gym's configured currency. */
export function formatCurrency(
  amount: number,
  currency: string = "INR",
  locale: string = "en-IN",
  maximumFractionDigits = 0,
): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits,
  }).format(amount);
}

/** Format an ISO date string into a readable short date. */
export function formatDate(
  date: string | Date,
  locale: string = "en-IN",
): string {
  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(typeof date === "string" ? new Date(date) : date);
}
