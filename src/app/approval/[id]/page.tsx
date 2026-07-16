import { notFound } from "next/navigation";
import { CustomerApprovalPage, type PublicApproval, RemoteCustomerApprovalPage } from "@/components/customer-approval";

export const metadata = { title: "Müşteri Onayı" };
export const dynamic = "force-dynamic";

export default async function ApprovalRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (id === "1048") return <CustomerApprovalPage />;

  const apiBaseUrl = process.env.BAYSERVIS_API_URL;
  if (!apiBaseUrl) notFound();
  const response = await fetch(`${apiBaseUrl.replace(/\/$/, "")}/v1/public/approvals/${encodeURIComponent(id)}`, {
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error("Müşteri onayı şu anda yüklenemiyor.");
  const payload = await response.json() as { data?: PublicApproval };
  if (!payload.data) throw new Error("Müşteri onayı verisi geçersiz.");
  return <RemoteCustomerApprovalPage initialApproval={payload.data} token={id} apiBaseUrl={apiBaseUrl} />;
}
