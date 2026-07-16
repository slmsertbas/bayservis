import type { QuoteItemInput, QuoteTotals } from "../types/domain.js";

const basisPoints = 10_000n;
const halfBasisPoint = 5_000n;

function assertSafeMoney(value: number, field: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error(`${field} must be a non-negative safe integer in minor currency units.`);
  }
}

export function calculateQuoteTotals(items: readonly QuoteItemInput[], taxRateBps: number): QuoteTotals {
  if (!Number.isSafeInteger(taxRateBps) || taxRateBps < 0 || taxRateBps > 10_000) {
    throw new Error("taxRateBps must be an integer between 0 and 10000.");
  }

  let laborMinor = 0;
  let partsMinor = 0;

  for (const item of items) {
    if (!item.included) continue;
    assertSafeMoney(item.laborMinor, "laborMinor");
    assertSafeMoney(item.partsMinor, "partsMinor");
    laborMinor += item.laborMinor;
    partsMinor += item.partsMinor;
  }

  const subtotalMinor = laborMinor + partsMinor;
  if (!Number.isSafeInteger(subtotalMinor)) {
    throw new Error("Quote subtotal exceeds the safe integer range.");
  }

  const taxMinor = Number((BigInt(subtotalMinor) * BigInt(taxRateBps) + halfBasisPoint) / basisPoints);
  const totalMinor = subtotalMinor + taxMinor;
  if (!Number.isSafeInteger(totalMinor)) {
    throw new Error("Quote total exceeds the safe integer range.");
  }

  return { laborMinor, partsMinor, subtotalMinor, taxMinor, totalMinor };
}
