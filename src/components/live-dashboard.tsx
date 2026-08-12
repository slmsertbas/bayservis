"use client";

import Link from "next/link";
import { AlertCircle, ArrowUpRight, ChevronRight, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { EmptyState, PageHeading } from "@/components/ui";
import { apiRequest, shopPath, statusLabel, useRuntimeConfig, type LiveDashboard, type ApiStatus } from "@/lib/live-api";
import { formatMoney } from "@/lib/formatters";

function Status({ status }: { status: ApiStatus }) {
  const tone = { planned: "planned", vehicle_received: "received", inspecting: "inspection", awaiting_approval: "approval", in_progress: "progress", waiting_parts: "parts", ready_for_delivery: "ready", completed: "complete" }[status];
  return <span className={`status-badge status-badge--${tone}`}>{statusLabel(status)}</span>;
}

export function LiveDashboardPage() {
  const { loading: configLoading, config, error: configError } = useRuntimeConfig();
  const [dashboard, setDashboard] = useState<LiveDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const shopId = config?.shopId;
    if (typeof shopId !== "string") return;
    const liveShopId: string = shopId;
    let active = true;
    async function loadDashboard() {
      setLoading(true);
      setError(null);
      try {
        const nextDashboard = await apiRequest<LiveDashboard>(shopPath(liveShopId, "/dashboard"));
        if (active) setDashboard(nextDashboard);
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : "Genel bakış yüklenemedi.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadDashboard();
    return () => { active = false; };
  }, [config, refreshKey]);

  if (configLoading) return <div className="page-stack"><PageHeading title="Genel Bakış" description="Veriler yükleniyor…" /></div>;
  if (configError || !config?.configured) return <div className="page-stack"><PageHeading title="Genel Bakış" description="Servis operasyonunuzun canlı özeti." /><EmptyState title="Canlı API bağlantısı yapılandırılmamış." detail="BAYSERVIS_API_URL ve BAYSERVIS_SHOP_ID ayarlarını ekledikten sonra gerçek veriler burada görünür." /></div>;

  return (
    <div className="page-stack">
      <PageHeading eyebrow={new Intl.DateTimeFormat("tr-TR", { dateStyle: "full", timeZone: "Europe/Istanbul" }).format(new Date())} title="Genel Bakış" description="Servisinizdeki canlı iş akışı." action={<button type="button" className="button button--secondary button--compact" onClick={() => setRefreshKey((value) => value + 1)} disabled={loading}><RefreshCw size={15} aria-hidden="true" />Yenile</button>} />
      {error && <p className="form-error" role="alert">{error}</p>}
      {loading && !dashboard ? <p className="loading-state">Genel bakış yükleniyor…</p> : dashboard && <>
        <section className="metric-grid" aria-label="Aylık özet">
          <article><span>Bu ayki ciro</span><strong>{formatMoney(dashboard.metrics.currentMonthRevenueMinor)}</strong><small><ArrowUpRight size={14} aria-hidden="true" /> Gerçekleşen ödemeler</small></article>
          <article><span>Tamamlanan iş emirleri</span><strong>{dashboard.metrics.completedWorkOrders}</strong><small>Bu ay</small></article>
          <article><span>Ortalama iş emri tutarı</span><strong>{formatMoney(dashboard.metrics.averageWorkOrderMinor)}</strong><small>Son tamamlanan işler</small></article>
        </section>
        <section className="two-column-grid">
          <article className="surface-card dashboard-card">
            <div className="surface-card__header"><div><h2>Dikkat gerekenler</h2><p>Öncelikli iş emirleri</p></div><Link href="/work-orders" className="text-link">Tümünü gör <ChevronRight size={15} aria-hidden="true" /></Link></div>
            {dashboard.attention.length === 0 ? <EmptyState title="Açık bir uyarı yok." detail="İş akışınız güncel görünüyor." /> : <div className="attention-list">{dashboard.attention.map((item) => <Link key={item.workOrderId} href={`/work-orders/${item.workOrderId}`}><AlertCircle size={18} aria-hidden="true" /><span><strong>#{item.number} · {item.customerName}</strong><small>{item.vehicle} · {formatMoney(item.totalMinor)}</small></span><Status status={item.operationalStatus} /><ChevronRight size={16} aria-hidden="true" /></Link>)}</div>}
          </article>
          <article className="surface-card dashboard-card"><div className="surface-card__header"><div><h2>Sonraki adım</h2><p>Operasyonunuzu canlı kayıtla ilerletin.</p></div></div><div className="dashboard-empty-copy"><strong>İş emri → kontrol → müşteri onayı → teslimat</strong><p>Her geçiş API tarafından doğrulanır; onaylanmayan kapsam işleme alınamaz.</p><Link href="/work-orders" className="button button--secondary button--compact">İş emirlerine git <ChevronRight size={15} aria-hidden="true" /></Link></div></article>
        </section>
      </>}
    </div>
  );
}
