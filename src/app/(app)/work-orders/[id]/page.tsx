import { LiveWorkOrderDetailPage } from "@/components/live-work-order-detail";

export const metadata = { title: "İş Emri" };

export default async function WorkOrderRoute({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  return <LiveWorkOrderDetailPage workOrderId={id} initialTab={query.tab} />;
}
