import Link from "next/link";
import { BayServisLogo } from "@/components/brand";

export default function NotFound() {
  return (
    <main className="not-found-page">
      <BayServisLogo href="/" />
      <p className="eyebrow">Kayıt bulunamadı</p>
      <h1>Bu sayfaya ulaşamadık.</h1>
      <p>İstenen kayıt demo verilerinde yer almıyor veya bağlantı güncel değil.</p>
      <Link href="/dashboard" className="button button--primary">Genel bakışa dön</Link>
    </main>
  );
}
