import type { Metadata } from "next";
import { AccountView } from "@/components/account/AccountView";

export const metadata: Metadata = {
  title: "Mon compte",
  description:
    "Consultez votre profil client MEDINA, vos adresses, vos points de fidélité et l’historique complet de vos commandes."
};

export default function AccountPage() {
  return <AccountView />;
}
