import { format, parseISO, isValid } from "date-fns";

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const inrDecimalFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const inrNavFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 4,
  maximumFractionDigits: 4,
});

export const MASKED_AMOUNT = "₹ •••••";
export const MASKED_AXIS = "•••";

export interface FormatINROptions {
  compact?: boolean;
  showSign?: boolean;
  decimals?: boolean;
}

export function formatINR(
  amount: number,
  options: FormatINROptions = {}
): string {
  const { compact = false, showSign = false, decimals = false } = options;
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : showSign && amount > 0 ? "+" : "";

  if (compact) {
    if (abs >= 1_00_00_000) {
      return `${sign}₹${(abs / 1_00_00_000).toFixed(2)} Cr`;
    }
    if (abs >= 1_00_000) {
      return `${sign}₹${(abs / 1_00_000).toFixed(2)} L`;
    }
    if (abs >= 1_000) {
      return `${sign}₹${(abs / 1_000).toFixed(1)}k`;
    }
    return `${sign}₹${Math.round(abs)}`;
  }

  const formatted = decimals
    ? inrDecimalFormatter.format(abs)
    : inrFormatter.format(Math.round(abs));
  return `${sign}${formatted}`;
}

/** Preserves 4 decimal places for mutual fund NAVs and weighted-average unit costs. */
export function formatNav(amount: number): string {
  return inrNavFormatter.format(amount);
}

/** Preserves up to 4–6 decimals for mutual fund units without premature rounding. */
export function formatUnits(qty: number, maxDecimals = 4): string {
  return new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  }).format(qty);
}

export function formatPercent(value: number, showSign = true): string {
  const sign = value > 0 && showSign ? "+" : "";
  return `${sign}${value.toFixed(1)}%`;
}

export function formatQuantity(qty: number): string {
  if (Number.isInteger(qty)) {
    return new Intl.NumberFormat("en-IN").format(qty);
  }
  return new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(qty);
}

export function formatDate(dateStr: string, pattern = "dd MMM yyyy"): string {
  const parsed = parseISO(dateStr);
  if (!isValid(parsed)) return dateStr;
  return format(parsed, pattern);
}

export function formatMonthLabel(monthKey: string): string {
  const parsed = parseISO(`${monthKey}-01`);
  if (!isValid(parsed)) return monthKey;
  return format(parsed, "MMM yyyy");
}

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
