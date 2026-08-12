"use client";

import Link from "next/link";
import { RefreshCw, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { EmptyState, PageHeading } from "@/components/ui";
import { apiRequest, shopPath, statusLabel, useRuntimeConfig, type ApiStatus, type LiveWorkOrder } from "@/lib/live-api";
import { formatDemoDate, formatMoney } from "@/lib/formatters";

const filters: Array<{ value: ApiStatus | "all"; label: string }> = [
  { value: "all", label: "Tümü" }, { value: "awaiting_approval", label: "Onay bekliyor" }, { value: "in_progress", label: "İşlemde" }, { value: "waiting_parts", label: "Parça bekleniyor" }, { value: "ready_for_delivery", label: "Teslime hazır" }, { value: "inspecting", label: "Kontrol ediliyor" },
];

function Status({ status }: { status: ApiStatus }) {
  const tone = { planned: "planned", vehicle_received: "received", inspecting: "inspection", awaiting_approval: "approval", in_progress: "progress", waiting_parts: "parts", ready_for_delivery: "ready", completed: "complete" }[status];
  return <span className={`status-badge status-badge--${tone}`}>{statusLabel(status)}</span>;
}

export function LiveWorkOrdersPage() {
  const { loading: configLoading, config, error: configError } = useRuntimeConfig();
  const [rows, setRows] = useState<LiveWorkOrder[]>([]);
  const [filter, setFilter] = useState<ApiStatus | "all">("all");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const shopId = config?.shopId;
    if (typeof shopId !== "string") return;
    const liveShopId: string = shopId;
    let active = true;
    async function loadWorkOrders() {
      setLoading(true); setError(null);
      try {
        const suffix = filter === "all" ? "/work-orders?limit=100" : `/work-orders?status=${filter}&limit=100`;
        const nextRows = await apiRequest<LiveWorkOrder[]>(shopPath(liveShopId, suffix));
        if (active) setRows(nextRows);
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : "İş emirleri yüklenemedi.");
      } finally { if (active) setLoading(false); }
    }
    void loadWorkOrders();
    return () => { active = false; };
  }, [config, filter, refreshKey]);
  const visibleRows = useMemo(() => {
    const normalized = query.toLocaleLowerCase("tr-TR");
    return rows.filter((row) => `${row.number} ${row.customer.name} ${row.vehicle.make} ${row.vehicle.model} ${row.vehicle.plate}`.toLocaleLowerCase("tr-TR").includes(normalized));
  }, [query, rows]);

  if (configLoading) return <div className="page-stack"><PageHeading title="İş Emirleri" description="Veriler yükleniyor…" /></div>;
  if (configError || !config?.configured) return <div className="page-stack"><PageHeading title="İş Emirleri" description="Canlı iş emri listesi." /><EmptyState title="Canlı API bağlantısı yapılandırılmamış." detail="Gerçek iş emirlerini görmek için uygulama yapılandırmasını tamamlayın." /></div>;

  return <div className="page-stack">
    <PageHeading title="İş Emirleri" description="Servisteki tüm canlı işleri takip edin." action={<button type="button" className="button button--secondary button--compact" onClick={() => setRefreshKey((value) => value + 1)} disabled={loading}><RefreshCw size={15} aria-hidden="true" />Yenile</button>} />
    <section className="list-toolbar"><label className="local-search"><Search size={17} aria-hidden="true" /><input type="search" aria-label="İş emirlerinde ara" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Müşteri, araç, plaka veya numara ara…" /></label><div className="filter-pills" aria-label="İş emri durumu filtresi">{filters.map((item) => <button type="button" key={item.value} className={filter === item.value ? "is-active" : ""} aria-pressed={filter === item.value} onClick={() => setFilter(item.value)}>{item.label}</button>)}</div></section>
    {error && <p className="form-error" role="alert">{error}</p>}
    {loading && rows.length === 0 ? <p className="loading-state">İş emirleri yükleniyor…</p> : visibleRows.length === 0 ? <EmptyState title="İş emri bulunamadı." detail="Arama veya durum filtresini değiştirin." /> : <>
      <div className="data-table-wrap"><table className="data-table"><thead><tr><th>No</th><th>Müşteri / Araç</th><th>Teknisyen</th><th>Durum</th><th>Teslim</th><th className="align-right">Tutar</th></tr></thead><tbody>{visibleRows.map((row) => <tr key={row.id}><td><Link href={`/work-orders/${row.id}`} className="table-link">{row.number}</Link></td><td><Link href={`/work-orders/${row.id}`} className="table-person"><strong>{row.customer.name}</strong><span>{row.vehicle.modelYear ?? "—"} {row.vehicle.make} {row.vehicle.model} · {row.vehicle.plate}</span></Link></td><td>{row.technician?.name ?? "Atanmadı"}</td><td><Status status={row.operationalStatus} /></td><td>{row.promisedAt ? formatDemoDate(row.promisedAt, { dateStyle: "medium", timeStyle: "short" }) : "—"}</td><td className="align-right money">{row.quote ? formatMoney(row.quote.totalMinor) : "—"}</td></tr>)}</tbody></table></div>
      <div className="work-order-card-list">{visibleRows.map((row) => <Link key={row.id} href={`/work-orders/${row.id}`} className="work-order-mobile-card"><div><span>#{row.number}</span><Status status={row.operationalStatus} /></div><strong>{row.customer.name}</strong><p>{row.vehicle.modelYear ?? "—"} {row.vehicle.make} {row.vehicle.model} · {row.vehicle.plate}</p><footer><span>{row.promisedAt ? formatDemoDate(row.promisedAt, { dateStyle: "medium" }) : "Teslim tarihi yok"}</span><b>{row.quote ? formatMoney(row.quote.totalMinor) : "—"}</b></footer></Link>)}</div>
    </>}
  </div>;
}
