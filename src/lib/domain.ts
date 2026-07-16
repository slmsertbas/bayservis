export const DEMO_TIME_ZONE = "Europe/Istanbul";
export const DEMO_LOCALE = "tr-TR";
export const DEMO_CURRENCY = "TRY";

export type OperationalStatus =
  | "Planlandı"
  | "Araç kabul edildi"
  | "Kontrol ediliyor"
  | "Onay bekliyor"
  | "İşlemde"
  | "Parça bekleniyor"
  | "Teslime hazır"
  | "Tamamlandı";

export type PaymentStatus = "Taslak" | "Ödenmedi" | "Kısmi ödendi" | "Ödendi";
export type ProposalGroup = "Gerekli" | "Önerilen" | "İsteğe bağlı";
export type CustomerDecision = "undecided" | "approved" | "declined";
export type InspectionResult = "normal" | "attention" | "urgent";

export interface Customer {
  id: string;
  slug: string;
  name: string;
  phone: string;
  email?: string;
  openBalanceMinor: number;
  note?: string;
  showInDirectory?: boolean;
}

export interface Vehicle {
  id: string;
  customerId: string;
  make: string;
  model: string;
  year: number;
  plate: string;
  mileageKm: number;
  vinSuffix?: string;
}

export interface TeamMember {
  id: string;
  name: string;
  role: "Yönetici" | "Servis danışmanı" | "Teknisyen";
  initials: string;
}

export interface WorkOrderSummary {
  id: string;
  number: string;
  customerId: string;
  vehicleId: string;
  technicianId: string;
  operationalStatus: OperationalStatus;
  promisedAt: string;
  totalMinor: number;
  complaint: string;
}

export interface ProposalItem {
  id: string;
  group: ProposalGroup;
  title: string;
  description: string;
  laborMinor: number;
  partsMinor: number;
  proposalIncluded: boolean;
  customerDecision: CustomerDecision;
}

export interface InspectionItem {
  id: string;
  title: string;
  detail: string;
  result: InspectionResult;
  note?: string;
}

export interface Invoice {
  id: string;
  number: string;
  customerId: string;
  workOrderId?: string;
  issuedAt: string;
  totalMinor: number;
  paidMinor: number;
  paymentStatus: PaymentStatus;
}

export interface Appointment {
  id: string;
  time: string;
  customer: string;
  vehicle: string;
  plate: string;
  reason: string;
  technician: string;
  status: OperationalStatus;
}

export interface QuoteTotals {
  laborMinor: number;
  partsMinor: number;
  subtotalMinor: number;
  vatMinor: number;
  totalMinor: number;
}

export const operationalStatusTone: Record<OperationalStatus, string> = {
  Planlandı: "planned",
  "Araç kabul edildi": "received",
  "Kontrol ediliyor": "inspection",
  "Onay bekliyor": "approval",
  İşlemde: "progress",
  "Parça bekleniyor": "parts",
  "Teslime hazır": "ready",
  Tamamlandı: "complete",
};

export const paymentStatusTone: Record<PaymentStatus, string> = {
  Taslak: "draft",
  Ödenmedi: "unpaid",
  "Kısmi ödendi": "partial",
  Ödendi: "paid",
};

export function calculateQuoteTotals(items: ProposalItem[]): QuoteTotals {
  const included = items.filter((item) => item.proposalIncluded);
  const laborMinor = included.reduce((sum, item) => sum + item.laborMinor, 0);
  const partsMinor = included.reduce((sum, item) => sum + item.partsMinor, 0);
  const subtotalMinor = laborMinor + partsMinor;
  // KDV is 20%; integer minor-unit arithmetic avoids decimal currency math.
  const vatMinor = Math.floor((subtotalMinor + 2) / 5);

  return { laborMinor, partsMinor, subtotalMinor, vatMinor, totalMinor: subtotalMinor + vatMinor };
}

export function proposalDecisionSummary(items: ProposalItem[]) {
  const included = items.filter((item) => item.proposalIncluded);
  const undecided = included.filter((item) => item.customerDecision === "undecided");
  const declined = included.filter((item) => item.customerDecision === "declined");
  const approved = included.filter((item) => item.customerDecision === "approved");
  return { included, undecided, declined, approved };
}
