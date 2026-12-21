import { en, type Messages } from "./en";

export const LOCALES = { en } satisfies Record<string, Messages>;
export type Locale = keyof typeof LOCALES;
export const DEFAULT_LANG: Locale = "en";

/** Returns the message dictionary for a locale (falls back to English). */
export function messages(locale: string = DEFAULT_LANG): Messages {
  return (LOCALES as Record<string, Messages>)[locale] ?? LOCALES.en;
}

/** Shorthand for the default dictionary, used by server components. */
export const m = messages();

/** Simple `{name}` interpolation. */
export function fmt(template: string, vars: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`));
}
