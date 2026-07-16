import type {
  Appointment,
  Customer,
  InspectionItem,
  Invoice,
  ProposalItem,
  TeamMember,
  Vehicle,
  WorkOrderSummary,
} from "@/lib/domain";

export const teamMembers: TeamMember[] = [
  { id: "emre", name: "Emre Yılmaz", role: "Yönetici", initials: "EY" },
  { id: "deniz", name: "Deniz Kaya", role: "Servis danışmanı", initials: "DK" },
  { id: "mehmet", name: "Mehmet Arslan", role: "Teknisyen", initials: "MA" },
];

export const customers: Customer[] = [
  { id: "ahmet", slug: "ahmet-demir", name: "Ahmet Demir", phone: "0532 415 27 90", email: "ahmet.demir@example.com", openBalanceMinor: 594000, note: "Fren bakımlarında öncelikle aranmak istiyor." },
  { id: "elif", slug: "elif-yildiz", name: "Elif Yıldız", phone: "0533 218 64 02", openBalanceMinor: 0 },
  { id: "can", slug: "can-ozturk", name: "Can Öztürk", phone: "0541 776 90 15", openBalanceMinor: 0 },
  { id: "zeynep", slug: "zeynep-kilic", name: "Zeynep Kılıç", phone: "0505 342 11 87", openBalanceMinor: 320000 },
  { id: "selin", slug: "selin-aydin", name: "Selin Aydın", phone: "0538 902 45 30", openBalanceMinor: 185000 },
  { id: "burak", slug: "burak-sahin", name: "Burak Şahin", phone: "0535 558 47 61", openBalanceMinor: 0, showInDirectory: false },
  { id: "onur", slug: "onur-kaplan", name: "Onur Kaplan", phone: "0542 663 14 18", openBalanceMinor: 0, showInDirectory: false },
];

export const vehicles: Vehicle[] = [
  { id: "focus", customerId: "elif", make: "Ford", model: "Focus", year: 2016, plate: "34 ABC 112", mileageKm: 138400 },
  { id: "egea", customerId: "can", make: "Fiat", model: "Egea", year: 2020, plate: "06 CD 4521", mileageKm: 76200 },
  { id: "megane", customerId: "ahmet", make: "Renault", model: "Megane", year: 2018, plate: "34 BSV 248", mileageKm: 92450, vinSuffix: "8K2741" },
  { id: "i20", customerId: "zeynep", make: "Hyundai", model: "i20", year: 2019, plate: "35 EF 778", mileageKm: 68400 },
  { id: "passat", customerId: "burak", make: "Volkswagen", model: "Passat", year: 2015, plate: "16 GH 990", mileageKm: 161900 },
  { id: "corolla", customerId: "selin", make: "Toyota", model: "Corolla", year: 2021, plate: "34 JK 335", mileageKm: 47600 },
  { id: "astra", customerId: "onur", make: "Opel", model: "Astra", year: 2017, plate: "06 LM 221", mileageKm: 112300 },
];

export const workOrders: WorkOrderSummary[] = [
  { id: "1046", number: "#1046", customerId: "elif", vehicleId: "focus", technicianId: "mehmet", operationalStatus: "Planlandı", promisedAt: "15.07.2026, 09:30", totalMinor: 0, complaint: "Periyodik bakım" },
  { id: "1047", number: "#1047", customerId: "can", vehicleId: "egea", technicianId: "mehmet", operationalStatus: "Araç kabul edildi", promisedAt: "Bugün, 14:00", totalMinor: 0, complaint: "Klima kontrolü" },
  { id: "1048", number: "#1048", customerId: "ahmet", vehicleId: "megane", technicianId: "mehmet", operationalStatus: "Onay bekliyor", promisedAt: "Bugün, 17:30", totalMinor: 594000, complaint: "Fren yaparken ses geliyor, direksiyonda titreme var." },
  { id: "1049", number: "#1049", customerId: "zeynep", vehicleId: "i20", technicianId: "mehmet", operationalStatus: "İşlemde", promisedAt: "Bugün, 16:00", totalMinor: 320000, complaint: "Motor arızası" },
  { id: "1050", number: "#1050", customerId: "burak", vehicleId: "passat", technicianId: "mehmet", operationalStatus: "Parça bekleniyor", promisedAt: "16.07.2026, 12:00", totalMinor: 410000, complaint: "Amortisör değişimi" },
  { id: "1044", number: "#1044", customerId: "selin", vehicleId: "corolla", technicianId: "mehmet", operationalStatus: "Teslime hazır", promisedAt: "Bugün, 10:00", totalMinor: 185000, complaint: "Periyodik bakım" },
  { id: "1042", number: "#1042", customerId: "onur", vehicleId: "astra", technicianId: "mehmet", operationalStatus: "Tamamlandı", promisedAt: "12.07.2026", totalMinor: 260000, complaint: "Fren hidroliği değişimi" },
];

export const initialProposalItems: ProposalItem[] = [
  { id: "balata", group: "Gerekli", title: "Ön fren balatası değişimi", description: "Aşınmış ön fren balataları güvenlik için değiştirilmeli.", laborMinor: 80000, partsMinor: 145000, proposalIncluded: true, customerDecision: "undecided" },
  { id: "disk", group: "Gerekli", title: "Ön fren diski kontrolü ve değişimi", description: "Disk yüzeyinde derin çizikler tespit edildi.", laborMinor: 60000, partsMinor: 210000, proposalIncluded: true, customerDecision: "undecided" },
  { id: "rot", group: "Önerilen", title: "Rot ayarı", description: "Direksiyondaki titreme rot ayarsızlığından kaynaklanıyor olabilir.", laborMinor: 45000, partsMinor: 0, proposalIncluded: false, customerDecision: "undecided" },
  { id: "polen", group: "İsteğe bağlı", title: "Polen filtresi değişimi", description: "Filtre kullanım ömrünü doldurmuş.", laborMinor: 15000, partsMinor: 22000, proposalIncluded: false, customerDecision: "undecided" },
];

export const initialInspectionItems: InspectionItem[] = [
  { id: "fren", title: "Fren sistemi", detail: "Ön balata aşınmış, disk yüzeyinde iz var.", result: "attention", note: "Balata ve disk değişimi önerildi." },
  { id: "lastikler", title: "Lastikler", detail: "Diş derinliği ve basınç normal.", result: "normal" },
  { id: "aku", title: "Akü", detail: "Şarj ve marş değerleri normal.", result: "normal" },
  { id: "sivilar", title: "Sıvı seviyeleri", detail: "Fren hidroliği seviye kontrolü gerekli.", result: "attention" },
  { id: "suspansiyon", title: "Süspansiyon", detail: "Gözle görünür kaçak yok.", result: "normal" },
  { id: "motor", title: "Motor", detail: "Genel çalışma sesi normal.", result: "normal" },
];

export const appointments: Appointment[] = [
  { id: "a1", time: "09:00", customer: "Elif Yıldız", vehicle: "Ford Focus", plate: "34 ABC 112", reason: "Periyodik bakım", technician: "Mehmet Arslan", status: "Planlandı" },
  { id: "a2", time: "10:30", customer: "Can Öztürk", vehicle: "Fiat Egea", plate: "06 CD 4521", reason: "Klima kontrolü", technician: "Mehmet Arslan", status: "Araç kabul edildi" },
  { id: "a3", time: "13:00", customer: "Zeynep Kılıç", vehicle: "Hyundai i20", plate: "35 EF 778", reason: "Motor arızası", technician: "Mehmet Arslan", status: "İşlemde" },
  { id: "a4", time: "15:30", customer: "Ahmet Demir", vehicle: "Renault Megane", plate: "34 BSV 248", reason: "Fren kontrolü", technician: "Mehmet Arslan", status: "Onay bekliyor" },
  { id: "a5", time: "17:00", customer: "Burak Şahin", vehicle: "Volkswagen Passat", plate: "16 GH 990", reason: "Amortisör değişimi", technician: "Mehmet Arslan", status: "Parça bekleniyor" },
];

export const invoices: Invoice[] = [
  { id: "182", number: "F-2026-0182", customerId: "ahmet", workOrderId: "1048", issuedAt: "14 Temmuz 2026", totalMinor: 594000, paidMinor: 0, paymentStatus: "Ödenmedi" },
  { id: "179", number: "F-2026-0179", customerId: "selin", workOrderId: "1044", issuedAt: "13 Temmuz 2026", totalMinor: 185000, paidMinor: 185000, paymentStatus: "Ödendi" },
  { id: "175", number: "F-2026-0175", customerId: "onur", workOrderId: "1042", issuedAt: "12 Temmuz 2026", totalMinor: 260000, paidMinor: 260000, paymentStatus: "Ödendi" },
  { id: "170", number: "F-2026-0170", customerId: "zeynep", workOrderId: "1049", issuedAt: "10 Temmuz 2026", totalMinor: 320000, paidMinor: 150000, paymentStatus: "Kısmi ödendi" },
];
