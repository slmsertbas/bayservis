import { notFound } from "next/navigation";
import { CustomerDetailPage } from "@/components/customer-pages";

export const metadata = { title: "Müşteri" };

export default async function CustomerRoute({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (slug !== "ahmet-demir") notFound();
  return <CustomerDetailPage />;
}
