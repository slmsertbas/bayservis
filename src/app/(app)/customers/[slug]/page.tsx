import { LiveCustomerDetailPage } from "@/components/live-support-pages";

export const metadata = { title: "Müşteri" };

export default async function CustomerRoute({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <LiveCustomerDetailPage customerId={slug} />;
}
