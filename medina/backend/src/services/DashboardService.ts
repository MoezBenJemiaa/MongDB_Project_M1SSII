import { DashboardRepository } from "../repositories/DashboardRepository";

const MOIS = [
  "Janvier",
  "Février",
  "Mars",
  "Avril",
  "Mai",
  "Juin",
  "Juillet",
  "Août",
  "Septembre",
  "Octobre",
  "Novembre",
  "Décembre"
];

export class DashboardService {
  private readonly dashboard = new DashboardRepository();

  async vueEnsemble() {
    return this.dashboard.vueEnsemble();
  }

  /** Complète les mois sans commande avec des zéros pour un graphique continu. */
  async chiffreAffaires(annee: number) {
    const brut = await this.dashboard.chiffreAffairesMensuel(annee);
    const index = new Map(brut.map((ligne) => [ligne.mois as number, ligne]));
    const mensuel = MOIS.map((nom, i) => {
      const ligne = index.get(i + 1);
      return {
        mois: i + 1,
        nom,
        chiffre_affaires: ligne?.chiffre_affaires ?? 0,
        commandes: ligne?.commandes ?? 0,
        panier_moyen: ligne?.panier_moyen ?? 0
      };
    });

    const total = mensuel.reduce((somme, l) => somme + l.chiffre_affaires, 0);
    return {
      annee,
      mensuel,
      total: Math.round(total * 1000) / 1000,
      meilleur_mois: [...mensuel].sort((a, b) => b.chiffre_affaires - a.chiffre_affaires)[0]
    };
  }

  async meilleursProduits(limit: number) {
    return this.dashboard.meilleursProduits(limit);
  }

  async meilleursVendeurs(limit: number) {
    return this.dashboard.meilleursVendeurs(limit);
  }

  async avis() {
    return this.dashboard.statistiquesAvis();
  }

  async commandes() {
    return this.dashboard.statistiquesCommandes();
  }
}
