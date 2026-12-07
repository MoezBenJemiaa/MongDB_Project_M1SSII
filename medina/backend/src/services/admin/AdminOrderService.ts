import { Document, Filter, ObjectId, UpdateFilter } from "mongodb";
import { DatabaseSingleton } from "../../patterns/DatabaseSingleton";
import { Commande } from "../../types/models";
import { ApiError } from "../../utils/ApiError";
import { construirePagination } from "../../utils/pagination";
import { echapperRegex } from "../../utils/regex";

/**
 * Transitions de statut autorisées (cycle de vie réel des commandes du jeu de données :
 * en_attente → payee → expediee → livree, annulation ou retour).
 */
export const TRANSITIONS: Record<string, string[]> = {
  en_attente: ["payee", "annulee"],
  payee: ["expediee", "annulee"],
  expediee: ["livree", "retournee"],
  livree: ["retournee"],
  annulee: [],
  retournee: []
};

// Statuts pour lesquels la marchandise revient en stock.
const REMISE_EN_STOCK = new Set(["annulee", "retournee"]);

export class AdminOrderService {
  private get commandes() {
    return DatabaseSingleton.getInstance().collection<Commande>("commandes");
  }

  async lister(f: { q?: string; statut?: string; paiement?: string; client_id?: string; du?: Date; au?: Date; page: number; limit: number }) {
    const filtre: Filter<Commande> = {};
    if (f.statut) filtre.statut = f.statut;
    if (f.paiement) filtre["paiement.mode"] = f.paiement;
    if (f.client_id) filtre.client_id = f.client_id;
    if (f.du || f.au) {
      filtre.date_commande = {};
      if (f.du) filtre.date_commande.$gte = f.du;
      if (f.au) filtre.date_commande.$lte = f.au;
    }
    if (f.q) {
      const motif = new RegExp(echapperRegex(f.q), "i");
      filtre.$or = [{ numero: motif }, { client_id: motif }, { "lignes.nom": motif }];
    }

    const [items, total] = await Promise.all([
      this.commandes
        .aggregate([
          { $match: filtre },
          { $sort: { date_commande: -1 } },
          { $skip: (f.page - 1) * f.limit },
          { $limit: f.limit },
          {
            $lookup: {
              from: "clients",
              localField: "client_id",
              foreignField: "_id",
              pipeline: [{ $project: { prenom: 1, nom: 1, email: 1 } }],
              as: "client"
            }
          },
          { $addFields: { client: { $first: "$client" }, nombre_articles: { $sum: "$lignes.quantite" } } }
        ])
        .toArray(),
      this.commandes.countDocuments(filtre)
    ]);
    return { items, pagination: construirePagination(f.page, f.limit, total) };
  }

  async detail(id: ObjectId) {
    const commande = await this.commandes.findOne({ _id: id });
    if (!commande) throw ApiError.notFound("Commande introuvable");
    const db = DatabaseSingleton.getInstance().getDb();
    const ids = commande.lignes.map((l) => (l.produit_id instanceof ObjectId ? l.produit_id : new ObjectId(String(l.produit_id))));
    const [client, produits, vendeurs] = await Promise.all([
      db.collection("clients").findOne({ _id: commande.client_id } as unknown as Filter<Document>, { projection: { prenom: 1, nom: 1, email: 1, telephone: 1 } }),
      db.collection("produits").find({ _id: { $in: ids } }, { projection: { images: 1, nom: 1 } }).toArray(),
      db
        .collection("vendeurs")
        .find({ _id: { $in: [...new Set(commande.lignes.map((l) => l.vendeur_id))] } } as unknown as Filter<Document>, { projection: { nom_boutique: 1 } })
        .toArray()
    ]);
    return {
      commande,
      client,
      images: Object.fromEntries(produits.map((p) => [String(p._id), (p.images as string[] | undefined)?.[0] ?? null])),
      vendeurs: Object.fromEntries(vendeurs.map((v) => [String(v._id), v.nom_boutique]))
    };
  }

  /**
   * Changement de statut atomique : le filtre inclut le statut courant,
   * deux administrateurs ne peuvent donc pas appliquer deux transitions
   * concurrentes. L'événement est ajouté à `historique_statuts`.
   */
  async changerStatut(id: ObjectId, nouveau: string, commentaire: string | undefined, transporteur: string | undefined, adminEmail: string) {
    const commande = await this.commandes.findOne({ _id: id });
    if (!commande) throw ApiError.notFound("Commande introuvable");
    const autorises = TRANSITIONS[commande.statut] ?? [];
    if (!autorises.includes(nouveau)) {
      throw ApiError.conflict(
        `Transition impossible : « ${commande.statut} » → « ${nouveau} ». Statuts possibles : ${autorises.join(", ") || "aucun"}.`
      );
    }

    const maintenant = new Date();
    const set: Record<string, unknown> = { statut: nouveau };
    if (nouveau === "payee" && !commande.paiement?.date) set["paiement.date"] = maintenant;
    if (nouveau === "expediee") {
      set["livraison.date_expedition"] = maintenant;
      if (transporteur) set["livraison.transporteur"] = transporteur;
    }
    if (nouveau === "livree") set["livraison.date_livraison"] = maintenant;

    const evenement = {
      statut: nouveau,
      date: maintenant,
      ...(commentaire ? { commentaire } : {}),
      par: `admin:${adminEmail}`
    };

    const resultat = await this.commandes.findOneAndUpdate(
      { _id: id, statut: commande.statut },
      { $set: set, $push: { historique_statuts: evenement } } as never,
      { returnDocument: "after" }
    );
    if (!resultat) throw ApiError.conflict("La commande a été modifiée entre-temps, rechargez la page.");

    if (REMISE_EN_STOCK.has(nouveau)) await this.remettreEnStock(commande);
    return { avant: commande.statut, commande: resultat };
  }

  private async remettreEnStock(commande: Commande) {
    const produits = DatabaseSingleton.getInstance().getDb().collection("produits");
    for (const ligne of commande.lignes) {
      const produitId = ligne.produit_id instanceof ObjectId ? ligne.produit_id : new ObjectId(String(ligne.produit_id));
      if (ligne.taille) {
        await produits.updateOne(
          { _id: produitId, "variantes.taille": ligne.taille },
          { $inc: { stock: ligne.quantite, "variantes.$[v].stock": ligne.quantite } },
          { arrayFilters: [{ "v.taille": ligne.taille }] }
        );
      } else {
        await produits.updateOne({ _id: produitId }, { $inc: { stock: ligne.quantite } });
      }
    }
  }

  async statistiquesStatuts() {
    return this.commandes
      .aggregate([{ $group: { _id: "$statut", n: { $sum: 1 }, montant: { $sum: "$montant_total" } } }, { $sort: { n: -1 } }])
      .toArray();
  }
}
