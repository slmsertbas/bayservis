"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Check, CircleCheck, ClipboardCheck, FileText, ShieldCheck, Wrench } from "lucide-react";
import { BayServisLogo } from "@/components/brand";

const landingFaqs = [
  ["BayServis kimler için?", "İlk sürüm, bağımsız mekanik oto servislerinin günlük iş emri ve müşteri onayı akışını sadeleştirmek için tasarlandı."],
  ["Hangi süreçleri kapsıyor?", "Müşteri ve araç kaydı, iş emri, teknisyen kontrolü, kalem bazlı Teklif, Müşteri Onayı, Fatura ve Ödeme takibi tek akışta tutulur."],
  ["Türkiye için hazır mı?", "Arayüz Türkçe; para birimi TRY, tarih ve saat dilimi Europe/Istanbul, KDV ve Türkçe plaka/telefon formatları temel alınır."],
  ["e-Fatura veya e-Arşiv dahil mi?", "İlk sürümde e-belge kesimi otomatikleştirilmiş değildir. GİB uyumlu sağlayıcı bağlantısı, doğrulanmış sağlayıcı seçimiyle açılacak ayrı bir entegrasyon kapısıdır."],
];

const pricingFaqs = [
  ["Pilot dönemi nasıl ilerliyor?", "Önce gerçek servis verinizle temel akışı doğruluyoruz. Ücretli plan ve sağlayıcı maliyetleri, pilot kapsamı netleştikten sonra sözleşmede kesinleşir."],
  ["SMS ve WhatsApp mesajları dahil mi?", "Mesajlaşma sağlayıcısı seçilip bağlanmadan gönderim yapılmaz. Sağlayıcı ücretleri abonelikten ayrı değerlendirilir."],
  ["Verilerim nerede tutulur?", "Kurulumda seçilen PostgreSQL veritabanı ve VPS üzerinde tenant kapsamı korunur. Üretime geçişten önce yedekleme, erişim ve KVKK süreçleri doğrulanmalıdır."],
];

function FaqList({ entries }: { entries: string[][] }) {
  return <div className="faq-list">{entries.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>;
}

function MarketingHeader({ minimal = false }: { minimal?: boolean }) {
  return <header className="marketing-header"><BayServisLogo href="/" />{!minimal && <nav aria-label="Pazarlama menüsü"><a href="#akış">Akış</a><a href="#turkiye">Türkiye için</a><Link href="/pricing">Pilot kapsamı</Link></nav>}{!minimal && <div className="marketing-header__actions"><Link href="/login" className="text-link">Giriş yap</Link><Link href="/onboarding" className="button button--primary button--compact">Pilot başvurusu</Link></div>}</header>;
}

export function LandingPage() {
  return <main className="marketing-page">
    <MarketingHeader />
    <section className="landing-hero">
      <div className="landing-hero__copy"><p className="eyebrow">Türkiye’de bağımsız oto servisler için</p><h1>Müşteri onayını hızlandırın. İş emrini kontrol altında tutun.</h1><p>BayServis; Araç kabulünden Teklif’e, Müşteri Onayı’ndan Fatura ve Ödeme’ye kadar servisinizin günlük operasyonunu tek, izlenebilir akışta toplar.</p><div className="button-row"><Link href="/onboarding" className="button button--primary">Pilot kuruluma başlayın <ArrowRight size={17} aria-hidden="true" /></Link><Link href="#akış" className="button button--secondary">Akışı inceleyin</Link></div><p className="hero-trust"><ShieldCheck size={15} aria-hidden="true" /> Türkçe arayüz · TRY · Europe/Istanbul · tenant kapsamlı veri</p></div>
      <section className="hero-product-preview" aria-label="BayServis iş emri akışı önizlemesi"><div className="hero-product-preview__rail" aria-hidden="true"><span className="hero-product-preview__mark" /><span /><span /><span /></div><div className="hero-work-order"><div className="hero-work-order__top"><div><strong>İş Emri akışı</strong><span>Araç kabul edildi · Kontrol · Teklif · Teslim</span></div><div><span>KDV dahil toplam</span><b>TRY</b></div></div><div className="hero-work-order__items"><div><span><Check size={14} aria-hidden="true" />Araç kontrolü ve bulgular</span><b>Kaydedildi</b></div><div><span><Check size={14} aria-hidden="true" />Kalem bazlı müşteri kararı</span><b>İzlenebilir</b></div><div className="is-muted"><span>○ Fatura ve ödeme</span><b>Sonraki adım</b></div></div><div className="hero-work-order__notice"><CircleCheck size={16} aria-hidden="true" /> Onaylanmayan kapsam işleme alınmaz</div></div><span className="status-badge status-badge--approval">Müşteri Onayı</span></section>
    </section>

    <section className="benefit-section" id="akış"><div className="section-heading"><p className="eyebrow">Günlük operasyon</p><h2>Servisinizdeki her kayıt, doğru sonraki adıma bağlansın.</h2><p>İlk sürümün odağı; bağımsız servislerin her gün kullandığı, hata maliyeti yüksek çekirdek iş akışıdır.</p></div><div className="benefit-grid"><article><span className="feature-icon"><Wrench size={20} /></span><h3>İş emrinin durumu net kalsın</h3><p>Planlandı, araç kabul edildi, kontrol ediliyor, parça bekleniyor ve teslime hazır adımları ekipçe görünür olsun.</p></article><article><span className="feature-icon"><ClipboardCheck size={20} /></span><h3>Kontrol bulguları kaybolmasın</h3><p>Teknisyen checklist’i ve notları aynı İş Emri üzerinde tutulur; müşteriyle konuşulacak kapsam somutlaşır.</p></article><article><span className="feature-icon"><FileText size={20} /></span><h3>Onay ve tahsilat ayrışsın</h3><p>Onaylanan fiyat/kapsam korunur. Fatura ve ödeme durumu, aracın fiziksel teslim durumuyla karıştırılmaz.</p></article></div></section>

    <section className="workflow-section"><div className="section-heading"><p className="eyebrow">Tek, kontrollü akış</p><h2>Randevudan teslime kadar aynı İş Emri.</h2></div><ol className="workflow-list"><li><span>01</span><strong>Araç kabulü</strong><p>Müşteri, Araç, Plaka ve şikâyet kaydı açılır.</p></li><li><span>02</span><strong>Kontrol</strong><p>Teknisyen bulguları ve notları kaydeder.</p></li><li><span>03</span><strong>Teklif ve onay</strong><p>Kalem bazlı Teklif gönderilir; kapsam kilitlenir.</p></li><li><span>04</span><strong>Fatura ve teslim</strong><p>KDV, ödeme, Teslime Hazır ve tamamlanma izlenir.</p></li></ol></section>

    <section className="turkey-section" id="turkiye"><div className="section-heading"><p className="eyebrow">Türkiye’ye uyarlanmış temel</p><h2>Servis dilinizle, Türkiye ayarlarıyla.</h2><p>Yerel operasyon gerçeklerini ilk günden ürünün temel varsayımlarına koyuyoruz.</p></div><div className="turkey-grid"><article><strong>₺ · KDV</strong><span>Minor birimle güvenli tutar hesabı ve KDV dahil/ayrı görünürlük.</span></article><article><strong>TR · Plaka</strong><span>Türkçe arama, Plaka alanı ve servis kayıtlarında yerel terminoloji.</span></article><article><strong>KVKK temeli</strong><span>Rol bazlı erişim, tenant izolasyonu ve gereksiz kişisel veri loglamama.</span></article><article><strong>GİB kapısı</strong><span>e-Fatura/e-Arşiv entegrasyonu için sağlayıcı bağımlılığını açıkça ayıran mimari.</span></article></div></section>

    <section className="marketing-band"><div><p className="eyebrow">Pilot sürüm</p><h2>Önce gerçek servis akışınızı sağlamlaştıralım.</h2><p>Kurulumda veritabanı, kullanıcı erişimi ve temel servis ayarları doğrulanır; kapsam dışı entegrasyonlar gizlenmez.</p></div><Link href="/onboarding" className="button button--secondary">Kurulum adımlarını gör <ArrowRight size={17} aria-hidden="true" /></Link></section>
    <section className="faq-section"><div className="section-heading"><p className="eyebrow">Sık sorulanlar</p><h2>İlk sürümde ne var, ne yok?</h2></div><FaqList entries={landingFaqs} /></section>
    <section className="dark-cta"><p className="eyebrow">BayServis ile başlayın</p><h2>Servisinizin kritik kararlarını tek kayıtta birleştirin.</h2><Link href="/onboarding" className="button button--light">Pilot kuruluma başlayın <ArrowRight size={17} aria-hidden="true" /></Link></section>
    <footer className="marketing-footer"><BayServisLogo href="/" subdued /><span>© 2026 BayServis</span><Link href="/pricing">Pilot kapsamı</Link><Link href="/login">Giriş yap</Link></footer>
  </main>;
}

export function PricingPage() {
  const [cycle, setCycle] = useState<"monthly" | "yearly">("monthly");
  return <main className="pricing-page"><MarketingHeader minimal /><section className="pricing-hero"><p className="eyebrow">Pilot kapsamı</p><h1>Ürünü gerçek servis verisiyle birlikte netleştirelim.</h1><p>BayServis’in ilk sürümü, bağımsız mekanik servislerin çekirdek iş akışına odaklanır. Fiyat, servis büyüklüğü ve seçilen entegrasyonlara göre pilot sonrasında kesinleşir.</p></section><div className="billing-toggle" role="group" aria-label="Pilot dönemi"><button type="button" className={cycle === "monthly" ? "is-selected" : ""} aria-pressed={cycle === "monthly"} onClick={() => setCycle("monthly")}>Aylık pilot</button><button type="button" className={cycle === "yearly" ? "is-selected" : ""} aria-pressed={cycle === "yearly"} onClick={() => setCycle("yearly")}>Yıllık görüşme</button></div><section className="plan-card"><div className="plan-card__summary"><p className="eyebrow">BayServis Initial Release</p><h2>Çekirdek servis operasyonu</h2><div className="plan-price"><strong>Pilot</strong><span>kapsamı</span></div><p className="plan-saving">{cycle === "monthly" ? "Aylık kullanım ve servis akışı birlikte doğrulanır." : "Yıllık anlaşma, veri ve entegrasyon gereksinimleri doğrulandıktan sonra fiyatlanır."}</p><Link href="/onboarding" className="button button--primary">Pilot başvurusu</Link><p className="plan-footnote">Sağlayıcı ücretleri (SMS, WhatsApp, e-belge vb.) ayrıca değerlendirilir.</p></div><div className="plan-card__features"><p>İlk sürümün odak alanları</p><ul>{["Müşteri ve Araç kayıtları", "İş Emri yaşam döngüsü", "Teknisyen Kontrolü", "Teklif sürümleri ve Müşteri Onayı", "Fatura ve Ödeme takibi", "TRY / KDV / Türkiye yerel ayarları", "Rol ve tenant kapsamı", "API ve üretim güvenlik temeli"].map((feature) => <li key={feature}><Check size={17} aria-hidden="true" />{feature}</li>)}</ul></div></section><section className="faq-section faq-section--pricing"><div className="section-heading"><p className="eyebrow">Açık kapsam</p><h2>Kararı birlikte verelim.</h2></div><FaqList entries={pricingFaqs} /></section><footer className="marketing-footer"><BayServisLogo href="/" subdued /><Link href="/">Ana sayfa</Link><Link href="/login">Giriş yap</Link></footer></main>;
}
