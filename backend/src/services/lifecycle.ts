import type { WorkOrderStatus } from "../types/domain.js";

const transitions: Record<WorkOrderStatus, readonly WorkOrderStatus[]> = {
  planned: ["vehicle_received"],
  vehicle_received: ["inspecting"],
  inspecting: ["awaiting_approval"],
  awaiting_approval: ["in_progress"],
  in_progress: ["waiting_parts", "ready_for_delivery"],
  waiting_parts: ["in_progress"],
  ready_for_delivery: ["completed"],
  completed: [],
};

export function canTransitionWorkOrder(from: WorkOrderStatus, to: WorkOrderStatus): boolean {
  return transitions[from].includes(to);
}

export function validNextStatuses(from: WorkOrderStatus): readonly WorkOrderStatus[] {
  return transitions[from];
}
