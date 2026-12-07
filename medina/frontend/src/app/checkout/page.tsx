import type { Metadata } from "next";
import { CheckoutView } from "@/components/checkout/CheckoutView";

export const metadata: Metadata = {
  title: "Commande",
  description:
    "Finalisez votre commande MEDINA : adresse de livraison, mode de paiement et confirmation avec réservation atomique du stock."
};

export default function CheckoutPage() {
  return <CheckoutView />;
}
