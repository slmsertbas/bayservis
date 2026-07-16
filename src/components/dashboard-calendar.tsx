"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, CalendarPlus, ChevronRight, CircleAlert, Clock3, FileWarning, Wrench } from "lucide-react";
import { appointments } from "@/lib/fixtures";
import { formatMoney } from "@/lib/formatters";
import { Button, PageHeading, StatusBadge } from "@/components/ui";
import { useDemo } from "@/state/demo-provider";
import type { OperationalStatus } from "@/lib/domain";

const operationalAttentionCopy: Record<OperationalStatus, string> = {
  Planlandı: "planlandı",
  "Araç kabul edildi": "araç kabul edildi",
  "Kontrol ediliyor": "kontrol ediliyor",
  "Onay bekliyor": "müşteri onayı bekliyor",
  İşlemde: "işlemde",
  "Parça bekleniyor": "parça bekliyor",
  "Teslime hazır": "teslime hazır",
  Tamamlandı: "tamamlandı",
};

export function DashboardPage() {
  const { operationalStatus, paymentStatus, totals, paidMinor } = useDemo();
  const remaining = Math.max(totals.totalMinor - paidMinor, 0);
  return (
    <div className="page-stack">
      <PageHeading eyebrow="14 Temmuz 2026, Salı" title="Genel Bakış" description="Servisinizde bugün neler oluyor?" />
      <section className="metric-grid" aria-label="Aylık özet"><article><span>Bu ayki ciro</span><strong>{formatMoney(8640000)}</strong><small><ArrowUpRight size={14} aria-hidden="true" /> Geçen aya göre %12 artış</small></article><article><span>Tamamlanan iş emirleri</span><strong>23</strong><small>Bu ay</small></article><article><span>Ortalama iş emri tutarı</span><strong>{formatMoney(376000)}</strong><small>Bu ay</small></article></section>
      <section className="two-column-grid">
        <article className="surface-card dashboard-card"><div className="surface-card__header"><div><h2>Bugünün programı</h2><p>14 Temmuz, Salı</p></div><Link href="/calendar" className="text-link">Takvime git <ChevronRight size={15} aria-hidden="true" /></Link></div><div className="schedule-list">{appointments.map((appointment) => <div key={appointment.id} className="schedule-list__row"><time>{appointment.time}</time><div><strong>{appointment.customer}</strong><span>{appointment.vehicle} · {appointment.reason}</span></div><span className={`appointment-status appointment-status--${appointment.status.toLowerCase().replace(" ", "-")}`}>{appointment.status}</span></div>)}</div></article>
        <article className="surface-card dashboard-card"><div className="surface-card__header"><div><h2>Dikkat gerekenler</h2><p>İş akışını hızlandırın</p></div></div><div className="attention-list">{operationalStatus !== "Tamamlandı" && <Link href="/work-orders/1048"><CircleAlert size={18} aria-hidden="true" /><span><strong>#1048 {operationalAttentionCopy[operationalStatus]}</strong><small>Ahmet Demir · Renault Megane</small></span><StatusBadge status={operationalStatus} /><ChevronRight size={16} aria-hidden="true" /></Link>}<Link href="/work-orders"><Wrench size={18} aria-hidden="true" /><span><strong>#1050 parça bekliyor</strong><small>Burak Tunç · Honda Civic</small></span><StatusBadge status="Parça bekleniyor" /><ChevronRight size={16} aria-hidden="true" /></Link>{paymentStatus !== "Ödendi" && <Link href="/work-orders/1048?tab=fatura"><FileWarning size={18} aria-hidden="true" /><span><strong>Ahmet Demir faturası ödenmedi</strong><small>{formatMoney(remaining)} kalan</small></span><StatusBadge status={paymentStatus} type="payment" /><ChevronRight size={16} aria-hidden="true" /></Link>}<Link href="/invoices"><FileWarning size={18} aria-hidden="true" /><span><strong>Zeynep Çelik kısmi ödeme yaptı</strong><small>{formatMoney(170000)} kalan</small></span><StatusBadge status="Kısmi ödendi" type="payment" /><ChevronRight size={16} aria-hidden="true" /></Link></div></article>
      </section>
    </div>
  );
}

export function CalendarPage() {
  const [view, setView] = useState<"day" | "week">("day");
  const { notify } = useDemo();
  const load = [4, 5, 3, 2, 6, 2, 0];
  const days = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
  return (
    <div className="page-stack">
      <PageHeading title="Takvim" description={view === "day" ? "Bugün, 14 Temmuz 2026" : "13–19 Temmuz 2026 · haftalık iş yükü"} action={<div className="heading-actions"><div className="segmented-control" aria-label="Takvim görünümü"><button type="button" className={view === "day" ? "is-active" : ""} aria-pressed={view === "day"} onClick={() => setView("day")}>Gün</button><button type="button" className={view === "week" ? "is-active" : ""} aria-pressed={view === "week"} onClick={() => setView("week")}>Hafta</button></div><Button compact aria-label="Yeni randevu oluştur" title="Yeni randevu oluştur" onClick={() => notify("Randevu oluşturma bu MVP'de örnek kayıtlarla sınırlıdır.", "info")}><CalendarPlus size={16} aria-hidden="true" /><span>Randevu</span></Button></div>} />
      {view === "day" ? <section className="surface-card calendar-day"><div className="calendar-day__header"><Clock3 size={18} aria-hidden="true" /><span>Bugünün randevuları</span></div><div className="calendar-appointments">{appointments.map((appointment) => <article key={appointment.id}><time>{appointment.time}</time><div><strong>{appointment.customer}</strong><p>{appointment.vehicle} · {appointment.plate}</p><small>{appointment.reason} · {appointment.technician}</small></div><span className={`appointment-status appointment-status--${appointment.status.toLowerCase().replace(" ", "-")}`}>{appointment.status}</span></article>)}</div></section> : <section className="week-grid" aria-label="Haftalık iş yükü">{days.map((day, index) => <article key={day} className={index === 1 ? "is-selected" : ""}><span>{day}</span><strong>{13 + index}</strong><b>{load[index]} iş emri</b></article>)}</section>}
    </div>
  );
}
