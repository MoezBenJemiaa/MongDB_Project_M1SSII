import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/AdminShell";

export const metadata: Metadata = { title: { default: "Espace vendeur", template: "%s · Espace vendeur MEDINA" }, robots: { index: false } };

export default function SellerLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell variante="vendeur">{children}</AdminShell>;
}
