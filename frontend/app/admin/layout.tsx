import { auth } from "@clerk/nextjs/server";
import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin/admin-shell";
import { fetchAdminMe } from "@/lib/api";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { getToken } = await auth();
  const token = await getToken();
  if (!token) notFound();

  const admin = await fetchAdminMe(token);
  if (!admin) notFound();

  return <AdminShell admin={admin}>{children}</AdminShell>;
}
