import type { AdminMe } from "@/lib/api";

export function isSuperAdmin(admin: AdminMe | null): boolean {
  return admin?.role === "SUPER_ADMIN";
}
