import type { Metadata } from "next";
import { AuditLog } from "@/components/admin/AuditLog";

export const metadata: Metadata = { title: "Journal d'audit — Administration" };

export default function AdminAuditPage() {
  return <AuditLog />;
}
