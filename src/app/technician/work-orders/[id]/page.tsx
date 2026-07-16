import { notFound } from "next/navigation";
import { TechnicianInspectionPage } from "@/components/technician-inspection";

export const metadata = { title: "Teknisyen Kontrolü" };

export default async function TechnicianWorkOrderRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (id !== "1048") notFound();
  return <TechnicianInspectionPage />;
}
