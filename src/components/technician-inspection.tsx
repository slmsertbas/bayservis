"use client";

import { Camera, Check, ChevronLeft, ClipboardCheck, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { BayServisLogo } from "@/components/brand";
import { Button } from "@/components/ui";
import type { InspectionResult } from "@/lib/domain";
import { useDemo } from "@/state/demo-provider";

const inspectionOptions: Array<{ value: InspectionResult; label: string }> = [
  { value: "normal", label: "Normal" },
  { value: "attention", label: "Dikkat gerekiyor" },
  { value: "urgent", label: "Acil" },
];

export function TechnicianInspectionPage() {
  const router = useRouter();
  const demo = useDemo();
  return (
    <main className="technician-page">
      <header className="technician-header"><BayServisLogo href="/" /><div><span className="avatar">MA</span><p><strong>Mehmet Arslan</strong><small>Teknisyen</small></p></div></header>
      <div className="technician-content">
        <Link href="/work-orders/1048?tab=kontrol" className="back-link"><ChevronLeft size={16} aria-hidden="true" />İş emrine dön</Link>
        <section className="technician-job"><p className="eyebrow">İş emri #1048</p><h1>2018 Renault Megane</h1><p>Ahmet Demir · 34 BSV 248 · 92.450 km</p><div><ClipboardCheck size={17} aria-hidden="true" /><span>Fren yaparken ses geliyor, direksiyonda titreme var.</span></div></section>
        <section className="technician-section"><div className="section-heading section-heading--compact"><p className="eyebrow">Kontrol listesi</p><h2>Araç bulguları</h2></div>{demo.inspectionItems.map((item) => <article key={item.id} className="inspection-editor"><div><strong>{item.title}</strong><p>{item.detail}</p></div><fieldset className="inspection-choice"><legend className="sr-only">{item.title} sonucu</legend>{inspectionOptions.map((option) => <label key={option.value} className={item.result === option.value ? `is-selected is-${option.value}` : ""}><input type="radio" name={`inspection-${item.id}`} value={option.value} checked={item.result === option.value} onChange={() => demo.setInspectionResult(item.id, option.value)} /><span>{option.label}</span></label>)}</fieldset><label className="inspection-note"><span>Not</span><input value={item.note ?? ""} onChange={(event) => demo.setInspectionNote(item.id, event.target.value)} placeholder="Bulguyu not edin" /></label></article>)}</section>
        <section className="technician-section technician-note-card"><label><span className="eyebrow">Teknisyen notu</span><textarea rows={4} value={demo.technicianNote} onChange={(event) => demo.setTechnicianNote(event.target.value)} /></label><Button tone="secondary" onClick={() => demo.notify("Fotoğraf ekleme bu MVP'de kullanılabilir değil.", "info")}><Camera size={16} aria-hidden="true" />Fotoğraf ekle</Button></section>
        <section className="technician-section suggested-work"><p className="eyebrow">Önerilen işler</p>{demo.proposalItems.map((item) => <div key={item.id}><Check size={16} aria-hidden="true" /><span><strong>{item.title}</strong><small>{item.description}</small></span></div>)}</section>
      </div>
      <footer className="technician-actions"><Button tone="secondary" onClick={() => demo.notify("İlerleme kaydedildi.")}><Save size={16} aria-hidden="true" />İlerlemeyi kaydet</Button><Button onClick={() => { demo.completeInspection(); router.push("/work-orders/1048?tab=kontrol"); }}><Check size={16} aria-hidden="true" />Kontrolü tamamla</Button></footer>
    </main>
  );
}
