export const userRoles = ["owner", "admin", "service_advisor", "technician"] as const;
export type UserRole = (typeof userRoles)[number];

export const workOrderStatuses = [
  "planned",
  "vehicle_received",
  "inspecting",
  "awaiting_approval",
  "in_progress",
  "waiting_parts",
  "ready_for_delivery",
  "completed",
] as const;
export type WorkOrderStatus = (typeof workOrderStatuses)[number];

export const quoteVersionStatuses = ["draft", "sent", "approved", "revision_requested", "superseded"] as const;
export type QuoteVersionStatus = (typeof quoteVersionStatuses)[number];

export const approvalDecisions = ["undecided", "approved", "declined"] as const;
export type ApprovalDecision = (typeof approvalDecisions)[number];

export const quoteItemGroups = ["required", "recommended", "optional"] as const;
export type QuoteItemGroup = (typeof quoteItemGroups)[number];

export interface QuoteItemInput {
  group: QuoteItemGroup;
  included: boolean;
  title: string;
  description?: string | null | undefined;
  laborMinor: number;
  partsMinor: number;
  sortOrder?: number | undefined;
}

export interface QuoteTotals {
  laborMinor: number;
  partsMinor: number;
  subtotalMinor: number;
  taxMinor: number;
  totalMinor: number;
}
