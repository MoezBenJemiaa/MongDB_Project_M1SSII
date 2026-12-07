import type { Metadata } from "next";
import { SellerDashboard } from "@/components/seller/SellerDashboard";

export const metadata: Metadata = { title: "Tableau de bord" };

export default function SellerDashboardPage() {
  return <SellerDashboard />;
}
