import { redirect } from "next/navigation";
import { currentUser } from "@clerk/nextjs/server";
import { getUserRole } from "@/lib/user";
import { AppShell } from "@/components/layout/app-shell";

export default async function AppShellLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await currentUser();
  const role = getUserRole(user);

  if (role === "RECRUITER") {
    redirect("/recruiter");
  }

  return <AppShell>{children}</AppShell>;
}
