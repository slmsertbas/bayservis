import assert from "node:assert/strict";
import test from "node:test";
import { calculateQuoteTotals } from "../src/services/quotes.js";

test("quote totals use integer minor-unit arithmetic and exclude unselected items", () => {
  const totals = calculateQuoteTotals([
    { group: "required", included: true, title: "Balata", laborMinor: 80_000, partsMinor: 145_000 },
    { group: "required", included: true, title: "Disk", laborMinor: 60_000, partsMinor: 210_000 },
    { group: "recommended", included: false, title: "Rot", laborMinor: 45_000, partsMinor: 0 },
  ], 2_000);

  assert.deepEqual(totals, {
    laborMinor: 140_000,
    partsMinor: 355_000,
    subtotalMinor: 495_000,
    taxMinor: 99_000,
    totalMinor: 594_000,
  });
});

test("quote totals round tax in integer basis points", () => {
  const totals = calculateQuoteTotals([
    { group: "optional", included: true, title: "Kalem", laborMinor: 1, partsMinor: 0 },
  ], 2_000);

  assert.equal(totals.taxMinor, 0);
  assert.equal(totals.totalMinor, 1);
});
