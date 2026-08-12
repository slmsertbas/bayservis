import Link from "next/link";

export const metadata = { title: "Giriş" };

const messages: Record<string, string> = {
  not_configured: "Giriş sağlayıcısı henüz yapılandırılmadı.",
  provider_unavailable: "Giriş sağlayıcısına ulaşılamadı. Lütfen tekrar deneyin.",
  invalid_callback: "Giriş oturumu doğrulanamadı. Lütfen yeniden başlayın.",
  token_exchange_failed: "Giriş tamamlanamadı. Lütfen tekrar deneyin.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="auth-page">
      <section className="auth-card surface-card">
        <p className="eyebrow">BayServis</p>
        <h1>Servis hesabınıza giriş yapın.</h1>
        <p>İş emirleri, müşteri onayları ve tahsilat akışınız tek yerde.</p>
        {error && <p className="form-error" role="alert">{messages[error] ?? "Giriş yapılandırması kontrol edilmeli."}</p>}
        <a href="/api/auth/login" className="button button--primary">Güvenli girişe devam et</a>
        <Link href="/" className="back-link">Ana sayfaya dön</Link>
      </section>
    </main>
  );
}
