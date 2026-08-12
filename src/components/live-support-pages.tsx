"use client";

import Link from "next/link";
import { CalendarDays, Plus, RefreshCw, Search, Settings2, UsersRound } from "lucide-react";
import { useEffect, useState } from "react";
import { BackLink } from "@/components/app-shell";
import { Button, EmptyState, Field, PageHeading } from "@/components/ui";
import { apiRequest, shopPath, useRuntimeConfig, type LiveAppointment, type LiveCustomer, type LiveCustomerDetail, type LiveInvoice, type LiveMember, type LiveShopSettings } from "@/lib/live-api";
import { formatMoney, formatNumber } from "@/lib/formatters";

function PaymentStatus({ status }: { status: LiveInvoice["paymentStatus"] }) {
  const labels = { draft: "Taslak", unpaid: "Ödenmedi", partial: "Kısmi ödendi", paid: "Ödendi" };
  const tones = { draft: "draft", unpaid: "unpaid", partial: "partial", paid: "paid" };
  return <span className={`status-badge status-badge--${tones[status]}`}>{labels[status]}</span>;
}

function LiveGate({ children, title, description, loading, config, error }: { children: React.ReactNode; title: string; description: string; loading: boolean; config: ReturnType<typeof useRuntimeConfig>["config"]; error: string | null }) {
  if (loading) return <div className="page-stack"><PageHeading title={title} description="Veriler yükleniyor…" /></div>;
  if (error || !config?.configured) return <div className="page-stack"><PageHeading title={title} description={description} /><EmptyState title="Canlı API bağlantısı yapılandırılmamış." detail={error ?? "Gerçek verileri görmek için BAYSERVIS_API_URL ve BAYSERVIS_SHOP_ID ayarlarını tamamlayın."} /></div>;
  return <>{children}</>;
}

export function LiveCustomersPage() {
  const runtime = useRuntimeConfig();
  const [rows, setRows] = useState<LiveCustomer[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  useEffect(() => {
    const shopId = runtime.config?.shopId;
    if (typeof shopId !== "string") return;
    const liveShopId: string = shopId;
    let active = true;
    async function loadCustomers() {
      setLoading(true); setError(null);
      try {
        const suffix = query.trim() ? `/customers?search=${encodeURIComponent(query.trim())}&limit=100` : "/customers?limit=100";
        const nextRows = await apiRequest<LiveCustomer[]>(shopPath(liveShopId, suffix));
        if (active) setRows(nextRows);
      } catch (caught) { if (active) setError(caught instanceof Error ? caught.message : "Müşteriler yüklenemedi."); } finally { if (active) setLoading(false); }
    }
    void loadCustomers();
    return () => { active = false; };
  }, [runtime.config, query, refreshKey]);

  return <LiveGate title="Müşteriler" description="Müşteri ve araç kayıtlarınızı yönetin." loading={runtime.loading} config={runtime.config} error={runtime.error}><div className="page-stack"><PageHeading title="Müşteriler" description="Canlı müşteri kayıtlarınızı yönetin." action={<button type="button" className="button button--secondary button--compact" onClick={() => setRefreshKey((value) => value + 1)} disabled={loading}><RefreshCw size={15} aria-hidden="true" />Yenile</button>} /><section className="list-toolbar"><label className="local-search"><Search size={17} aria-hidden="true" /><input type="search" aria-label="Müşterilerde ara" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Müşteri, telefon veya kısa ad ara…" /></label></section>{error && <p className="form-error" role="alert">{error}</p>}{loading && rows.length === 0 ? <p className="loading-state">Müşteriler yükleniyor…</p> : rows.length === 0 ? <EmptyState title="Müşteri bulunamadı." detail="Arama ifadenizi değiştirin veya ilk müşteri kaydınızı oluşturun." /> : <><div className="data-table-wrap"><table className="data-table"><thead><tr><th>Müşteri</th><th>Telefon</th><th>E-posta</th><th className="align-right">Açık bakiye</th></tr></thead><tbody>{rows.map((customer) => <tr key={customer.id}><td><Link href={`/customers/${customer.id}`} className="table-link">{customer.name}</Link><span className="table-person"><span>{customer.slug}</span></span></td><td>{customer.phone}</td><td>{customer.email ?? "—"}</td><td className="align-right money">{formatMoney(customer.openBalanceMinor)}</td></tr>)}</tbody></table></div><div className="customer-card-list">{rows.map((customer) => <Link key={customer.id} href={`/customers/${customer.id}`} className="customer-mobile-card"><div><span className="avatar">{customer.name.slice(0, 2).toUpperCase()}</span><strong>{customer.name}</strong></div><p>{customer.phone} · {customer.slug}</p><footer><span>{customer.email ?? "E-posta yok"}</span><b>{formatMoney(customer.openBalanceMinor)}</b></footer></Link>)}</div></>}</div></LiveGate>;
}

export function LiveCustomerDetailPage({ customerId }: { customerId: string }) {
  const runtime = useRuntimeConfig();
  const [customer, setCustomer] = useState<LiveCustomerDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const shopId = runtime.config?.shopId;
    if (typeof shopId !== "string") return;
    const liveShopId: string = shopId;
    let active = true;
    apiRequest<LiveCustomerDetail>(shopPath(liveShopId, `/customers/${customerId}`)).then((value) => { if (active) setCustomer(value); }).catch((caught: unknown) => { if (active) setError(caught instanceof Error ? caught.message : "Müşteri yüklenemedi."); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [runtime.config, customerId]);
  return <LiveGate title="Müşteri" description="Müşteri ve araç ayrıntısı." loading={runtime.loading || loading} config={runtime.config} error={runtime.error ?? error}>{customer ? <div className="page-stack customer-detail"><BackLink href="/customers">Müşterilere dön</BackLink><PageHeading eyebrow="Müşteri" title={customer.name} description={customer.phone} /><div className="detail-grid"><section className="surface-card detail-card"><h2>İletişim</h2><dl className="key-value-list"><div><dt>Telefon</dt><dd>{customer.phone}</dd></div><div><dt>E-posta</dt><dd>{customer.email ?? "—"}</dd></div><div><dt>Açık bakiye</dt><dd className="money">{formatMoney(customer.openBalanceMinor)}</dd></div></dl></section><section className="surface-card detail-card"><h2>Araçlar</h2>{customer.vehicles.length === 0 ? <p className="muted-copy">Henüz araç kaydı yok.</p> : <div className="key-value-list">{customer.vehicles.map((vehicle) => <div key={vehicle.id}><dt>{vehicle.plate}</dt><dd>{vehicle.modelYear ?? "—"} {vehicle.make} {vehicle.model}<small>{vehicle.mileageKm === null ? "Kilometre yok" : `${formatNumber(vehicle.mileageKm)} km`}</small></dd></div>)}</div>}</section><section className="surface-card detail-card detail-card--wide"><h2>Müşteri notu</h2><p>{customer.note ?? "Not eklenmemiş."}</p></section></div></div> : <EmptyState title="Müşteri bulunamadı." detail={error ?? "Kayıt bu servise ait olmayabilir."} />}</LiveGate>;
}

export function LiveInvoicesPage() {
  const runtime = useRuntimeConfig();
  const [rows, setRows] = useState<LiveInvoice[]>([]);
  const [filter, setFilter] = useState<"all" | LiveInvoice["paymentStatus"]>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  useEffect(() => {
    const shopId = runtime.config?.shopId;
    if (typeof shopId !== "string") return;
    const liveShopId: string = shopId;
    let active = true;
    async function loadInvoices() {
      setLoading(true); setError(null);
      try { const suffix = filter === "all" ? "/invoices?limit=100" : `/invoices?paymentStatus=${filter}&limit=100`; const nextRows = await apiRequest<LiveInvoice[]>(shopPath(liveShopId, suffix)); if (active) setRows(nextRows); } catch (caught) { if (active) setError(caught instanceof Error ? caught.message : "Faturalar yüklenemedi."); } finally { if (active) setLoading(false); }
    }
    void loadInvoices();
    return () => { active = false; };
  }, [runtime.config, filter, refreshKey]);
  return <LiveGate title="Faturalar" description="Fatura ve tahsilat durumlarını izleyin." loading={runtime.loading} config={runtime.config} error={runtime.error}><div className="page-stack"><PageHeading title="Faturalar" description="Canlı fatura ve tahsilat durumları." action={<button type="button" className="button button--secondary button--compact" onClick={() => setRefreshKey((value) => value + 1)} disabled={loading}><RefreshCw size={15} aria-hidden="true" />Yenile</button>} /><div className="filter-pills" aria-label="Fatura durumu filtresi">{(["all", "draft", "unpaid", "partial", "paid"] as const).map((value) => <button type="button" key={value} className={filter === value ? "is-active" : ""} aria-pressed={filter === value} onClick={() => setFilter(value)}>{value === "all" ? "Tümü" : value === "draft" ? "Taslak" : value === "unpaid" ? "Ödenmedi" : value === "partial" ? "Kısmi" : "Ödendi"}</button>)}</div>{error && <p className="form-error" role="alert">{error}</p>}{loading && rows.length === 0 ? <p className="loading-state">Faturalar yükleniyor…</p> : rows.length === 0 ? <EmptyState title="Fatura bulunamadı." detail="Bu filtrede kayıt yok." /> : <><div className="data-table-wrap"><table className="data-table"><thead><tr><th>Fatura no</th><th>Müşteri</th><th>Toplam</th><th>Ödenen</th><th>Kalan</th><th>Durum</th></tr></thead><tbody>{rows.map((invoice) => <tr key={invoice.id}><td><Link className="table-link" href={`/work-orders/${invoice.workOrder.id}?tab=fatura`}>{invoice.number}</Link></td><td>{invoice.customer.name}</td><td className="money">{formatMoney(invoice.totals.totalMinor, invoice.currency)}</td><td className="money">{formatMoney(invoice.totals.paidMinor, invoice.currency)}</td><td className="money">{formatMoney(invoice.totals.remainingMinor, invoice.currency)}</td><td><PaymentStatus status={invoice.paymentStatus} /></td></tr>)}</tbody></table></div><div className="invoice-card-list">{rows.map((invoice) => <Link key={invoice.id} href={`/work-orders/${invoice.workOrder.id}?tab=fatura`} className="invoice-mobile-card"><div><strong>{invoice.number}</strong><PaymentStatus status={invoice.paymentStatus} /></div><p>{invoice.customer.name}</p><footer><span>Kalan {formatMoney(invoice.totals.remainingMinor, invoice.currency)}</span><b>{formatMoney(invoice.totals.totalMinor, invoice.currency)}</b></footer></Link>)}</div></>}</div></LiveGate>;
}

export function LiveCalendarPage() {
  const runtime = useRuntimeConfig();
  const [appointments, setAppointments] = useState<LiveAppointment[]>([]);
  const [date, setDate] = useState(() => new Date());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const dayKey = date.toISOString().slice(0, 10);
  const dayStartIso = `${dayKey}T00:00:00.000Z`;
  const nextDay = new Date(dayStartIso); nextDay.setUTCDate(nextDay.getUTCDate() + 1);
  const dayEndIso = nextDay.toISOString();
  useEffect(() => {
    const shopId = runtime.config?.shopId;
    if (typeof shopId !== "string") return;
    const liveShopId: string = shopId;
    let active = true;
    async function loadAppointments() {
      setLoading(true); setError(null);
      try { const nextRows = await apiRequest<LiveAppointment[]>(shopPath(liveShopId, `/appointments?from=${encodeURIComponent(dayStartIso)}&to=${encodeURIComponent(dayEndIso)}&limit=100`)); if (active) setAppointments(nextRows); } catch (caught) { if (active) setError(caught instanceof Error ? caught.message : "Randevular yüklenemedi."); } finally { if (active) setLoading(false); }
    }
    void loadAppointments();
    return () => { active = false; };
  }, [runtime.config, dayStartIso, dayEndIso, refreshKey]);
  const dayLabel = new Intl.DateTimeFormat("tr-TR", { dateStyle: "full", timeZone: "Europe/Istanbul" }).format(date);
  return <LiveGate title="Takvim" description="Randevu ve araç kabul planınızı yönetin." loading={runtime.loading} config={runtime.config} error={runtime.error}><div className="page-stack"><PageHeading title="Takvim" description={dayLabel} action={<div className="button-row"><input type="date" aria-label="Takvim günü" value={date.toISOString().slice(0, 10)} onChange={(event) => setDate(new Date(`${event.target.value}T12:00:00`))} /><button type="button" className="button button--secondary button--compact" onClick={() => setRefreshKey((value) => value + 1)} disabled={loading}><RefreshCw size={15} aria-hidden="true" />Yenile</button></div>} />{error && <p className="form-error" role="alert">{error}</p>}{loading && appointments.length === 0 ? <p className="loading-state">Randevular yükleniyor…</p> : appointments.length === 0 ? <EmptyState title="Bu gün için randevu yok." detail="Yeni randevu oluşturma akışı sonraki canlı dilimdir." /> : <section className="surface-card calendar-day"><div className="calendar-day__header"><CalendarDays size={18} aria-hidden="true" /><span>Günün randevuları</span></div><div className="calendar-appointments">{appointments.map((appointment) => <article key={appointment.id}><time>{new Intl.DateTimeFormat("tr-TR", { timeStyle: "short", timeZone: "Europe/Istanbul" }).format(new Date(appointment.startsAt))}</time><div><strong>{appointment.customer.name}</strong><p>{appointment.vehicle.make} {appointment.vehicle.model} · {appointment.vehicle.plate}</p><small>{appointment.reason} · {appointment.technician?.name ?? "Teknisyen atanmadı"}</small></div><span className="status-badge status-badge--planned">{appointment.state}</span></article>)}</div></section>}</div></LiveGate>;
}

export function LiveSettingsPage() {
  const runtime = useRuntimeConfig();
  const [tab, setTab] = useState<"service" | "team">("service");
  const [settings, setSettings] = useState<LiveShopSettings | null>(null);
  const [members, setMembers] = useState<LiveMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    const shopId = runtime.config?.shopId;
    if (typeof shopId !== "string") return;
    const liveShopId: string = shopId;
    let active = true;
    Promise.all([apiRequest<LiveShopSettings>(shopPath(liveShopId, "/settings")), apiRequest<LiveMember[]>(shopPath(liveShopId, "/members"))]).then(([nextSettings, nextMembers]) => { if (active) { setSettings(nextSettings); setMembers(nextMembers); } }).catch((caught: unknown) => { if (active) setError(caught instanceof Error ? caught.message : "Ayarlar yüklenemedi."); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [runtime.config]);
  async function save() {
    if (!runtime.config?.shopId || !settings) return;
    setBusy(true); setError(null); setNotice(null);
    try { const updated = await apiRequest<LiveShopSettings>(shopPath(runtime.config.shopId, "/settings"), { method: "PATCH", body: JSON.stringify(settings) }); setSettings(updated); setNotice("Servis ayarları kaydedildi."); } catch (caught) { setError(caught instanceof Error ? caught.message : "Ayarlar kaydedilemedi."); } finally { setBusy(false); }
  }
  return <LiveGate title="Ayarlar" description="Servis bilgileri ve ekip erişimi." loading={runtime.loading || loading} config={runtime.config} error={runtime.error ?? error}>{settings ? <div className="page-stack settings-page"><PageHeading title="Ayarlar" description="Canlı servis ayarlarınız." /><div className="settings-layout"><nav className="settings-nav" aria-label="Ayarlar"><button type="button" className={tab === "service" ? "is-active" : ""} onClick={() => setTab("service")}><Settings2 size={17} aria-hidden="true" />Servis bilgileri</button><button type="button" className={tab === "team" ? "is-active" : ""} onClick={() => setTab("team")}><UsersRound size={17} aria-hidden="true" />Ekip</button></nav><section className="surface-card settings-content">{error && <p className="form-error" role="alert">{error}</p>}{notice && <p className="form-success" role="status">{notice}</p>}{tab === "service" ? <><div className="surface-card__header"><div><h2>Servis bilgileri</h2><p>İş emri ve e-belge temel ayarları.</p></div></div><div className="form-grid"><Field label="İşletme adı"><input value={settings.name} onChange={(event) => setSettings({ ...settings, name: event.target.value })} /></Field><Field label="Telefon"><input value={settings.phone ?? ""} onChange={(event) => setSettings({ ...settings, phone: event.target.value || null })} /></Field><Field label="Adres"><textarea rows={3} value={settings.address ?? ""} onChange={(event) => setSettings({ ...settings, address: event.target.value || null })} /></Field><Field label="Saat dilimi"><input value={settings.timeZone} onChange={(event) => setSettings({ ...settings, timeZone: event.target.value })} /></Field><Field label="Varsayılan işçilik (₺)"><input inputMode="decimal" value={(settings.defaultLaborRateMinor / 100).toFixed(2)} onChange={(event) => setSettings({ ...settings, defaultLaborRateMinor: Math.max(0, Math.round(Number(event.target.value.replace(",", ".")) * 100)) })} /></Field><Field label="KDV oranı (%)"><input inputMode="decimal" value={settings.defaultTaxRateBps / 100} onChange={(event) => setSettings({ ...settings, defaultTaxRateBps: Math.max(0, Math.round(Number(event.target.value.replace(",", ".")) * 100)) })} /></Field><Field label="Fatura ön eki"><input value={settings.invoicePrefix} onChange={(event) => setSettings({ ...settings, invoicePrefix: event.target.value })} /></Field></div><Button onClick={() => void save()} disabled={busy}>Değişiklikleri kaydet</Button></> : <><div className="surface-card__header"><div><h2>Ekip</h2><p>Servis erişimi olan kullanıcılar.</p></div><Button compact disabled><Plus size={16} aria-hidden="true" />Davet et</Button></div><div className="settings-team-list">{members.map((member) => <article key={member.membershipId}><span className="avatar">{member.name.slice(0, 2).toUpperCase()}</span><div><strong>{member.name}</strong><span>{member.role} · {member.active ? "Aktif" : "Pasif"}</span></div></article>)}</div></>}</section></div></div> : <EmptyState title="Servis ayarı bulunamadı." detail={error ?? undefined} />}</LiveGate>;
}
