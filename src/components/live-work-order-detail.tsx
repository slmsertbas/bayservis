"use client";

import Link from "next/link";
import { CheckCircle2, CircleAlert, ClipboardCheck, FileText, Link2, Send, Wrench } from "lucide-react";
import { useEffect, useState } from "react";
import { BackLink } from "@/components/app-shell";
import { Button, EmptyState, Field, PageHeading } from "@/components/ui";
import { apiRequest, quoteStatusLabel, shopPath, statusLabel, useRuntimeConfig, type ApiStatus, type LiveInspectionSession, type LiveInvoice, type LiveQuote, type LiveWorkOrder, type PaymentMethod } from "@/lib/live-api";
import { formatDemoDate, formatMoney, formatNumber } from "@/lib/formatters";

type DetailTab = "genel" | "kontrol" | "teklif" | "fatura";
const detailTabs: Array<{ id: DetailTab; label: string }> = [{ id: "genel", label: "Genel" }, { id: "kontrol", label: "Kontrol" }, { id: "teklif", label: "Teklif" }, { id: "fatura", label: "Fatura" }];

function Status({ status }: { status: ApiStatus }) {
  const tone = { planned: "planned", vehicle_received: "received", inspecting: "inspection", awaiting_approval: "approval", in_progress: "progress", waiting_parts: "parts", ready_for_delivery: "ready", completed: "complete" }[status];
  return <span className={`status-badge status-badge--${tone}`}>{statusLabel(status)}</span>;
}

function PaymentStatus({ status }: { status: LiveInvoice["paymentStatus"] }) {
  const labels = { draft: "Taslak", unpaid: "Ödenmedi", partial: "Kısmi ödendi", paid: "Ödendi" };
  const tones = { draft: "draft", unpaid: "unpaid", partial: "partial", paid: "paid" };
  return <span className={`status-badge status-badge--${tones[status]}`}>{labels[status]}</span>;
}

function quoteGroupLabel(group: "required" | "recommended" | "optional") {
  return { required: "Gerekli", recommended: "Önerilen", optional: "İsteğe bağlı" }[group];
}

function parseMajor(value: string) {
  const parsed = Number(value.replace(",", "."));
  return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed * 100) : 0;
}

export function LiveWorkOrderDetailPage({ workOrderId, initialTab }: { workOrderId: string; initialTab?: string }) {
  const { loading: configLoading, config, error: configError } = useRuntimeConfig();
  const [workOrder, setWorkOrder] = useState<LiveWorkOrder | null>(null);
  const [quotes, setQuotes] = useState<LiveQuote[]>([]);
  const [inspection, setInspection] = useState<LiveInspectionSession | null>(null);
  const [invoice, setInvoice] = useState<LiveInvoice | null>(null);
  const [tab, setTab] = useState<DetailTab>(detailTabs.some((item) => item.id === initialTab) ? initialTab as DetailTab : "genel");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [approvalUrl, setApprovalUrl] = useState<string | null>(null);
  const [quoteTitle, setQuoteTitle] = useState("");
  const [quoteLabor, setQuoteLabor] = useState("");
  const [quoteParts, setQuoteParts] = useState("");
  const [quoteGroup, setQuoteGroup] = useState<"required" | "recommended" | "optional">("required");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("card");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const shopId = config?.shopId;
    if (typeof shopId !== "string") return;
    const liveShopId: string = shopId;
    let active = true;
    async function loadDetail() {
      setLoading(true); setError(null);
      try {
        const [loadedWorkOrder, loadedQuotes, loadedInspection, loadedInvoices] = await Promise.all([
          apiRequest<LiveWorkOrder>(shopPath(liveShopId, `/work-orders/${workOrderId}`)),
          apiRequest<LiveQuote[]>(shopPath(liveShopId, `/work-orders/${workOrderId}/quote-versions`)),
          apiRequest<LiveInspectionSession | null>(shopPath(liveShopId, `/work-orders/${workOrderId}/inspection-sessions`)),
          apiRequest<LiveInvoice[]>(shopPath(liveShopId, "/invoices?limit=100")),
        ]);
        if (!active) return;
        setWorkOrder(loadedWorkOrder); setQuotes(loadedQuotes); setInspection(loadedInspection); setInvoice(loadedInvoices.find((item) => item.workOrder.id === workOrderId) ?? null);
        if (loadedWorkOrder.quote?.totalMinor) setPaymentAmount((loadedWorkOrder.quote.totalMinor / 100).toFixed(2));
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : "İş emri yüklenemedi.");
      } finally { if (active) setLoading(false); }
    }
    void loadDetail();
    return () => { active = false; };
  }, [config, refreshKey, workOrderId]);

  const latestQuote = quotes[0] ?? null;
  const nextAction = (() => {
    if (!workOrder) return null;
    if (workOrder.operationalStatus === "planned") return { label: "Aracı kabul et", to: "vehicle_received" as ApiStatus };
    if (workOrder.operationalStatus === "awaiting_approval" && latestQuote?.status === "approved") return { label: "İşleme başla", to: "in_progress" as ApiStatus };
    if (workOrder.operationalStatus === "in_progress") return { label: "Teslime hazır işaretle", to: "ready_for_delivery" as ApiStatus };
    if (workOrder.operationalStatus === "waiting_parts") return { label: "İşleme devam et", to: "in_progress" as ApiStatus };
    if (workOrder.operationalStatus === "ready_for_delivery") return { label: "Teslimi tamamla", to: "completed" as ApiStatus };
    return null;
  })();

  async function runAction(action: () => Promise<void>, successMessage: string) {
    setBusy(true); setError(null); setNotice(null);
    try { await action(); setNotice(successMessage); setRefreshKey((value) => value + 1); } catch (caught) { setError(caught instanceof Error ? caught.message : "İşlem tamamlanamadı."); } finally { setBusy(false); }
  }

  if (configLoading) return <div className="page-stack"><PageHeading title="İş Emri" description="Veriler yükleniyor…" /></div>;
  if (configError || !config?.configured) return <div className="page-stack"><BackLink href="/work-orders">İş emirlerine dön</BackLink><EmptyState title="Canlı API bağlantısı yapılandırılmamış." detail="Gerçek iş emri ayrıntısı için uygulama yapılandırmasını tamamlayın." /></div>;
  if (loading && !workOrder) return <div className="page-stack"><BackLink href="/work-orders">İş emirlerine dön</BackLink><PageHeading title="İş Emri" description="İş emri yükleniyor…" /></div>;
  if (!workOrder) return <div className="page-stack"><BackLink href="/work-orders">İş emirlerine dön</BackLink><EmptyState title="İş emri bulunamadı." detail={error ?? "Kayıt silinmiş veya bu servise ait olmayabilir."} /></div>;

  const remaining = invoice?.totals.remainingMinor ?? 0;
  return <div className="page-stack work-order-detail">
    <BackLink href="/work-orders">İş emirlerine dön</BackLink>
    <section className="work-order-summary surface-card"><div className="work-order-summary__main"><div><p className="eyebrow">İş emri</p><h1>#{workOrder.number}</h1></div><Status status={workOrder.operationalStatus} /></div><div className="work-order-summary__facts"><div><span className="avatar avatar--large">{workOrder.customer.name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()}</span><p><strong>{workOrder.customer.name}</strong><span>{workOrder.vehicle.modelYear ?? "—"} {workOrder.vehicle.make} {workOrder.vehicle.model} · {workOrder.vehicle.plate}</span></p></div><dl><div><dt>Teknisyen</dt><dd>{workOrder.technician?.name ?? "Atanmadı"}</dd></div><div><dt>Teslim hedefi</dt><dd>{workOrder.promisedAt ? formatDemoDate(workOrder.promisedAt, { dateStyle: "medium", timeStyle: "short" }) : "Belirtilmedi"}</dd></div><div><dt>Teklif</dt><dd className="money">{workOrder.quote ? formatMoney(workOrder.quote.totalMinor) : "—"}</dd></div></dl></div></section>
    {error && <p className="form-error" role="alert">{error}</p>}{notice && <p className="form-success" role="status">{notice}</p>}
    <section className="next-step"><div><span className="feature-icon"><CircleAlert size={18} aria-hidden="true" /></span><div><strong>{nextAction ? nextAction.label : workOrder.operationalStatus === "vehicle_received" || workOrder.operationalStatus === "inspecting" ? "Araç kontrolünü tamamlayın." : "İş emri mevcut aşamasında."}</strong><p>{workOrder.operationalStatus === "awaiting_approval" ? "Onaylanmış kapsam olmadan işleme başlanamaz." : "Durum geçişleri ve onaylar sunucu tarafından doğrulanır."}</p></div></div><div className="button-row">{nextAction && <Button compact onClick={() => void runAction(async () => { await apiRequest(shopPath(config.shopId!, `/work-orders/${workOrder.id}/transitions`), { method: "POST", body: JSON.stringify({ to: nextAction.to, expectedVersion: workOrder.rowVersion }) }); }, `${statusLabel(nextAction.to)} durumuna geçirildi.`)} disabled={busy}><CheckCircle2 size={16} aria-hidden="true" />{nextAction.label}</Button>}{(workOrder.operationalStatus === "vehicle_received" || workOrder.operationalStatus === "inspecting") && <Link href={`/technician/work-orders/${workOrder.id}`} className="button button--secondary button--compact"><ClipboardCheck size={16} aria-hidden="true" />Kontrole git</Link>}</div></section>
    <div className="tabs" role="tablist" aria-label="İş emri ayrıntıları">{detailTabs.map((item) => <button type="button" key={item.id} className={tab === item.id ? "is-active" : ""} onClick={() => setTab(item.id)} role="tab" aria-selected={tab === item.id}>{item.label}</button>)}</div>
    {tab === "genel" && <div className="detail-grid"><section className="surface-card detail-card"><h2>Müşteri ve araç</h2><Link href={`/customers/${workOrder.customer.id}`} className="customer-mini"><span className="avatar">{workOrder.customer.name.slice(0, 2).toUpperCase()}</span><span><strong>{workOrder.customer.name}</strong><small>{workOrder.customer.phone}</small></span></Link><dl className="key-value-list"><div><dt>Araç</dt><dd>{workOrder.vehicle.modelYear ?? "—"} {workOrder.vehicle.make} {workOrder.vehicle.model}</dd></div><div><dt>Plaka</dt><dd>{workOrder.vehicle.plate}</dd></div><div><dt>Kilometre</dt><dd>{workOrder.intakeMileageKm === null ? "—" : `${formatNumber(workOrder.intakeMileageKm)} km`}</dd></div></dl></section><section className="surface-card detail-card"><h2>Müşteri şikayeti</h2><p className="quote-text">“{workOrder.complaint}”</p><div className="note-box"><Wrench size={17} aria-hidden="true" /><span>İş emri yaşam döngüsü, değişiklikleri geçmişe kaydeder.</span></div></section></div>}
    {tab === "kontrol" && <section className="surface-card inspection-overview"><div className="surface-card__header"><div><h2>Kontrol özeti</h2><p>{inspection ? (inspection.completedAt ? `Tamamlandı · ${formatDemoDate(inspection.completedAt, { dateStyle: "medium", timeStyle: "short" })}` : "Devam ediyor") : "Henüz kontrol oturumu yok."}</p></div><Link href={`/technician/work-orders/${workOrder.id}`} className="button button--secondary button--compact"><ClipboardCheck size={16} aria-hidden="true" />Teknisyen görünümü</Link></div>{!inspection ? <EmptyState title="Kontrol başlatılmadı." detail="Teknisyen görünümünden servis kontrol listesini başlatın." /> : <div className="inspection-summary-list">{inspection.items.map((item) => <article key={item.id}><span className={`inspection-dot inspection-dot--${item.result}`} /><div><strong>{item.title}</strong><p>{item.detail ?? ""}</p>{item.note && <small>{item.note}</small>}</div><span className={`inspection-label inspection-label--${item.result}`}>{item.result === "normal" ? "Normal" : item.result === "attention" ? "Dikkat gerekiyor" : "Acil"}</span></article>)}</div>}</section>}
    {tab === "teklif" && <section className="surface-card proposal-panel"><div className="surface-card__header"><div><h2>Teklif sürümleri</h2><p>Onaylanan fiyat ve kapsam değiştirilemez; revizyon yeni sürüm oluşturur.</p></div><Button compact onClick={() => setNotice("Yeni teklif kalemi formunu doldurun.")}><FileText size={16} aria-hidden="true" />Yeni sürüm</Button></div><div className="live-quote-builder"><Field label="Kalem adı"><input value={quoteTitle} onChange={(event) => setQuoteTitle(event.target.value)} placeholder="Örn. Ön fren balatası değişimi" /></Field><Field label="Grup"><select value={quoteGroup} onChange={(event) => setQuoteGroup(event.target.value as typeof quoteGroup)}><option value="required">Gerekli</option><option value="recommended">Önerilen</option><option value="optional">İsteğe bağlı</option></select></Field><Field label="İşçilik (₺)"><input inputMode="decimal" value={quoteLabor} onChange={(event) => setQuoteLabor(event.target.value)} placeholder="0" /></Field><Field label="Parça (₺)"><input inputMode="decimal" value={quoteParts} onChange={(event) => setQuoteParts(event.target.value)} placeholder="0" /></Field><Button compact disabled={busy || !quoteTitle.trim() || (parseMajor(quoteLabor) + parseMajor(quoteParts) <= 0)} onClick={() => void runAction(async () => { await apiRequest(shopPath(config.shopId!, `/work-orders/${workOrder.id}/quote-versions`), { method: "POST", body: JSON.stringify({ items: [{ group: quoteGroup, included: true, title: quoteTitle.trim(), description: null, laborMinor: parseMajor(quoteLabor), partsMinor: parseMajor(quoteParts), sortOrder: 0 }] }) }); setQuoteTitle(""); setQuoteLabor(""); setQuoteParts(""); }, "Teklif sürümü oluşturuldu.")}>Teklif sürümü oluştur</Button></div>{quotes.length === 0 ? <EmptyState title="Henüz teklif yok." detail="Kontrol tamamlandıktan sonra teklif kalemlerini ekleyin." /> : <div className="live-quote-list">{quotes.map((quote) => <article key={quote.id} className="live-quote-card"><div className="surface-card__header"><div><h3>Teklif v{quote.versionNumber}</h3><p>{quote.items.length} kalem · KDV %{quote.taxRateBps / 100}</p></div><span className="status-badge status-badge--approval">{quoteStatusLabel(quote.status)}</span></div><div className="proposal-groups">{quote.items.map((item) => <div className="proposal-line" key={item.id}><span><strong>{item.title}</strong><small>{quoteGroupLabel(item.group)}</small></span><b>{formatMoney(item.laborMinor + item.partsMinor)}</b></div>)}</div><dl className="quote-totals"><div><dt>Ara toplam</dt><dd>{formatMoney(quote.totals.subtotalMinor)}</dd></div><div><dt>KDV</dt><dd>{formatMoney(quote.totals.taxMinor)}</dd></div><div className="quote-totals__total"><dt>Toplam</dt><dd>{formatMoney(quote.totals.totalMinor)}</dd></div></dl><div className="button-row">{quote.status === "draft" && <Button compact onClick={() => void runAction(async () => { const result = await apiRequest<{ approvalUrl: string }>(shopPath(config.shopId!, `/quote-versions/${quote.id}/send`), { method: "POST", body: JSON.stringify({ expiresInDays: 7 }) }); setApprovalUrl(result.approvalUrl); }, "Teklif müşteriye gönderildi.")} disabled={busy}><Send size={16} aria-hidden="true" />Müşteriye gönder</Button>}{quote.status === "sent" && <Button compact tone="secondary" onClick={() => void runAction(async () => { const result = await apiRequest<{ approvalUrl: string }>(shopPath(config.shopId!, `/quote-versions/${quote.id}/send`), { method: "POST", body: JSON.stringify({ expiresInDays: 7 }) }); setApprovalUrl(result.approvalUrl); }, "Yeni onay bağlantısı oluşturuldu.")} disabled={busy}><Link2 size={16} aria-hidden="true" />Bağlantıyı yenile</Button>}{quote.status === "approved" && <span className="form-success">Kapsam onaylandı.</span>}</div></article>)}</div>}{approvalUrl && <p className="share-link"><strong>Onay bağlantısı:</strong> <a href={approvalUrl} target="_blank" rel="noreferrer">{approvalUrl}</a></p>}</section>}
    {tab === "fatura" && <section className="surface-card invoice-panel"><div className="surface-card__header"><div><p className="eyebrow">Fatura</p><h2>{invoice ? `F-${invoice.number}` : "Fatura oluşturulmadı"}</h2><p>{invoice?.issuedAt ? formatDemoDate(invoice.issuedAt, { dateStyle: "medium" }) : "Onaylı teklif üzerinden oluşturulur."}</p></div>{invoice && <PaymentStatus status={invoice.paymentStatus} />}</div>{!invoice ? <><EmptyState title="Bu iş emri için fatura yok." detail="Onaylı teklif ve işlem başlangıcından sonra taslak fatura oluşturabilirsiniz." /><Button compact disabled={busy || !["in_progress", "waiting_parts", "ready_for_delivery", "completed"].includes(workOrder.operationalStatus)} onClick={() => void runAction(async () => { await apiRequest(shopPath(config.shopId!, `/work-orders/${workOrder.id}/invoices`), { method: "POST", body: "{}" }); }, "Fatura taslağı oluşturuldu.")}><FileText size={16} aria-hidden="true" />Fatura oluştur</Button></> : <><dl className="invoice-lines"><div><dt>İşçilik</dt><dd>{formatMoney(invoice.totals.laborMinor, invoice.currency)}</dd></div><div><dt>Parça</dt><dd>{formatMoney(invoice.totals.partsMinor, invoice.currency)}</dd></div><div><dt>KDV</dt><dd>{formatMoney(invoice.totals.taxMinor, invoice.currency)}</dd></div><div className="invoice-lines__total"><dt>Toplam</dt><dd>{formatMoney(invoice.totals.totalMinor, invoice.currency)}</dd></div><div><dt>Ödenen</dt><dd>{formatMoney(invoice.totals.paidMinor, invoice.currency)}</dd></div><div><dt>Kalan</dt><dd>{formatMoney(invoice.totals.remainingMinor, invoice.currency)}</dd></div></dl><div className="button-row">{invoice.state === "draft" && <Button compact onClick={() => void runAction(async () => { await apiRequest(shopPath(config.shopId!, `/invoices/${invoice.id}/issue`), { method: "POST", body: "{}" }); }, "Fatura kesildi.")} disabled={busy}><CheckCircle2 size={16} aria-hidden="true" />Faturayı kes</Button>}</div><div className="payment-capture"><h3>Ödeme kaydet</h3><div className="live-quote-builder"><Field label="Tutar (₺)"><input inputMode="decimal" value={paymentAmount || (remaining / 100).toFixed(2)} onChange={(event) => setPaymentAmount(event.target.value)} /></Field><Field label="Yöntem"><select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value as PaymentMethod)}><option value="card">Kart</option><option value="cash">Nakit</option><option value="bank_transfer">Havale / EFT</option><option value="other">Diğer</option></select></Field><Button compact disabled={busy || remaining <= 0} onClick={() => void runAction(async () => { await apiRequest(shopPath(config.shopId!, `/invoices/${invoice.id}/payments`), { method: "POST", headers: { "Idempotency-Key": `payment-${invoice.id}-${Date.now()}` }, body: JSON.stringify({ amountMinor: parseMajor(paymentAmount || (remaining / 100).toFixed(2)), method: paymentMethod }) }); }, "Ödeme kaydedildi.")}>Ödemeyi kaydet</Button></div></div></>}</section>}
  </div>;
}
