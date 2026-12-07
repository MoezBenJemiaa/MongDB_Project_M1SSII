import type { Metadata } from "next";
import { AdminOverviewPanel } from "@/components/admin/AdminOverviewPanel";
import { DashboardView } from "@/components/admin/DashboardView";

export const metadata: Metadata = {
  title: "Tableau de bord",
  description: "Chiffre d’affaires, commandes, catalogue, clients, avis et performance des boutiques, calculés par agrégations MongoDB."
};

export default function DashboardPage() {
  return (
    <DashboardView apresEntete={<AdminOverviewPanel />} />
  );
}
