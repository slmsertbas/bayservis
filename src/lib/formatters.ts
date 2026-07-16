import { DEMO_CURRENCY, DEMO_LOCALE, DEMO_TIME_ZONE } from "@/lib/domain";

const numberFormatter = new Intl.NumberFormat(DEMO_LOCALE);

export function formatMoney(minor: number, currency = DEMO_CURRENCY) {
  return new Intl.NumberFormat(DEMO_LOCALE, {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(minor / 100);
}

export function formatNumber(value: number) {
  return numberFormatter.format(value);
}

export function formatDemoDate(value: string | Date, options?: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(DEMO_LOCALE, {
    dateStyle: "long",
    timeZone: DEMO_TIME_ZONE,
    ...options,
  }).format(typeof value === "string" ? new Date(value) : value);
}
