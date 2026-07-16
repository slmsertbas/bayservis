"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { BayServisLogo } from "@/components/brand";
import { Button, Field } from "@/components/ui";
import { useDemo } from "@/state/demo-provider";

const steps = ["Servis bilgileri", "Finansal ayarlar", "Ekip", "İlk iş emri"];
type OnboardingField = "businessName" | "address" | "phone" | "hours" | "labor" | "vat" | "currency" | "customer" | "customerPhone" | "vehicle" | "plate" | "complaint";

const requiredFields: Record<number, OnboardingField[]> = {
  0: ["businessName", "address", "phone"],
  1: ["labor", "vat", "currency"],
  2: [],
  3: ["customer", "customerPhone", "vehicle", "plate", "complaint"],
};

export function OnboardingFlow() {
  const router = useRouter();
  const { notify } = useDemo();
  const [step, setStep] = useState(0);
  const [values, setValues] = useState({
    businessName: "Bayrak Oto Servis",
    address: "İkitelli OSB, Başakşehir / İstanbul",
    phone: "0212 555 24 80",
    hours: "08:30 - 18:30",
    labor: "850",
    vat: "20",
    currency: "TRY",
    customer: "Ahmet Demir",
    customerPhone: "0532 415 27 90",
    vehicle: "2018 Renault Megane",
    plate: "34 BSV 248",
    complaint: "Fren yaparken ses geliyor, direksiyonda titreme var.",
  });
  const [errors, setErrors] = useState<Partial<Record<OnboardingField, string>>>({});

  const fieldId = (key: OnboardingField) => `onboarding-${key}`;
  const errorId = (key: OnboardingField) => `${fieldId(key)}-error`;
  const setValue = (key: OnboardingField, value: string) => {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  };
  const validateStep = () => {
    const nextErrors: Partial<Record<OnboardingField, string>> = {};
    requiredFields[step].forEach((key) => {
      if (!values[key].trim()) nextErrors[key] = "Bu alan zorunludur.";
    });
    setErrors(nextErrors);
    const firstInvalid = requiredFields[step].find((key) => nextErrors[key]);
    if (firstInvalid) window.requestAnimationFrame(() => document.getElementById(fieldId(firstInvalid))?.focus());
    return !firstInvalid;
  };
  const next = () => {
    if (!validateStep()) {
      notify("Devam etmek için zorunlu alanları tamamlayın.", "error");
      return;
    }
    if (step === steps.length - 1) {
      notify("Kurulum tamamlandı. İlk iş emriniz hazır.");
      router.push("/dashboard");
      return;
    }
    setStep((value) => value + 1);
  };

  return (
    <main className="onboarding-page">
      <header className="onboarding-header"><BayServisLogo href="/" /></header>
      <section className="onboarding-card">
        <div className="onboarding-progress" role="progressbar" aria-label="Kurulum ilerlemesi" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={step + 1} aria-valuetext={`Adım ${step + 1} / ${steps.length}: ${steps[step]}`}>
          {steps.map((label, index) => <span key={label} aria-hidden="true" className={`onboarding-progress__item ${index === step ? "is-current" : ""} ${index < step ? "is-complete" : ""}`} />)}
        </div>
        <div className="onboarding-content">
          {step === 0 && <><p className="eyebrow">Adım 1 / 4</p><h1>Servis bilgileri</h1><p>Ekibinizin ve müşterilerinizin göreceği temel bilgileri ekleyin.</p><div className="form-grid"><Field label="İşletme adı" error={errors.businessName} errorId={errorId("businessName")}><input id={fieldId("businessName")} required aria-invalid={Boolean(errors.businessName)} aria-describedby={errors.businessName ? errorId("businessName") : undefined} value={values.businessName} onChange={(event) => setValue("businessName", event.target.value)} /></Field><Field label="Telefon" error={errors.phone} errorId={errorId("phone")}><input id={fieldId("phone")} required inputMode="tel" aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? errorId("phone") : undefined} value={values.phone} onChange={(event) => setValue("phone", event.target.value)} /></Field><Field label="Adres" error={errors.address} errorId={errorId("address")}><input id={fieldId("address")} required aria-invalid={Boolean(errors.address)} aria-describedby={errors.address ? errorId("address") : undefined} value={values.address} onChange={(event) => setValue("address", event.target.value)} /></Field><Field label="Çalışma saatleri"><input id={fieldId("hours")} value={values.hours} onChange={(event) => setValue("hours", event.target.value)} /></Field></div></>}
          {step === 1 && <><p className="eyebrow">Adım 2 / 4</p><h1>Finansal ayarlar</h1><p>Teklif ve faturalar için varsayılan değerleri belirleyin.</p><div className="form-grid"><Field label="Varsayılan işçilik ücreti" hint="Saatlik, KDV hariç" error={errors.labor} errorId={errorId("labor")}><div className="input-with-suffix"><input id={fieldId("labor")} required inputMode="numeric" aria-invalid={Boolean(errors.labor)} aria-describedby={errors.labor ? errorId("labor") : undefined} value={values.labor} onChange={(event) => setValue("labor", event.target.value)} /><span>₺</span></div></Field><Field label="KDV oranı" error={errors.vat} errorId={errorId("vat")}><div className="input-with-suffix"><input id={fieldId("vat")} required inputMode="numeric" aria-invalid={Boolean(errors.vat)} aria-describedby={errors.vat ? errorId("vat") : undefined} value={values.vat} onChange={(event) => setValue("vat", event.target.value)} /><span>%</span></div></Field><Field label="Para birimi" error={errors.currency} errorId={errorId("currency")}><select id={fieldId("currency")} required aria-invalid={Boolean(errors.currency)} aria-describedby={errors.currency ? errorId("currency") : undefined} value={values.currency} onChange={(event) => setValue("currency", event.target.value)}><option value="TRY">Türk lirası (₺)</option></select></Field></div></>}
          {step === 2 && <><p className="eyebrow">Adım 3 / 4</p><h1>Ekibiniz hazır</h1><p>İlk üyeleri kontrol edin. Daha sonra ayarlardan ekleyebilirsiniz.</p><div className="team-list"><div><span className="avatar">EY</span><p><strong>Emre Yılmaz</strong><span>Yönetici</span></p></div><div><span className="avatar">DK</span><p><strong>Deniz Kaya</strong><span>Servis danışmanı</span></p></div><div><span className="avatar">MA</span><p><strong>Mehmet Arslan</strong><span>Teknisyen</span></p></div></div><Button tone="secondary" onClick={() => notify("Ekip üyesi ekleme, ayarlardan devam edecek.", "info")}><Plus size={16} aria-hidden="true" />Ekip üyesi ekle</Button></>}
          {step === 3 && <><p className="eyebrow">Adım 4 / 4</p><h1>İlk iş emrinizi oluşturun</h1><p>Örnek kaydı oluşturup uygulamaya geçebilirsiniz.</p><div className="form-grid"><Field label="Müşteri adı" error={errors.customer} errorId={errorId("customer")}><input id={fieldId("customer")} required aria-invalid={Boolean(errors.customer)} aria-describedby={errors.customer ? errorId("customer") : undefined} value={values.customer} onChange={(event) => setValue("customer", event.target.value)} /></Field><Field label="Telefon" error={errors.customerPhone} errorId={errorId("customerPhone")}><input id={fieldId("customerPhone")} required inputMode="tel" aria-invalid={Boolean(errors.customerPhone)} aria-describedby={errors.customerPhone ? errorId("customerPhone") : undefined} value={values.customerPhone} onChange={(event) => setValue("customerPhone", event.target.value)} /></Field><Field label="Araç" error={errors.vehicle} errorId={errorId("vehicle")}><input id={fieldId("vehicle")} required aria-invalid={Boolean(errors.vehicle)} aria-describedby={errors.vehicle ? errorId("vehicle") : undefined} value={values.vehicle} onChange={(event) => setValue("vehicle", event.target.value)} /></Field><Field label="Plaka" error={errors.plate} errorId={errorId("plate")}><input id={fieldId("plate")} required aria-invalid={Boolean(errors.plate)} aria-describedby={errors.plate ? errorId("plate") : undefined} value={values.plate} onChange={(event) => setValue("plate", event.target.value.toUpperCase())} /></Field><Field label="Müşteri şikayeti" error={errors.complaint} errorId={errorId("complaint")}><textarea id={fieldId("complaint")} required rows={3} aria-invalid={Boolean(errors.complaint)} aria-describedby={errors.complaint ? errorId("complaint") : undefined} value={values.complaint} onChange={(event) => setValue("complaint", event.target.value)} /></Field></div></>}
        </div>
        <footer className="onboarding-actions"><Button tone="quiet" disabled={step === 0} onClick={() => setStep((value) => value - 1)}><ArrowLeft size={16} aria-hidden="true" />Geri</Button><Button onClick={next}>{step === steps.length - 1 ? "Kurulumu tamamla" : "Devam et"}<ArrowRight size={16} aria-hidden="true" /></Button></footer>
      </section>
    </main>
  );
}
