"use client";

import Link from "next/link";
import { useMemo, useState, type KeyboardEvent } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  ClipboardCheck,
  FileDown,
  MessageSquareText,
  ReceiptText,
  Search,
  Send,
  Wrench,
} from "lucide-react";
import { BackLink } from "@/components/app-shell";
import { Button, EmptyState, PageHeading, StatusBadge } from "@/components/ui";
import { customers, teamMembers, vehicles, workOrders } from "@/lib/fixtures";
import { formatMoney, formatNumber } from "@/lib/formatters";
import { type OperationalStatus, type ProposalGroup } from "@/lib/domain";
import { useDemo } from "@/state/demo-provider";

const filters: Array<"Tümü" | OperationalStatus> = ["Tümü", "Onay bekliyor", "İşlemde", "Parça bekleniyor", "Teslime hazır", "Kontrol ediliyor"];

function personFor(customerId: string) {
  return customers.find((customer) => customer.id === customerId)!;
}

function vehicleFor(vehicleId: string) {
  return vehicles.find((vehicle) => vehicle.id === vehicleId)!;
}

function technicianFor(id: string) {
  return teamMembers.find((member) => member.id === id)!;
}

export function WorkOrdersPage() {
  const [filter, setFilter] = useState<"Tümü" | OperationalStatus>("Tümü");
  const [query, setQuery] = useState("");
  const { operationalStatus, totals, notify } = useDemo();
  const rows = useMemo(() => workOrders.map((order) => order.id === "1048" ? { ...order, operationalStatus, totalMinor: totals.totalMinor } : order), [operationalStatus, totals.totalMinor]);
  const visibleRows = rows.filter((order) => {
    const customer = personFor(order.customerId);
    const vehicle = vehicleFor(order.vehicleId);
    const matchesFilter = filter === "Tümü" || order.operationalStatus === filter;
    const haystack = `${order.number} ${customer.name} ${vehicle.make} ${vehicle.model} ${vehicle.plate}`.toLocaleLowerCase("tr");
    return matchesFilter && haystack.includes(query.toLocaleLowerCase("tr"));
  });

  return (
    <div className="page-stack">
      <PageHeading title="İş Emirleri" description="Servisteki tüm işleri takip edin." />
      <section className="list-toolbar"><label className="local-search"><Search size={17} aria-hidden="true" /><input type="search" aria-label="İş emirlerinde ara" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Müşteri, araç veya plaka ara..." /></label><div className="filter-pills" aria-label="İş emri durumu filtresi">{filters.map((item) => <button type="button" key={item} className={filter === item ? "is-active" : ""} aria-pressed={filter === item} onClick={() => setFilter(item)}>{item}</button>)}</div></section>
      {visibleRows.length === 0 ? <EmptyState title="Bu durumda iş emri bulunmuyor." detail="Arama veya durum filtresini değiştirin." /> : <><div className="data-table-wrap"><table className="data-table"><thead><tr><th>No</th><th>Müşteri / Araç</th><th>Teknisyen</th><th>Durum</th><th>Teslim</th><th className="align-right">Tutar</th></tr></thead><tbody>{visibleRows.map((order) => { const customer = personFor(order.customerId); const vehicle = vehicleFor(order.vehicleId); const technician = technicianFor(order.technicianId); const detailAvailable = order.id === "1048"; const title = <><strong>{customer.name}</strong><span>{vehicle.year} {vehicle.make} {vehicle.model} · {vehicle.plate}</span></>; return <tr key={order.id}><td>{detailAvailable ? <Link href="/work-orders/1048" className="table-link">{order.number}</Link> : <button type="button" className="table-link table-link--button" onClick={() => notify("Bu iş emri için ayrıntı ekranı MVP kapsamı dışında.", "info")}>{order.number}</button>}</td><td>{detailAvailable ? <Link href="/work-orders/1048" className="table-person">{title}</Link> : <button type="button" className="table-person table-person--button" onClick={() => notify("Bu iş emri için ayrıntı ekranı MVP kapsamı dışında.", "info")}>{title}</button>}</td><td>{technician.name}</td><td><StatusBadge status={order.operationalStatus} /></td><td>{order.promisedAt}</td><td className="align-right money">{order.totalMinor ? formatMoney(order.totalMinor) : "—"}</td></tr>; })}</tbody></table></div><div className="work-order-card-list">{visibleRows.map((order) => { const customer = personFor(order.customerId); const vehicle = vehicleFor(order.vehicleId); const content = <><div><span>{order.number}</span><StatusBadge status={order.operationalStatus} /></div><strong>{customer.name}</strong><p>{vehicle.year} {vehicle.make} {vehicle.model} · {vehicle.plate}</p><footer><span>{order.promisedAt}</span><b>{order.totalMinor ? formatMoney(order.totalMinor) : "—"}</b></footer></>; return order.id === "1048" ? <Link key={order.id} href="/work-orders/1048" className="work-order-mobile-card">{content}</Link> : <button key={order.id} type="button" className="work-order-mobile-card" onClick={() => notify("Bu iş emri için ayrıntı ekranı MVP kapsamı dışında.", "info")}>{content}</button>; })}</div></>}
    </div>
  );
}

type DetailTab = "genel" | "kontrol" | "teklif" | "fatura" | "gecmis";
const detailTabs: Array<{ id: DetailTab; label: string }> = [{ id: "genel", label: "Genel" }, { id: "kontrol", label: "Kontrol" }, { id: "teklif", label: "Teklif" }, { id: "fatura", label: "Fatura" }, { id: "gecmis", label: "Geçmiş" }];

export function WorkOrderDetailPage({ initialTab }: { initialTab?: string }) {
  const validTab = detailTabs.some((tab) => tab.id === initialTab) ? initialTab as DetailTab : "genel";
  const [tab, setTab] = useState<DetailTab>(validTab);
  const demo = useDemo();
  const customer = personFor("ahmet");
  const vehicle = vehicleFor("megane");
  const technician = technicianFor("mehmet");
  const nextStep = !demo.estimateSent
    ? { title: "Teklifi müşteriye gönderin.", detail: "Müşteri onayı alınmadan onarıma başlanmaz.", action: <Button compact onClick={() => { demo.sendEstimate(); setTab("teklif"); }}><Send size={16} aria-hidden="true" />Teklifi gönder</Button> }
    : !demo.approvalSubmitted
      ? { title: "Müşteri onayı bekleniyor.", detail: "Onay bağlantısını müşterinizle paylaşın.", action: <Link href="/approval/1048" className="button button--secondary button--compact">Onay sayfasını aç <ArrowRight size={16} aria-hidden="true" /></Link> }
      : demo.approvalOutcome === "revision"
        ? { title: "Teklif revizyonu gerekli.", detail: "Müşteri bazı kalemleri reddetti. Kapsamı güncelleyip yeniden gönderin.", action: <Button compact onClick={() => setTab("teklif")}><ReceiptText size={16} aria-hidden="true" />Teklifi düzenle</Button> }
        : demo.operationalStatus === "Onay bekliyor"
          ? { title: "Onay alındı, onarımı başlatabilirsiniz.", detail: "Müşteri teklifin tüm seçili kalemlerini onayladı.", action: <Button compact onClick={demo.startWork}><Wrench size={16} aria-hidden="true" />Onarımı başlat</Button> }
          : demo.operationalStatus === "İşlemde"
            ? { title: "Mekanik işlem sürüyor.", detail: "Ödeme kaydı teslime hazır durumundan bağımsızdır.", action: <div className="button-row"><Button compact tone="secondary" onClick={demo.markWaitingForParts}>Parça bekleniyor</Button><Button compact onClick={demo.markReady}><CheckCircle2 size={16} aria-hidden="true" />Teslime hazır işaretle</Button></div> }
            : demo.operationalStatus === "Parça bekleniyor"
              ? { title: "Parça bekleniyor.", detail: "Parça geldiğinde işleme devam edin.", action: <Button compact onClick={demo.resumeWork}><Wrench size={16} aria-hidden="true" />İşleme devam et</Button> }
              : demo.operationalStatus === "Teslime hazır"
                ? { title: "Araç teslime hazır.", detail: "Fatura ve ödeme durumunu ayrıca takip edin.", action: <div className="button-row"><Button compact tone="secondary" onClick={() => setTab("fatura")}><ReceiptText size={16} aria-hidden="true" />Faturaya git</Button><Button compact onClick={demo.completeWorkOrder}>Teslimi tamamla</Button></div> }
                : { title: "İş emri tamamlandı.", detail: "Araç teslim edildi ve kayıt kapatıldı.", action: null };
  const handleTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const currentIndex = detailTabs.findIndex((item) => item.id === tab);
    let nextIndex = currentIndex;
    if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % detailTabs.length;
    if (event.key === "ArrowLeft") nextIndex = (currentIndex - 1 + detailTabs.length) % detailTabs.length;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = detailTabs.length - 1;
    if (nextIndex === currentIndex) return;
    event.preventDefault();
    const nextTab = detailTabs[nextIndex].id;
    setTab(nextTab);
    window.requestAnimationFrame(() => document.getElementById(`work-order-tab-${nextTab}`)?.focus());
  };

  return (
    <div className="page-stack work-order-detail">
      <BackLink href="/work-orders">İş emirlerine dön</BackLink>
      <section className="work-order-summary surface-card"><div className="work-order-summary__main"><div><p className="eyebrow">İş emri</p><h1>#1048</h1></div><StatusBadge status={demo.operationalStatus} /></div><div className="work-order-summary__facts"><div><span className="avatar avatar--large">AD</span><p><strong>{customer.name}</strong><span>{vehicle.year} {vehicle.make} {vehicle.model} · {vehicle.plate}</span></p></div><dl><div><dt>Teknisyen</dt><dd>{technician.name}</dd></div><div><dt>Teslim hedefi</dt><dd>Bugün, 17:30</dd></div><div><dt>Tutar</dt><dd className="money">{formatMoney(demo.totals.totalMinor)}</dd></div></dl></div></section>
      <section className="next-step"><div><span className="feature-icon"><CircleAlert size={18} aria-hidden="true" /></span><div><strong>{nextStep.title}</strong><p>{nextStep.detail}</p></div></div>{nextStep.action}</section>
      <div className="tabs" role="tablist" aria-label="İş emri detayları" onKeyDown={handleTabKeyDown}>{detailTabs.map((item) => <button type="button" key={item.id} id={`work-order-tab-${item.id}`} className={tab === item.id ? "is-active" : ""} onClick={() => setTab(item.id)} role="tab" aria-selected={tab === item.id} aria-controls={`work-order-panel-${item.id}`} tabIndex={tab === item.id ? 0 : -1}>{item.label}</button>)}</div>
      <div id="work-order-panel-genel" role="tabpanel" aria-labelledby="work-order-tab-genel" hidden={tab !== "genel"}>
        <GeneralTab customerName={customer.name} vehicle={`${vehicle.year} ${vehicle.make} ${vehicle.model}`} plate={vehicle.plate} mileage={vehicle.mileageKm} />
      </div>
      <div id="work-order-panel-kontrol" role="tabpanel" aria-labelledby="work-order-tab-kontrol" hidden={tab !== "kontrol"}>
        <InspectionTab />
      </div>
      <div id="work-order-panel-teklif" role="tabpanel" aria-labelledby="work-order-tab-teklif" hidden={tab !== "teklif"}>
        <ProposalTab />
      </div>
      <div id="work-order-panel-fatura" role="tabpanel" aria-labelledby="work-order-tab-fatura" hidden={tab !== "fatura"}>
        <InvoiceTab />
      </div>
      <div id="work-order-panel-gecmis" role="tabpanel" aria-labelledby="work-order-tab-gecmis" hidden={tab !== "gecmis"}>
        <HistoryTab />
      </div>
    </div>
  );
}

function GeneralTab({ customerName, vehicle, plate, mileage }: { customerName: string; vehicle: string; plate: string; mileage: number }) {
  const { approvalSubmitted, approvalOutcome, totals } = useDemo();
  return <div className="detail-grid"><section className="surface-card detail-card"><h2>Müşteri ve araç</h2><Link href="/customers/ahmet-demir" className="customer-mini"><span className="avatar">AD</span><span><strong>{customerName}</strong><small>0532 415 27 90</small></span><ChevronRight size={17} aria-hidden="true" /></Link><dl className="key-value-list"><div><dt>Araç</dt><dd>{vehicle}</dd></div><div><dt>Plaka</dt><dd>{plate}</dd></div><div><dt>Kilometre</dt><dd>{formatNumber(mileage)} km</dd></div></dl></section><section className="surface-card detail-card"><h2>Müşteri şikayeti</h2><p className="quote-text">“Fren yaparken ses geliyor, direksiyonda titreme var.”</p><div className="note-box"><MessageSquareText size={17} aria-hidden="true" /><span>İç not: Teslimden önce müşteri aranacak.</span></div></section><section className="surface-card detail-card detail-card--wide"><h2>Müşteri onayı</h2>{!approvalSubmitted ? <p>Teklif henüz müşteri tarafından sonuçlandırılmadı.</p> : approvalOutcome === "approved" ? <div className="approval-summary approval-summary--approved"><CheckCircle2 size={20} aria-hidden="true" /><span><strong>Teklif onaylandı.</strong><small>Onaylı tutar {formatMoney(totals.totalMinor)}.</small></span></div> : <div className="approval-summary approval-summary--revision"><CircleAlert size={20} aria-hidden="true" /><span><strong>Teklif revizyon bekliyor.</strong><small>Müşteri bazı kalemleri reddetti.</small></span></div>}</section></div>;
}

function InspectionTab() {
  const { inspectionItems, notify } = useDemo();
  return <section className="surface-card inspection-overview"><div className="surface-card__header"><div><h2>Kontrol özeti</h2><p>Teknisyen tarafından kaydedilen son bulgular.</p></div><Link href="/technician/work-orders/1048" className="button button--secondary button--compact"><ClipboardCheck size={16} aria-hidden="true" />Kontrole git</Link></div><div className="inspection-summary-list">{inspectionItems.map((item) => <article key={item.id}><span className={`inspection-dot inspection-dot--${item.result}`} /><div><strong>{item.title}</strong><p>{item.detail}</p>{item.note && <small>{item.note}</small>}</div><span className={`inspection-label inspection-label--${item.result}`}>{item.result === "normal" ? "Normal" : item.result === "attention" ? "Dikkat gerekiyor" : "Acil"}</span></article>)}</div><button type="button" className="photo-placeholder" onClick={() => notify("Kontrol fotoğrafı ekleme bu MVP'de kullanılabilir değil.", "info")}><span>Kontrol fotoğrafı</span><small>Fotoğraf ekle</small></button></section>;
}

function ProposalTab() {
  const demo = useDemo();
  const groups: ProposalGroup[] = ["Gerekli", "Önerilen", "İsteğe bağlı"];
  const action = demo.approvalOutcome === "approved" && !demo.proposalRevisionOpen
    ? <Button tone="secondary" onClick={demo.beginProposalRevision}>Teklif revizyonu oluştur</Button>
    : !demo.estimateSent
      ? <Button onClick={demo.sendEstimate}><Send size={16} aria-hidden="true" />Teklifi gönder</Button>
      : demo.approvalOutcome === "revision"
        ? <Button onClick={demo.resendEstimate}><Send size={16} aria-hidden="true" />Revize teklifi gönder</Button>
        : <Button disabled><CheckCircle2 size={16} aria-hidden="true" />Teklif gönderildi</Button>;
  return <section className="surface-card proposal-panel"><div className="surface-card__header"><div><h2>Servis teklifi</h2><p>Teklife dahil edilecek kalemleri seçin.</p></div>{action}</div>{!demo.canEditProposal && <p className="proposal-lock-note">Teklif onaylandı. Kapsamı değiştirmek için revizyon oluşturun; işlem veya ödeme sonrası teklif kilitlenir.</p>}<div className="proposal-groups">{groups.map((group) => { const items = demo.proposalItems.filter((item) => item.group === group); return items.length ? <div key={group} className="proposal-group"><h3>{group}</h3>{items.map((item) => <label key={item.id} className="proposal-line"><input type="checkbox" checked={item.proposalIncluded} disabled={!demo.canEditProposal} onChange={(event) => demo.setProposalIncluded(item.id, event.target.checked)} /><span><strong>{item.title}</strong><small>{item.description}</small></span><b>{formatMoney(item.laborMinor + item.partsMinor)}</b></label>)}</div> : null; })}</div><dl className="quote-totals"><div><dt>İşçilik</dt><dd>{formatMoney(demo.totals.laborMinor)}</dd></div><div><dt>Parça</dt><dd>{formatMoney(demo.totals.partsMinor)}</dd></div><div><dt>KDV (%20)</dt><dd>{formatMoney(demo.totals.vatMinor)}</dd></div><div className="quote-totals__total"><dt>Toplam</dt><dd>{formatMoney(demo.totals.totalMinor)}</dd></div></dl></section>;
}

function InvoiceTab() {
  const demo = useDemo();
  const remaining = Math.max(demo.totals.totalMinor - demo.paidMinor, 0);
  return <section className="surface-card invoice-panel"><div className="surface-card__header"><div><p className="eyebrow">Fatura</p><h2>F-2026-0182</h2><p>14 Temmuz 2026</p></div><StatusBadge status={demo.paymentStatus} type="payment" /></div><dl className="invoice-lines"><div><dt>İşçilik</dt><dd>{formatMoney(demo.totals.laborMinor)}</dd></div><div><dt>Parça</dt><dd>{formatMoney(demo.totals.partsMinor)}</dd></div><div><dt>İndirim</dt><dd>{formatMoney(0)}</dd></div><div><dt>KDV (%20)</dt><dd>{formatMoney(demo.totals.vatMinor)}</dd></div><div className="invoice-lines__total"><dt>Toplam</dt><dd>{formatMoney(demo.totals.totalMinor)}</dd></div><div><dt>Ödenen</dt><dd>{formatMoney(demo.paidMinor)}</dd></div><div><dt>Kalan</dt><dd>{formatMoney(remaining)}</dd></div></dl><p className="invoice-note">Ödeme kaydı, aracın mekanik olarak teslime hazır olma durumunu değiştirmez.</p><div className="button-row"><Button tone="secondary" onClick={() => demo.notify("Fatura PDF oluşturma bu MVP kapsamı dışında.", "info")}><FileDown size={16} aria-hidden="true" />PDF indir</Button><Button tone="secondary" onClick={() => demo.notify("Fatura müşteriye gönderildi olarak işaretlendi.")}><Send size={16} aria-hidden="true" />Gönder</Button>{demo.paymentStatus !== "Ödendi" && <Button onClick={demo.recordPayment}>Ödemeyi kaydet</Button>}</div></section>;
}

function HistoryTab() {
  const { estimateSent, approvalSubmitted, approvalOutcome } = useDemo();
  const lastApproval = !estimateSent ? "Teklif hazırlanıyor" : !approvalSubmitted ? "Müşteri onayı bekleniyor" : approvalOutcome === "approved" ? "Müşteri teklifi onayladı" : "Müşteri revizyon talep etti";
  const entries = [{ time: "Bugün 09:10", text: "İş emri oluşturuldu" }, { time: "Bugün 09:40", text: "Araç kabul edildi, teknisyen atandı: Mehmet Arslan" }, { time: "Bugün 10:05", text: "Kontrol tamamlandı" }, { time: "Bugün 10:20", text: estimateSent ? "Teklif oluşturuldu ve müşteriye gönderildi" : "Teklif oluşturuldu" }, { time: "Bugün 10:35", text: lastApproval }];
  return <section className="surface-card history-panel"><h2>Geçmiş</h2><ol>{entries.map((entry) => <li key={`${entry.time}-${entry.text}`}><span /><div><time>{entry.time}</time><p>{entry.text}</p></div></li>)}</ol></section>;
}
