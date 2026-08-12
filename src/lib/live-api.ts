"use client";

import { useEffect, useState } from "react";

export type ApiStatus =
  | "planned"
  | "vehicle_received"
  | "inspecting"
  | "awaiting_approval"
  | "in_progress"
  | "waiting_parts"
  | "ready_for_delivery"
  | "completed";

export type InspectionResult = "normal" | "attention" | "urgent";
export type QuoteStatus = "draft" | "sent" | "approved" | "revision_requested" | "superseded";
export type PaymentMethod = "cash" | "card" | "bank_transfer" | "other";

export interface RuntimeConfig {
  configured: boolean;
  shopId: string | null;
  authConfigured: boolean;
  environment: "development" | "production";
}

export interface LiveWorkOrder {
  id: string;
  number: number;
  operationalStatus: ApiStatus;
  rowVersion: number;
  complaint: string;
  intakeMileageKm: number | null;
  promisedAt: string | null;
  customer: { id: string; name: string; phone: string };
  vehicle: { id: string; make: string; model: string; modelYear: number | null; plate: string };
  technician: { membershipId: string; name: string | null } | null;
  quote: { versionId: string; status: QuoteStatus; totalMinor: number } | null;
  createdAt: string;
  updatedAt: string;
}

export interface LiveQuoteItem {
  id: string;
  group: "required" | "recommended" | "optional";
  included: boolean;
  title: string;
  description: string | null;
  laborMinor: number;
  partsMinor: number;
  sortOrder: number;
}

export interface LiveQuote {
  id: string;
  quoteId: string;
  workOrderId: string;
  versionNumber: number;
  status: QuoteStatus;
  currency: string;
  taxRateBps: number;
  totals: { laborMinor: number; partsMinor: number; subtotalMinor: number; taxMinor: number; totalMinor: number };
  sentAt: string | null;
  approvedAt: string | null;
  createdAt: string;
  items: LiveQuoteItem[];
}

export interface LiveInspectionItem {
  id: string;
  title: string;
  detail: string | null;
  result: InspectionResult;
  note: string | null;
  sortOrder: number;
}

export interface LiveInspectionSession {
  id: string;
  workOrderId: string;
  technicianMembershipId: string;
  summaryNote: string | null;
  completedAt: string | null;
  items: LiveInspectionItem[];
}

export interface LiveInvoice {
  id: string;
  number: number;
  state: "draft" | "issued" | "void";
  paymentStatus: "draft" | "unpaid" | "partial" | "paid";
  currency: string;
  totals: { laborMinor: number; partsMinor: number; subtotalMinor: number; taxMinor: number; totalMinor: number; paidMinor: number; remainingMinor: number };
  customer: { id: string; name: string };
  workOrder: { id: string; number: number };
  issuedAt: string | null;
  createdAt: string;
}

export interface LiveDashboard {
  metrics: { currentMonthRevenueMinor: number; completedWorkOrders: number; averageWorkOrderMinor: number };
  attention: Array<{ workOrderId: string; number: number; operationalStatus: ApiStatus; customerName: string; vehicle: string; totalMinor: number }>;
}

export interface LiveCustomer {
  id: string;
  slug: string;
  name: string;
  phone: string;
  email: string | null;
  note: string | null;
  openBalanceMinor: number;
  createdAt: string;
  updatedAt: string;
}

export interface LiveVehicle {
  id: string;
  plate: string;
  make: string;
  model: string;
  modelYear: number | null;
  mileageKm: number | null;
  vinSuffix: string | null;
}

export interface LiveCustomerDetail extends LiveCustomer {
  vehicles: LiveVehicle[];
}

export interface LiveAppointment {
  id: string;
  startsAt: string;
  endsAt: string | null;
  reason: string;
  state: "planned" | "confirmed" | "arrived" | "cancelled" | "completed";
  customer: { id: string; name: string };
  vehicle: { id: string; make: string; model: string; plate: string };
  technician: { membershipId: string; name: string | null } | null;
}

export interface LiveShopSettings {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  timeZone: string;
  currency: string;
  defaultTaxRateBps: number;
  defaultLaborRateMinor: number;
  invoicePrefix: string;
}

export interface LiveMember {
  membershipId: string;
  userId: string;
  name: string;
  role: "owner" | "admin" | "service_advisor" | "technician";
  active: boolean;
}

export class ApiRequestError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.code = code;
  }
}

let runtimeConfigPromise: Promise<RuntimeConfig> | null = null;

export async function getRuntimeConfig(): Promise<RuntimeConfig> {
  runtimeConfigPromise ??= fetch("/api/runtime-config", { cache: "no-store" })
    .then(async (response) => {
      if (!response.ok) throw new ApiRequestError("Uygulama yapılandırması okunamadı.", response.status);
      return response.json() as Promise<RuntimeConfig>;
    });
  return runtimeConfigPromise;
}

export function useRuntimeConfig() {
  const [state, setState] = useState<{ loading: boolean; config: RuntimeConfig | null; error: string | null }>({ loading: true, config: null, error: null });
  useEffect(() => {
    let active = true;
    getRuntimeConfig().then((config) => {
      if (active) setState({ loading: false, config, error: null });
    }).catch((error: unknown) => {
      if (active) setState({ loading: false, config: null, error: error instanceof Error ? error.message : "Yapılandırma okunamadı." });
    });
    return () => { active = false; };
  }, []);
  return state;
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api/backend${path}`, {
    ...init,
    credentials: "same-origin",
    headers: { Accept: "application/json", ...(init.body ? { "Content-Type": "application/json" } : {}), ...init.headers },
    cache: "no-store",
  });
  const payload = await response.json().catch(() => null) as { data?: T; message?: string; error?: { message?: string; code?: string } } | null;
  if (!response.ok) {
    const message = payload?.error?.message ?? payload?.message ?? "İşlem tamamlanamadı.";
    throw new ApiRequestError(message, response.status, payload?.error?.code);
  }
  return (payload && "data" in payload ? payload.data : payload) as T;
}

export function shopPath(shopId: string, suffix: string) {
  return `/v1/shops/${shopId}${suffix}`;
}

export function statusLabel(status: ApiStatus) {
  return {
    planned: "Planlandı",
    vehicle_received: "Araç kabul edildi",
    inspecting: "Kontrol ediliyor",
    awaiting_approval: "Onay bekliyor",
    in_progress: "İşlemde",
    waiting_parts: "Parça bekleniyor",
    ready_for_delivery: "Teslime hazır",
    completed: "Tamamlandı",
  }[status];
}

export function quoteStatusLabel(status: QuoteStatus) {
  return { draft: "Taslak", sent: "Gönderildi", approved: "Onaylandı", revision_requested: "Revizyon istendi", superseded: "Geçersiz" }[status];
}
