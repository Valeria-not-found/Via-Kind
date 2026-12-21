/**
 * Locale-aware formatting. All dates, numbers and currencies go through these
 * helpers so a locale change applies everywhere.
 */
export const DEFAULT_LOCALE = "en-GB";

export function formatDate(iso: string | null | undefined, locale = DEFAULT_LOCALE, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) {
  if (!iso) return "";
  const d = new Date(iso.length === 7 ? `${iso}-01` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(locale, opts).format(d);
}

export function formatMonth(iso: string | null | undefined, locale = DEFAULT_LOCALE) {
  return formatDate(iso, locale, { month: "short", year: "numeric" });
}

export function formatDateTime(iso: string, locale = DEFAULT_LOCALE) {
  return formatDate(iso, locale, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

export function formatTime(iso: string, locale = DEFAULT_LOCALE) {
  return formatDate(iso, locale, { hour: "2-digit", minute: "2-digit" });
}

export function formatRelative(iso: string, locale = DEFAULT_LOCALE, nowMs = Date.now()) {
  const diff = (new Date(iso).getTime() - nowMs) / 1000;
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const abs = Math.abs(diff);
  if (abs < 60) return rtf.format(Math.round(diff), "second");
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  if (abs < 86400 * 7) return rtf.format(Math.round(diff / 86400), "day");
  if (abs < 86400 * 30) return rtf.format(Math.round(diff / (86400 * 7)), "week");
  return formatDate(iso, locale);
}

export function formatSalary(min: number | null, max: number | null, currency = "EUR", period = "year", locale = DEFAULT_LOCALE) {
  if (min == null && max == null) return null;
  const f = new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 0 });
  const range = min != null && max != null ? `${f.format(min)}–${f.format(max)}` : f.format((min ?? max) as number);
  return `${range} per ${period}`;
}

export function dateRange(start: string | null, end: string | null, locale = DEFAULT_LOCALE) {
  if (!start && !end) return "";
  return `${start ? formatMonth(start, locale) : "?"} – ${end ? formatMonth(end, locale) : "present"}`;
}
