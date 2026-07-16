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
  { id: "ahmet", slug: "ahmet-demir", name: "Ahmet Demir", phone: "0532 418 62 90", email: "ahmet.demir@example.com", openBalanceMinor: 594000, note: "Fren bakımlarında öncelikle aranmak istiyor." },
  { id: "selin", slug: "selin-yildiz", name: "Selin Yıldız", phone: "0533 201 18 44", openBalanceMinor: 0 },
  { id: "onur", slug: "onur-kaya", name: "Onur Kaya", phone: "0541 694 12 18", openBalanceMinor: 0 },
  { id: "zeynep", slug: "zeynep-celik", name: "Zeynep Çelik", phone: "0530 876 09 52", openBalanceMinor: 170000 },
  { id: "burak", slug: "burak-tunc", name: "Burak Tunç", phone: "0552 330 48 10", openBalanceMinor: 0 },
];

export const vehicles: Vehicle[] = [
  { id: "megane", customerId: "ahmet", make: "Renault", model: "Megane", year: 2018, plate: "34 BSV 248", mileageKm: 92450, vinSuffix: "8K2741" },
  { id: "corolla", customerId: "selin", make: "Toyota", model: "Corolla", year: 2021, plate: "34 SY 2021", mileageKm: 47600 },
  { id: "golf", customerId: "onur", make: "Volkswagen", model: "Golf", year: 2017, plate: "34 ONR 771", mileageKm: 112300 },
  { id: "clio", customerId: "zeynep", make: "Renault", model: "Clio", year: 2020, plate: "34 ZYC 920", mileageKm: 68100 },
  { id: "civic", customerId: "burak", make: "Honda", model: "Civic", year: 2019, plate: "34 BT 1907", mileageKm: 83400 },
];

export const workOrders: WorkOrderSummary[] = [
  { id: "1046", number: "#1046", customerId: "selin", vehicleId: "corolla", technicianId: "mehmet", operationalStatus: "Planlandı", promisedAt: "Bugün, 10:30", totalMinor: 0, complaint: "Periyodik bakım" },
  { id: "1047", number: "#1047", customerId: "onur", vehicleId: "golf", technicianId: "mehmet", operationalStatus: "Araç kabul edildi", promisedAt: "Bugün, 14:00", totalMinor: 420000, complaint: "Motor arıza ışığı" },
  { id: "1048", number: "#1048", customerId: "ahmet", vehicleId: "megane", technicianId: "mehmet", operationalStatus: "Onay bekliyor", promisedAt: "Bugün, 17:30", totalMinor: 594000, complaint: "Fren yaparken ses geliyor, direksiyonda titreme var." },
  { id: "1049", number: "#1049", customerId: "zeynep", vehicleId: "clio", technicianId: "mehmet", operationalStatus: "İşlemde", promisedAt: "Bugün, 18:00", totalMinor: 320000, complaint: "Klima yeterince soğutmuyor" },
  { id: "1050", number: "#1050", customerId: "burak", vehicleId: "civic", technicianId: "mehmet", operationalStatus: "Parça bekleniyor", promisedAt: "Yarın, 11:00", totalMinor: 875000, complaint: "Ön takım sesi" },
  { id: "1044", number: "#1044", customerId: "selin", vehicleId: "corolla", technicianId: "mehmet", operationalStatus: "Teslime hazır", promisedAt: "Bugün, 16:30", totalMinor: 245000, complaint: "Yağ ve filtre değişimi" },
  { id: "1042", number: "#1042", customerId: "onur", vehicleId: "golf", technicianId: "mehmet", operationalStatus: "Tamamlandı", promisedAt: "Dün", totalMinor: 510000, complaint: "Fren hidroliği değişimi" },
];

export const initialProposalItems: ProposalItem[] = [
  { id: "balata", group: "Gerekli", title: "Ön fren balatası değişimi", description: "Balata kalınlığı güvenli sınırın altında. Değişim önerilir.", laborMinor: 80000, partsMinor: 145000, proposalIncluded: true, customerDecision: "undecided" },
  { id: "disk", group: "Gerekli", title: "Ön fren diski kontrolü ve değişimi", description: "Disk yüzeyinde aşınma ve ısınma izi gözlemlendi.", laborMinor: 60000, partsMinor: 210000, proposalIncluded: true, customerDecision: "undecided" },
  { id: "rot", group: "Önerilen", title: "Rot ayarı", description: "Direksiyon titreşimini azaltmak için kontrol sonrası önerilir.", laborMinor: 45000, partsMinor: 0, proposalIncluded: false, customerDecision: "undecided" },
  { id: "polen", group: "İsteğe bağlı", title: "Polen filtresi değişimi", description: "Bakım periyoduna göre yenilenmesi önerilir.", laborMinor: 15000, partsMinor: 22000, proposalIncluded: false, customerDecision: "undecided" },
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
  { id: "a1", time: "09:00", customer: "Selin Yıldız", vehicle: "Toyota Corolla", plate: "34 SY 2021", reason: "Periyodik bakım", technician: "Mehmet Arslan", status: "Kabul edildi" },
  { id: "a2", time: "10:30", customer: "Onur Kaya", vehicle: "Volkswagen Golf", plate: "34 ONR 771", reason: "Motor arıza ışığı", technician: "Mehmet Arslan", status: "Planlandı" },
  { id: "a3", time: "13:00", customer: "Ahmet Demir", vehicle: "Renault Megane", plate: "34 BSV 248", reason: "Fren sesi", technician: "Mehmet Arslan", status: "Kabul edildi" },
  { id: "a4", time: "15:30", customer: "Zeynep Çelik", vehicle: "Renault Clio", plate: "34 ZYC 920", reason: "Klima kontrolü", technician: "Mehmet Arslan", status: "Bekliyor" },
  { id: "a5", time: "17:00", customer: "Burak Tunç", vehicle: "Honda Civic", plate: "34 BT 1907", reason: "Ön takım kontrolü", technician: "Mehmet Arslan", status: "Planlandı" },
];

export const invoices: Invoice[] = [
  { id: "182", number: "F-2026-0182", customerId: "ahmet", workOrderId: "1048", issuedAt: "14 Temmuz 2026", totalMinor: 594000, paidMinor: 0, paymentStatus: "Ödenmedi" },
  { id: "179", number: "F-2026-0179", customerId: "selin", workOrderId: "1044", issuedAt: "13 Temmuz 2026", totalMinor: 245000, paidMinor: 245000, paymentStatus: "Ödendi" },
  { id: "175", number: "F-2026-0175", customerId: "onur", workOrderId: "1042", issuedAt: "12 Temmuz 2026", totalMinor: 510000, paidMinor: 510000, paymentStatus: "Ödendi" },
  { id: "170", number: "F-2026-0170", customerId: "zeynep", workOrderId: "1049", issuedAt: "10 Temmuz 2026", totalMinor: 320000, paidMinor: 150000, paymentStatus: "Kısmi ödendi" },
];
