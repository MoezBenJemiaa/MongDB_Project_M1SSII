import { Seller } from "@/lib/types";

export interface MaBoutique {
  vendeur: Seller & { actif?: boolean; localisation_source?: string };
  statistiques: {
    chiffre_affaires: number;
    commission_plateforme: number;
    quantite_vendue: number;
    commandes_livrees: number;
    produits_total: number;
    produits_actifs: number;
    produits_rupture: number;
    stock_total: number;
    note_moyenne: number;
    nombre_avis: number;
  };
  ventes_mensuelles: Array<{ periode: string; chiffre_affaires: number; quantite: number }>;
}
