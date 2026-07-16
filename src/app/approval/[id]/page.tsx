import { notFound } from "next/navigation";
import { CustomerApprovalPage } from "@/components/customer-approval";

export const metadata = { title: "Müşteri Onayı" };

export default async function ApprovalRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (id !== "1048") notFound();
  return <CustomerApprovalPage />;
}
