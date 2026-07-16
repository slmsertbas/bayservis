"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { CheckCircle2, Phone, ShieldCheck } from "lucide-react";
import { BayServisLogo } from "@/components/brand";
import { Button } from "@/components/ui";
import { calculateQuoteTotals } from "@/lib/domain";
import { formatMoney } from "@/lib/formatters";
import { useDemo } from "@/state/demo-provider";

type PublicDecision = "undecided" | "approved" | "declined";

export interface PublicApproval {
  service: { name: string; phone: string | null; address: string | null };
  workOrder: {
    number: number;
    complaint: string;
    customerName: string;
    vehicle: { make: string; model: string; modelYear: number | null; plate: string };
  };
  quote: {
    versionNumber: number;
    status: string;
    currency: string;
    taxRateBps: number;
    totals: { laborMinor: number; partsMinor: number; subtotalMinor: number; taxMinor: number; totalMinor: number };
    items: Array<{
      id: string;
      group: string;
      title: string;
      description: string | null;
      laborMinor: number;
      partsMinor: number;
      decision: PublicDecision;
    }>;
  };
  approval: {
    expiresAt: string;
    viewedAt: string | null;
    submittedAt: string | null;
    outcome: "undecided" | "approved" | "revision_requested";
  };
}

function publicGroupLabel(group: string) {
  return group === "required" ? "Gerekli" : group === "recommended" ? "Önerilen" : "İsteğe bağlı";
}

function responseError(payload: unknown, fallback: string) {
  if (typeof payload === "object" && payload && "error" in payload) {
    const error = payload.error;
    if (typeof error === "object" && error && "message" in error && typeof error.message === "string") return error.message;
  }
  return fallback;
}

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

export function RemoteCustomerApprovalPage({ initialApproval, token, apiBaseUrl }: { initialApproval: PublicApproval; token: string; apiBaseUrl: string }) {
  const [approval, setApproval] = useState(initialApproval);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const submitted = Boolean(approval.approval.submittedAt);
  const undecided = approval.quote.items.some((item) => item.decision === "undecided");
  const phoneHref = approval.service.phone ? `tel:${approval.service.phone.replace(/[^+\d]/g, "")}` : null;
  const taxPercent = approval.quote.taxRateBps / 100;
  const requestUrl = `${apiBaseUrl.replace(/\/$/, "")}/v1/public/approvals/${encodeURIComponent(token)}`;

  const updateDecision = (lineItemId: string, decision: Exclude<PublicDecision, "undecided">) => {
    startTransition(async () => {
      setError(null);
      try {
        const response = await fetch(`${requestUrl}/decisions`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ decisions: [{ lineItemId, decision }] }),
          credentials: "omit",
        });
        const payload = await response.json().catch(() => null) as { data?: PublicApproval } | null;
        if (!response.ok || !payload?.data) throw new Error(responseError(payload, "Karar kaydedilemedi."));
        setApproval(payload.data);
      } catch (requestError) {
        setError(requestError instanceof Error ? requestError.message : "Karar kaydedilemedi.");
      }
    });
  };

  const submit = () => {
    if (undecided) {
      setError("Onayı göndermeden önce her teklif kalemi için karar verin.");
      return;
    }
    startTransition(async () => {
      setError(null);
      try {
        const response = await fetch(`${requestUrl}/submit`, { method: "POST", credentials: "omit" });
        const payload = await response.json().catch(() => null) as { data?: { outcome: "approved" | "revision_requested"; submittedAt: string } } | null;
        if (!response.ok || !payload?.data) throw new Error(responseError(payload, "Onay servise iletilemedi."));
        setApproval((current) => ({
          ...current,
          approval: { ...current.approval, submittedAt: payload.data!.submittedAt, outcome: payload.data!.outcome },
        }));
      } catch (requestError) {
        setError(requestError instanceof Error ? requestError.message : "Onay servise iletilemedi.");
      }
    });
  };

  const approved = approval.approval.outcome === "approved";
  return (
    <main className="approval-page">
      <header className="approval-header"><div className="approval-powered"><BayServisLogo compact /><span>BayServis ile desteklenmektedir</span></div><h1>{approval.service.name}</h1><p>Teklifinizi inceleyip kararınızı iletin.</p></header>
      <section className="approval-vehicle"><div><span>{approval.workOrder.customerName}</span><strong>{[approval.workOrder.vehicle.modelYear, approval.workOrder.vehicle.make, approval.workOrder.vehicle.model].filter(Boolean).join(" ")}</strong><small>{approval.workOrder.vehicle.plate}</small></div><p>{approval.workOrder.complaint}</p></section>
      <section className="approval-offer-summary" aria-label="Teklif özeti"><div><span>Teklif toplamı</span><strong>{formatMoney(approval.quote.totals.totalMinor, approval.quote.currency)}</strong></div><dl><div><dt>İşçilik</dt><dd>{formatMoney(approval.quote.totals.laborMinor, approval.quote.currency)}</dd></div><div><dt>Parça</dt><dd>{formatMoney(approval.quote.totals.partsMinor, approval.quote.currency)}</dd></div><div><dt>KDV (%{taxPercent})</dt><dd>{formatMoney(approval.quote.totals.taxMinor, approval.quote.currency)}</dd></div></dl></section>
      {error && <p className="approval-error" role="alert">{error}</p>}
      <section className="approval-items"><h2>Önerilen işler</h2>{approval.quote.items.map((item) => <article key={item.id} className={`approval-item approval-item--${item.decision}`}><div className="approval-item__top"><div><span>{publicGroupLabel(item.group)}</span><h3>{item.title}</h3></div><strong>{formatMoney(item.laborMinor + item.partsMinor, approval.quote.currency)}</strong></div>{item.description && <p>{item.description}</p>}<dl><div><dt>İşçilik</dt><dd>{formatMoney(item.laborMinor, approval.quote.currency)}</dd></div><div><dt>Parça</dt><dd>{formatMoney(item.partsMinor, approval.quote.currency)}</dd></div></dl>{!submitted && <div className="approval-decision"><Button disabled={isPending} tone={item.decision === "approved" ? "primary" : "secondary"} aria-pressed={item.decision === "approved"} onClick={() => updateDecision(item.id, "approved")}>{item.decision === "approved" ? "Onaylandı" : "Onayla"}</Button><Button disabled={isPending} tone={item.decision === "declined" ? "danger" : "secondary"} aria-pressed={item.decision === "declined"} onClick={() => updateDecision(item.id, "declined")}>{item.decision === "declined" ? "Reddedildi" : "Reddet"}</Button></div>}{submitted && <span className={`approval-result approval-result--${item.decision}`}>{item.decision === "approved" ? "Onaylandı" : "Reddedildi"}</span>}</article>)}</section>
      {phoneHref && <a className="approval-call" href={phoneHref}><Phone size={17} aria-hidden="true" />Servisi ara</a>}
      <footer className="approval-footer">{submitted ? <div className={`approval-complete approval-complete--${approved ? "approved" : "revision"}`}><CheckCircle2 size={20} aria-hidden="true" /><span><strong>{approved ? "Onaylandı" : "Revizyon istendi"}</strong><small>{approved ? "Onayınız servise iletildi. Onarım işlemi için sizinle iletişime geçeceğiz." : "Kararınız servise iletildi. Teklifiniz revize edilip yeniden paylaşılacak."}</small></span><Link href="/" className="text-link">BayServis</Link></div> : <><dl className="approval-totals"><div><dt>Toplam</dt><dd>{formatMoney(approval.quote.totals.totalMinor, approval.quote.currency)}</dd></div></dl><Button disabled={isPending || undecided} onClick={submit}>{isPending ? "Gönderiliyor" : "Onayı gönder"}</Button></>}</footer>
    </main>
  );
}
