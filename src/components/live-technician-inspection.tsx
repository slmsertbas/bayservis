"use client";

import Link from "next/link";
import { Check, ChevronLeft, ClipboardCheck, Save } from "lucide-react";
import { useEffect, useState } from "react";
import { BayServisLogo } from "@/components/brand";
import { Button, EmptyState } from "@/components/ui";
import { apiRequest, shopPath, useRuntimeConfig, type InspectionResult, type LiveInspectionSession, type LiveWorkOrder } from "@/lib/live-api";

const inspectionOptions: Array<{ value: InspectionResult; label: string }> = [{ value: "normal", label: "Normal" }, { value: "attention", label: "Dikkat gerekiyor" }, { value: "urgent", label: "Acil" }];
const defaultItems = ["Motor yağı ve kaçaklar", "Fren sistemi", "Lastikler ve süspansiyon", "Aydınlatma ve elektrik", "Müşteri şikayeti doğrulaması"];

export function LiveTechnicianInspectionPage({ workOrderId }: { workOrderId: string }) {
  const { loading: configLoading, config, error: configError } = useRuntimeConfig();
  const [workOrder, setWorkOrder] = useState<LiveWorkOrder | null>(null);
  const [session, setSession] = useState<LiveInspectionSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summaryNote, setSummaryNote] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const shopId = config?.shopId;
    if (typeof shopId !== "string") return;
    const liveShopId: string = shopId;
    let active = true;
    async function loadInspection() {
      setLoading(true); setError(null);
      try {
        const [loadedWorkOrder, loadedSession] = await Promise.all([
          apiRequest<LiveWorkOrder>(shopPath(liveShopId, `/work-orders/${workOrderId}`)),
          apiRequest<LiveInspectionSession | null>(shopPath(liveShopId, `/work-orders/${workOrderId}/inspection-sessions`)),
        ]);
        if (!active) return;
        setWorkOrder(loadedWorkOrder); setSession(loadedSession); setSummaryNote(loadedSession?.summaryNote ?? "");
      } catch (caught) { if (active) setError(caught instanceof Error ? caught.message : "Kontrol verisi yüklenemedi."); } finally { if (active) setLoading(false); }
    }
    void loadInspection();
    return () => { active = false; };
  }, [config, refreshKey, workOrderId]);

  async function startSession() {
    if (!config?.shopId) return;
    setBusy(true); setError(null);
    try {
      const created = await apiRequest<{ id: string }>(shopPath(config.shopId, `/work-orders/${workOrderId}/inspection-sessions`), { method: "POST", body: JSON.stringify({ summaryNote: null, items: defaultItems.map((title, index) => ({ title, result: "normal", note: null, sortOrder: index })) }) });
      setRefreshKey((value) => value + 1);
      if (!created.id) throw new Error("Kontrol oturumu oluşturulamadı.");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Kontrol başlatılamadı."); } finally { setBusy(false); }
  }

  async function updateItem(itemId: string, patch: { result?: InspectionResult; note?: string | null }) {
    if (!config?.shopId || !session) return;
    setBusy(true); setError(null);
    try {
      await apiRequest(shopPath(config.shopId, `/inspection-sessions/${session.id}/items/${itemId}`), { method: "PATCH", body: JSON.stringify(patch) });
      setSession((current) => current ? { ...current, items: current.items.map((item) => item.id === itemId ? { ...item, ...patch } : item) } : current);
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Kontrol kalemi kaydedilemedi."); } finally { setBusy(false); }
  }

  async function complete() {
    if (!config?.shopId || !session) return;
    setBusy(true); setError(null);
    try {
      await apiRequest(shopPath(config.shopId, `/inspection-sessions/${session.id}/complete`), { method: "POST", body: JSON.stringify({ summaryNote: summaryNote || null }) });
      setRefreshKey((value) => value + 1);
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Kontrol tamamlanamadı."); } finally { setBusy(false); }
  }

  if (configLoading || (loading && !workOrder)) return <main className="technician-page"><header className="technician-header"><BayServisLogo href="/" /></header><div className="technician-content"><p className="loading-state">Kontrol verisi yükleniyor…</p></div></main>;
  if (configError || !config?.configured) return <main className="technician-page"><header className="technician-header"><BayServisLogo href="/" /></header><div className="technician-content"><EmptyState title="Canlı API bağlantısı yapılandırılmamış." detail="Teknisyen kontrolü gerçek iş emri verisiyle çalışır." /></div></main>;
  if (!workOrder) return <main className="technician-page"><header className="technician-header"><BayServisLogo href="/" /></header><div className="technician-content"><EmptyState title="İş emri bulunamadı." detail={error ?? undefined} /></div></main>;

  return <main className="technician-page"><header className="technician-header"><BayServisLogo href="/" /><div><span className="avatar">TK</span><p><strong>Teknisyen görünümü</strong><small>BayServis</small></p></div></header><div className="technician-content"><Link href={`/work-orders/${workOrder.id}?tab=kontrol`} className="back-link"><ChevronLeft size={16} aria-hidden="true" />İş emrine dön</Link><section className="technician-job"><p className="eyebrow">İş emri #{workOrder.number}</p><h1>{workOrder.vehicle.modelYear ?? "—"} {workOrder.vehicle.make} {workOrder.vehicle.model}</h1><p>{workOrder.customer.name} · {workOrder.vehicle.plate}</p><div><ClipboardCheck size={17} aria-hidden="true" /><span>{workOrder.complaint}</span></div></section>{error && <p className="form-error" role="alert">{error}</p>}{!session ? <section className="technician-section"><EmptyState title="Kontrol listesi hazır değil." detail="Bu işlem yeni bir kontrol oturumu başlatır ve iş emrini kontrol ediliyor durumuna alır." /><Button onClick={() => void startSession()} disabled={busy}><ClipboardCheck size={16} aria-hidden="true" />Kontrolü başlat</Button></section> : <><section className="technician-section"><div className="section-heading section-heading--compact"><p className="eyebrow">Kontrol listesi</p><h2>{session.completedAt ? "Tamamlanmış bulgular" : "Araç bulguları"}</h2></div>{session.items.map((item) => <article key={item.id} className="inspection-editor"><div><strong>{item.title}</strong><p>{item.detail ?? ""}</p></div><fieldset className="inspection-choice"><legend className="sr-only">{item.title} sonucu</legend>{inspectionOptions.map((option) => <label key={option.value} className={item.result === option.value ? `is-selected is-${option.value}` : ""}><input type="radio" name={`inspection-${item.id}`} value={option.value} checked={item.result === option.value} disabled={Boolean(session.completedAt) || busy} onChange={() => void updateItem(item.id, { result: option.value })} /><span>{option.label}</span></label>)}</fieldset><label className="inspection-note"><span>Not</span><input value={item.note ?? ""} disabled={Boolean(session.completedAt) || busy} onChange={(event) => setSession((current) => current ? { ...current, items: current.items.map((candidate) => candidate.id === item.id ? { ...candidate, note: event.target.value } : candidate) } : current)} onBlur={(event) => void updateItem(item.id, { note: event.target.value || null })} placeholder="Bulguyu not edin" /></label></article>)}</section><section className="technician-section technician-note-card"><label><span className="eyebrow">Teknisyen notu</span><textarea rows={4} value={summaryNote} disabled={Boolean(session.completedAt) || busy} onChange={(event) => setSummaryNote(event.target.value)} /></label><Button tone="secondary" disabled={Boolean(session.completedAt) || busy} onClick={() => void complete()}><Save size={16} aria-hidden="true" />Notu kaydet</Button></section></>}</div>{session && !session.completedAt && <footer className="technician-actions"><Button onClick={() => void complete()} disabled={busy}><Check size={16} aria-hidden="true" />Kontrolü tamamla</Button></footer>}</main>;
}
