import { notFound } from "next/navigation";
import { WorkOrderDetailPage } from "@/components/work-order-pages";

export const metadata = { title: "İş Emri" };

export default async function WorkOrderRoute({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (id !== "1048") notFound();
  return <WorkOrderDetailPage initialTab={query.tab} />;
}
