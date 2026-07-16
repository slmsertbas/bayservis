import assert from "node:assert/strict";
import test from "node:test";
import { canTransitionWorkOrder, validNextStatuses } from "../src/services/lifecycle.js";

test("work order lifecycle allows only the explicit operational path", () => {
  assert.equal(canTransitionWorkOrder("planned", "vehicle_received"), true);
  assert.equal(canTransitionWorkOrder("vehicle_received", "inspecting"), true);
  assert.equal(canTransitionWorkOrder("inspecting", "awaiting_approval"), true);
  assert.equal(canTransitionWorkOrder("awaiting_approval", "in_progress"), true);
  assert.equal(canTransitionWorkOrder("in_progress", "ready_for_delivery"), true);
  assert.equal(canTransitionWorkOrder("ready_for_delivery", "completed"), true);
  assert.equal(canTransitionWorkOrder("completed", "in_progress"), false);
  assert.equal(canTransitionWorkOrder("planned", "in_progress"), false);
  assert.deepEqual(validNextStatuses("waiting_parts"), ["in_progress"]);
});
