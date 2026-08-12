"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";
import { useEffect, useState } from "react";
import { BayServisLogo } from "@/components/brand";
import { Button, EmptyState, Field } from "@/components/ui";
import { apiRequest, shopPath, useRuntimeConfig, type LiveMember } from "@/lib/live-api";

const steps = ["Servis bilgileri", "Finansal ayarlar", "Ekip", "İlk İş Emri"];
type OnboardingField = "businessName" | "address" | "phone" | "labor" | "vat" | "currency" | "customer" | "customerPhone" | "make" | "model" | "modelYear" | "plate" | "complaint";
type Values = Record<OnboardingField, string>;

const requiredFields: Record<number, OnboardingField[]> = { 0: ["businessName", "address", "phone"], 1: ["labor", "vat", "currency"], 2: [], 3: ["customer", "customerPhone", "make", "model", "plate", "complaint"] };

function parseMajor(value: string) {
  const amount = Number(value.replace(",", "."));
  return Number.isFinite(amount) && amount >= 0 ? Math.round(amount * 100) : 0;
}

export function OnboardingFlow() {
  const runtime = useRuntimeConfig();
  const [session, setSession] = useState<{ authenticated: boolean } | null>(null);
  const [members, setMembers] = useState<LiveMember[]>([]);
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [values, setValues] = useState<Values>({ businessName: "", address: "", phone: "", labor: "", vat: "20", currency: "TRY", customer: "", customerPhone: "", make: "", model: "", modelYear: "", plate: "", complaint: "" });
  const [errors, setErrors] = useState<Partial<Record<OnboardingField, string>>>({});

  useEffect(() => {
    let active = true;
    fetch("/api/auth/session", { cache: "no-store" }).then((response) => response.json()).then((value: { authenticated: boolean }) => { if (active) setSession(value); }).catch(() => { if (active) setSession({ authenticated: false }); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const shopId = runtime.config?.shopId;
    if (typeof shopId !== "string" || !session?.authenticated) return;
    const liveShopId: string = shopId;
    let active = true;
    apiRequest<LiveMember[]>(shopPath(liveShopId, "/members")).then((value) => { if (active) setMembers(value); }).catch(() => undefined);
    return () => { active = false; };
  }, [runtime.config, session?.authenticated]);

  function setValue(key: OnboardingField, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => { if (!current[key]) return current; const next = { ...current }; delete next[key]; return next; });
  }

  function validateStep() {
    const nextErrors: Partial<Record<OnboardingField, string>> = {};
    for (const key of requiredFields[step]) if (!values[key].trim()) nextErrors[key] = "Bu alan zorunludur.";
    if (step === 1 && values.labor.trim() && parseMajor(values.labor) <= 0) nextErrors.labor = "Sıfırdan büyük bir tutar girin.";
    setErrors(nextErrors);
    const firstInvalid = requiredFields[step].find((key) => nextErrors[key]);
    if (firstInvalid) window.requestAnimationFrame(() => document.getElementById(`onboarding-${firstInvalid}`)?.focus());
    return !firstInvalid;
  }

  async function complete() {
    if (!runtime.config?.shopId || !session?.authenticated) { setError("Kurulumu kaydetmek için önce servis API’sini ve personel oturumunu yapılandırın."); return; }
    setSaving(true); setError(null);
    try {
      const shopId = runtime.config.shopId;
      await apiRequest(shopPath(shopId, "/settings"), { method: "PATCH", body: JSON.stringify({ name: values.businessName.trim(), phone: values.phone.trim(), address: values.address.trim(), currency: values.currency, defaultTaxRateBps: Math.round(Number(values.vat.replace(",", ".")) * 100), defaultLaborRateMinor: parseMajor(values.labor) }) });
      const customer = await apiRequest<{ id: string }>(shopPath(shopId, "/customers"), { method: "POST", body: JSON.stringify({ name: values.customer.trim(), phone: values.customerPhone.trim() }) });
      const vehicle = await apiRequest<{ id: string }>(shopPath(shopId, `/customers/${customer.id}/vehicles`), { method: "POST", body: JSON.stringify({ plate: values.plate.trim().toLocaleUpperCase("tr-TR"), make: values.make.trim(), model: values.model.trim(), modelYear: values.modelYear.trim() ? Number(values.modelYear) : null }) });
      const workOrder = await apiRequest<{ id: string }>(shopPath(shopId, "/work-orders"), { method: "POST", body: JSON.stringify({ customerId: customer.id, vehicleId: vehicle.id, complaint: values.complaint.trim() }) });
      window.location.assign(`/work-orders/${workOrder.id}`);
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Kurulum kaydedilemedi. Oluşan kayıtları kontrol edip yeniden deneyin."); } finally { setSaving(false); }
  }

  function next() {
    if (!validateStep()) return;
    if (step === steps.length - 1) { void complete(); return; }
    setStep((value) => value + 1);
  }

  if (runtime.loading || session === null) return <main className="onboarding-page"><header className="onboarding-header"><BayServisLogo href="/" /></header><section className="onboarding-card"><p className="loading-state">Kurulum bağlantısı hazırlanıyor…</p></section></main>;
  if (runtime.error || !runtime.config?.configured) return <main className="onboarding-page"><header className="onboarding-header"><BayServisLogo href="/" /></header><section className="onboarding-card"><EmptyState title="Kurulum API bağlantısı bekliyor." detail={runtime.error ?? "BAYSERVIS_API_URL ve BAYSERVIS_SHOP_ID ayarlarını tamamlayın."} /></section></main>;
  if (!session.authenticated) return <main className="onboarding-page"><header className="onboarding-header"><BayServisLogo href="/" /></header><section className="onboarding-card"><EmptyState title="Kuruluma devam etmek için giriş yapın." detail="Servis verileri yalnızca yetkili personel oturumu ile oluşturulabilir." /><Link href="/login" className="button button--primary">Giriş yap</Link></section></main>;

  return <main className="onboarding-page"><header className="onboarding-header"><BayServisLogo href="/" /><span>Canlı servis kurulumu</span></header><section className="onboarding-card"><div className="onboarding-progress" role="progressbar" aria-label="Kurulum ilerlemesi" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={step + 1} aria-valuetext={`Adım ${step + 1} / ${steps.length}: ${steps[step]}`}>{steps.map((label, index) => <span key={label} aria-hidden="true" className={`onboarding-progress__item ${index === step ? "is-current" : ""} ${index < step ? "is-complete" : ""}`} />)}</div><div className="onboarding-content">{error && <p className="form-error" role="alert">{error}</p>}{step === 0 && <><p className="eyebrow">Adım 1 / 4</p><h1>Servis bilgileri</h1><p>Gerçek servis ayarlarını oluşturun.</p><div className="form-grid"><Field label="İşletme adı" error={errors.businessName}><input id="onboarding-businessName" required value={values.businessName} onChange={(event) => setValue("businessName", event.target.value)} /></Field><Field label="Telefon" error={errors.phone}><input id="onboarding-phone" required inputMode="tel" value={values.phone} onChange={(event) => setValue("phone", event.target.value)} /></Field><Field label="Adres" error={errors.address}><input id="onboarding-address" required value={values.address} onChange={(event) => setValue("address", event.target.value)} /></Field></div></>}{step === 1 && <><p className="eyebrow">Adım 2 / 4</p><h1>Finansal ayarlar</h1><p>Teklif ve Fatura için TRY ve KDV temelini belirleyin.</p><div className="form-grid"><Field label="Varsayılan işçilik ücreti (₺)" error={errors.labor}><input id="onboarding-labor" required inputMode="decimal" value={values.labor} onChange={(event) => setValue("labor", event.target.value)} /></Field><Field label="KDV oranı (%)" error={errors.vat}><input id="onboarding-vat" required inputMode="decimal" value={values.vat} onChange={(event) => setValue("vat", event.target.value)} /></Field><Field label="Para birimi"><select id="onboarding-currency" value={values.currency} onChange={(event) => setValue("currency", event.target.value)}><option value="TRY">Türk lirası (₺)</option></select></Field></div></>}{step === 2 && <><p className="eyebrow">Adım 3 / 4</p><h1>Ekip</h1><p>Servisinizdeki mevcut erişimleri doğrulayın.</p>{members.length === 0 ? <EmptyState title="Ekip üyesi bulunamadı." detail="Bootstrap edilen servis sahibi erişimi kontrol edilmeli." /> : <div className="team-list">{members.map((member) => <div key={member.membershipId}><span className="avatar">{member.name.slice(0, 2).toUpperCase()}</span><p><strong>{member.name}</strong><span>{member.role} · {member.active ? "Aktif" : "Pasif"}</span></p></div>)}</div>}</>}{step === 3 && <><p className="eyebrow">Adım 4 / 4</p><h1>İlk İş Emri</h1><p>İlk gerçek Müşteri, Araç ve İş Emri kaydını oluşturun.</p><div className="form-grid"><Field label="Müşteri adı" error={errors.customer}><input id="onboarding-customer" required value={values.customer} onChange={(event) => setValue("customer", event.target.value)} /></Field><Field label="Müşteri telefonu" error={errors.customerPhone}><input id="onboarding-customerPhone" required inputMode="tel" value={values.customerPhone} onChange={(event) => setValue("customerPhone", event.target.value)} /></Field><Field label="Marka" error={errors.make}><input id="onboarding-make" required value={values.make} onChange={(event) => setValue("make", event.target.value)} /></Field><Field label="Model" error={errors.model}><input id="onboarding-model" required value={values.model} onChange={(event) => setValue("model", event.target.value)} /></Field><Field label="Model yılı"><input id="onboarding-modelYear" inputMode="numeric" value={values.modelYear} onChange={(event) => setValue("modelYear", event.target.value)} /></Field><Field label="Plaka" error={errors.plate}><input id="onboarding-plate" required value={values.plate} onChange={(event) => setValue("plate", event.target.value.toLocaleUpperCase("tr-TR"))} /></Field><Field label="Müşteri şikayeti" error={errors.complaint}><textarea id="onboarding-complaint" required rows={3} value={values.complaint} onChange={(event) => setValue("complaint", event.target.value)} /></Field></div></>}</div><footer className="onboarding-actions"><Button tone="quiet" disabled={step === 0 || saving} onClick={() => setStep((value) => value - 1)}><ArrowLeft size={16} aria-hidden="true" />Geri</Button><Button onClick={next} disabled={saving}>{step === steps.length - 1 ? "Kurulumu kaydet" : "Devam et"}{step === steps.length - 1 ? <CheckCircle2 size={16} aria-hidden="true" /> : <ArrowRight size={16} aria-hidden="true" />}</Button></footer></section></main>;
}
