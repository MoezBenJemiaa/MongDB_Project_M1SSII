import type { Metadata } from "next";
import { OrderDetailView } from "@/components/account/OrderDetailView";

export const metadata: Metadata = {
  title: "Détail de la commande",
  description:
    "Suivez le détail d’une commande MEDINA : articles, montants, paiement, adresse de livraison et historique des statuts."
};

export default function OrderDetailPage() {
  return <OrderDetailView />;
}
