/**
 * Date helpers strictly anchored to Asia/Kolkata (IST) so dates never shift
 * backward/forward around UTC midnight when recording expenses, income, or trades.
 */

export const APP_TIMEZONE = "Asia/Kolkata";

const istDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: APP_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Returns today's date in Asia/Kolkata as "YYYY-MM-DD". */
export function getTodayIST(): string {
  return istDateFormatter.format(new Date());
}

/** Returns current month key in Asia/Kolkata as "YYYY-MM". */
export function getCurrentMonthIST(): string {
  return getTodayIST().slice(0, 7);
}

/** Returns current year in Asia/Kolkata as "YYYY". */
export function getCurrentYearIST(): string {
  return getTodayIST().slice(0, 4);
}
