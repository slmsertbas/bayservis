import { LiveTechnicianInspectionPage } from "@/components/live-technician-inspection";

export const metadata = { title: "Teknisyen Kontrolü" };

export default async function TechnicianWorkOrderRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <LiveTechnicianInspectionPage workOrderId={id} />;
}
