"use client";

import Link from "next/link";
import { CheckCircle2, Phone, ShieldCheck } from "lucide-react";
import { BayServisLogo } from "@/components/brand";
import { Button } from "@/components/ui";
import { calculateQuoteTotals } from "@/lib/domain";
import { formatMoney } from "@/lib/formatters";
import { useDemo } from "@/state/demo-provider";

export function CustomerApprovalPage() {
  const demo = useDemo();
  const items = demo.proposalItems.filter((item) => item.proposalIncluded);
  const offeredTotals = calculateQuoteTotals(items);
  const approvedTotals = calculateQuoteTotals(items.map((item) => ({ ...item, proposalIncluded: item.customerDecision === "approved" })));
  const submittedMessage = demo.approvalOutcome === "approved"
    ? "Onayınız servise iletildi. Onarım işlemi için sizinle iletişime geçeceğiz."
    : "Kararınız servise iletildi. Teklifiniz revize edilip yeniden paylaşılacak.";

  return (
    <main className="approval-page">
      <header className="approval-header"><div className="approval-powered"><BayServisLogo compact /><span>BayServis ile desteklenmektedir</span></div><h1>Bayrak Oto Servis</h1><p>Teklifinizi inceleyip kararınızı iletin.</p></header>
      <section className="approval-vehicle"><div><span>Ahmet Demir</span><strong>2018 Renault Megane</strong><small>34 BSV 248</small></div><p>Fren yaparken ses geliyor, direksiyonda titreme var.</p></section>
      <section className="approval-offer-summary" aria-label="Teklif özeti"><div><span>Teklif toplamı</span><strong>{formatMoney(offeredTotals.totalMinor)}</strong></div><dl><div><dt>İşçilik</dt><dd>{formatMoney(offeredTotals.laborMinor)}</dd></div><div><dt>Parça</dt><dd>{formatMoney(offeredTotals.partsMinor)}</dd></div><div><dt>KDV (%20)</dt><dd>{formatMoney(offeredTotals.vatMinor)}</dd></div></dl></section>
      {!demo.estimateSent && <p className="approval-info">Teklif servis tarafından güncelleniyor. Yeni teklif gönderildiğinde karar verebilirsiniz.</p>}
      <section className="approval-items"><h2>Önerilen işler</h2>{items.map((item) => { const decision = item.customerDecision; return <article key={item.id} className={`approval-item approval-item--${decision}`}><div className="approval-item__top"><div><span>{item.group}</span><h3>{item.title}</h3></div><strong>{formatMoney(item.laborMinor + item.partsMinor)}</strong></div><p>{item.description}</p><dl><div><dt>İşçilik</dt><dd>{formatMoney(item.laborMinor)}</dd></div><div><dt>Parça</dt><dd>{formatMoney(item.partsMinor)}</dd></div></dl><button type="button" className="approval-photo" onClick={() => demo.notify("Kontrol fotoğrafı bu MVP'de paylaşılmıyor.", "info")}><ShieldCheck size={17} aria-hidden="true" /><span>Kontrol fotoğrafı</span></button>{demo.estimateSent && !demo.approvalSubmitted && <div className="approval-decision"><Button tone={decision === "approved" ? "primary" : "secondary"} aria-pressed={decision === "approved"} onClick={() => demo.setCustomerDecision(item.id, "approved")}>{decision === "approved" ? "Onaylandı" : "Onayla"}</Button><Button tone={decision === "declined" ? "danger" : "secondary"} aria-pressed={decision === "declined"} onClick={() => demo.setCustomerDecision(item.id, "declined")}>{decision === "declined" ? "Reddedildi" : "Reddet"}</Button></div>}{demo.approvalSubmitted && <span className={`approval-result approval-result--${decision}`}>{decision === "approved" ? "Onaylandı" : decision === "declined" ? "Reddedildi" : "Karar verilmedi"}</span>}</article>; })}</section>
      <a className="approval-call" href="tel:+902125552480"><Phone size={17} aria-hidden="true" />Servisi ara</a>
      <footer className="approval-footer">{!demo.approvalSubmitted ? <>{demo.estimateSent ? <><dl className="approval-totals"><div><dt>İşçilik</dt><dd>{formatMoney(approvedTotals.laborMinor)}</dd></div><div><dt>Parça</dt><dd>{formatMoney(approvedTotals.partsMinor)}</dd></div><div><dt>KDV (%20)</dt><dd>{formatMoney(approvedTotals.vatMinor)}</dd></div><div className="approval-totals__total"><dt>Onaylanan toplam</dt><dd>{formatMoney(approvedTotals.totalMinor)}</dd></div></dl><Button onClick={demo.submitApproval}>Onayı gönder</Button></> : <p className="approval-footer__notice">Revize teklif gönderilene kadar müşteri onayı alınamaz.</p>}</> : <div className={`approval-complete approval-complete--${demo.approvalOutcome}`}><CheckCircle2 size={20} aria-hidden="true" /><span><strong>{demo.approvalOutcome === "approved" ? "Onaylandı" : "Revizyon istendi"}</strong><small>{submittedMessage}</small></span><Link href="/" className="text-link">BayServis</Link></div>}</footer>
    </main>
  );
}
