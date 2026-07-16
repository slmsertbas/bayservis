"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Check, CircleCheck, ReceiptText, ShieldCheck, Wrench } from "lucide-react";
import { BayServisLogo } from "@/components/brand";
import { StatusBadge, UnavailableButton } from "@/components/ui";
import { formatMoney } from "@/lib/formatters";

const landingFaqs = [
  ["BayServis kimler için?", "BayServis, günlük iş emri, teklif, müşteri onayı ve tahsilat akışını tek yerden yönetmek isteyen oto servisleri içindir."],
  ["Kurulum ne kadar sürer?", "Servis bilgilerinizi, temel finansal ayarlarınızı ve ekibinizi birkaç adımda girebilirsiniz."],
  ["Müşteri onayı nasıl çalışır?", "Teklifi müşterinize iletir, kalem bazında kararları alır ve onaylanan kapsam üzerinden işleme devam edersiniz."],
];

const pricingFaqs = [
  ["Yıllık ödemede ne kazanırım?", "Yıllık planla iki ay karşılığı tasarruf edersiniz."],
  ["Ek kullanıcı ücreti var mı?", "Hayır. Standart plana servis ekibiniz dahildir."],
  ["Planımı iptal edebilir miyim?", "MVP kapsamı dışında olsa da abonelik ayarlarından destek talebi iletebilirsiniz."],
];

function FaqList({ entries }: { entries: string[][] }) {
  return (
    <div className="faq-list">
      {entries.map(([question, answer]) => (
        <details key={question}>
          <summary>{question}</summary>
          <p>{answer}</p>
        </details>
      ))}
    </div>
  );
}

function MarketingHeader({ minimal = false }: { minimal?: boolean }) {
  return (
    <header className="marketing-header">
      <BayServisLogo href="/" />
      {!minimal && <nav aria-label="Pazarlama menüsü"><a href="#ozellikler">Özellikler</a><Link href="/pricing">Fiyatlandırma</Link></nav>}
      {!minimal && <div className="marketing-header__actions"><Link href="/dashboard" className="text-link">Giriş yap</Link><Link href="/onboarding" className="button button--primary button--compact">Başlayın</Link></div>}
    </header>
  );
}

export function LandingPage() {
  return (
    <main className="marketing-page">
      <MarketingHeader />
      <section className="landing-hero">
        <div className="landing-hero__copy">
          <h1>Oto servisinizi randevudan tahsilata tek yerden yönetin.</h1>
          <p>İş emri, teklif, müşteri onayı ve fatura aynı akışta ilerler. Ekibiniz her aracın hangi aşamada olduğunu her an bilir.</p>
          <div className="button-row"><Link href="/onboarding" className="button button--primary">Başlayın <ArrowRight size={17} aria-hidden="true" /></Link><UnavailableButton message="Demo talebi alma bu MVP kapsamı dışında.">Demo isteyin</UnavailableButton></div>
        </div>
        <section className="hero-product-preview" aria-label="İş emri önizlemesi">
          <div className="hero-product-preview__rail" aria-hidden="true"><span className="hero-product-preview__mark" /><span /><span /><span /></div>
          <div className="hero-work-order">
            <div className="hero-work-order__top"><div><strong>İş Emri #1048</strong><span>Ahmet Demir · 2018 Renault Megane · 34 BSV 248</span></div><div><span>Toplam</span><b>{formatMoney(594000)}</b></div></div>
            <div className="hero-work-order__items"><div><span><Check size={14} aria-hidden="true" />Ön fren balatası değişimi</span><b>{formatMoney(225000)}</b></div><div><span><Check size={14} aria-hidden="true" />Ön fren diski kontrolü</span><b>{formatMoney(270000)}</b></div><div className="is-muted"><span>○ Rot ayarı</span><b>{formatMoney(45000)}</b></div></div>
            <div className="hero-work-order__notice"><CircleCheck size={16} aria-hidden="true" /> Müşteriye gönderildi - onay bekleniyor</div>
          </div>
          <StatusBadge status="Onay bekliyor" />
        </section>
      </section>

      <section className="benefit-section" id="ozellikler">
        <div className="section-heading"><p className="eyebrow">Günlük operasyon için</p><h2>Servisinizin akışı görünür olsun.</h2><p>Dağınık notlar ve takip listeleri yerine, herkesin aynı kayda baktığı sakin bir çalışma alanı.</p></div>
        <div className="benefit-grid">
          <article><span className="feature-icon"><Wrench size={20} /></span><h3>Her işin nerede olduğunu her an bilin</h3><p>Randevu, kabul, kontrol, parça bekleme ve teslimat durumu net kalır.</p></article>
          <article><span className="feature-icon"><ShieldCheck size={20} /></span><h3>Onayı fiyatla birlikte alın</h3><p>Teklif kalemlerini müşterinizle paylaşın, kararları iş emrine doğrudan işleyin.</p></article>
          <article><span className="feature-icon"><ReceiptText size={20} /></span><h3>Tahsilatı geciktirmeyin</h3><p>Fatura, ödenen ve kalan tutarı aynı iş emrinden takip edin.</p></article>
        </div>
      </section>

      <section className="workflow-section">
        <div className="section-heading"><p className="eyebrow">Tek akış</p><h2>Randevudan teslimata.</h2></div>
        <ol className="workflow-list"><li><span>01</span><strong>Randevu</strong><p>Araç ve müşteri kaydı hazırlanır.</p></li><li><span>02</span><strong>Kontrol</strong><p>Teknisyen bulguları kaydeder.</p></li><li><span>03</span><strong>Onay</strong><p>Teklif müşteriye iletilir.</p></li><li><span>04</span><strong>Teslimat</strong><p>Fatura ve teslim durumu tamamlanır.</p></li></ol>
      </section>

      <section className="marketing-band">
        <div><p className="eyebrow">Basit fiyatlandırma</p><h2>Tek plan, net fiyat: {formatMoney(149000)}/ay.</h2><p>Servisinizi yönetmek için gereken her şey tek planda.</p></div>
        <Link href="/pricing" className="button button--secondary">Fiyatlandırmayı incele <ArrowRight size={17} aria-hidden="true" /></Link>
      </section>

      <section className="faq-section"><div className="section-heading"><p className="eyebrow">Sık sorulanlar</p><h2>Karar vermek için gerekenler.</h2></div><FaqList entries={landingFaqs} /></section>
      <section className="dark-cta"><p className="eyebrow">BayServis ile başlayın</p><h2>Servisinizin günlük işlerini daha düzenli yönetin.</h2><Link href="/onboarding" className="button button--light">Kuruluma başlayın <ArrowRight size={17} aria-hidden="true" /></Link></section>
      <footer className="marketing-footer"><BayServisLogo href="/" subdued /><span>© 2026 BayServis</span><Link href="/pricing">Fiyatlandırma</Link><Link href="/dashboard">Uygulamaya git</Link></footer>
    </main>
  );
}

export function PricingPage() {
  const [cycle, setCycle] = useState<"monthly" | "yearly">("yearly");
  const yearly = cycle === "yearly";
  const price = yearly ? 124167 : 149000;

  return (
    <main className="pricing-page">
      <MarketingHeader minimal />
      <section className="pricing-hero"><p className="eyebrow">Fiyatlandırma</p><h1>Tek plan. Gerekli her şey dahil.</h1><p>İş emrinden müşteri onayına, servis ekibiniz için ortak bir çalışma alanı.</p></section>
      <div className="billing-toggle" role="group" aria-label="Ödeme dönemi"><button type="button" className={!yearly ? "is-selected" : ""} aria-pressed={!yearly} onClick={() => setCycle("monthly")}>Aylık</button><button type="button" className={yearly ? "is-selected" : ""} aria-pressed={yearly} onClick={() => setCycle("yearly")}>Yıllık <small>2 ay avantajlı</small></button></div>
      <section className="plan-card"><div className="plan-card__summary"><p className="eyebrow">BayServis Standart</p><h2>Servis operasyonunuz için tek plan.</h2><div className="plan-price"><strong>{formatMoney(price)}</strong><span>/ ay</span></div>{yearly && <p className="plan-saving">Yıllık {formatMoney(1490000)} olarak faturalandırılır. {formatMoney(298000)} tasarruf.</p>}<Link href="/onboarding" className="button button--primary">Başlayın</Link><p className="plan-footnote">Kredi kartı gerekmez. İstediğiniz zaman iptal edebilirsiniz.</p></div><div className="plan-card__features"><p>Plana dahil olanlar</p><ul>{["Sınırsız iş emri", "Takvim ve randevu yönetimi", "Müşteri ve araç kayıtları", "Teklif ve müşteri onayı", "Fatura ve ödeme takibi", "Teknisyen kontrolü", "Sınırsız ekip üyesi", "E-posta ve SMS bildirimleri"].map((feature) => <li key={feature}><Check size={17} aria-hidden="true" />{feature}</li>)}</ul></div></section>
      <section className="faq-section faq-section--pricing"><div className="section-heading"><p className="eyebrow">Abonelik</p><h2>Sık sorulanlar.</h2></div><FaqList entries={pricingFaqs} /></section>
      <footer className="marketing-footer"><BayServisLogo href="/" subdued /><Link href="/">Ana sayfa</Link><Link href="/dashboard">Uygulamaya git</Link></footer>
    </main>
  );
}
