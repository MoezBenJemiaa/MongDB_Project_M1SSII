import { ObjectId } from "mongodb";
import { DatabaseSingleton } from "../patterns/DatabaseSingleton";
import { Avis, ResultatPagine } from "../types/models";
import { construirePagination } from "../utils/pagination";

type TriAvis = "date_desc" | "date_asc" | "note_desc" | "utile_desc";

const TRIS: Record<TriAvis, Record<string, 1 | -1>> = {
  date_desc: { date: -1 },
  date_asc: { date: 1 },
  note_desc: { note: -1, date: -1 },
  utile_desc: { votes_utiles: -1, date: -1 }
};

export class ReviewRepository {
  private get collection() {
    return DatabaseSingleton.getInstance().collection<Avis>("avis");
  }

  async parProduit(
    produitId: ObjectId,
    page = 1,
    limit = 5,
    tri: TriAvis = "date_desc"
  ): Promise<ResultatPagine<Avis & { client?: { prenom: string; nom: string } }>> {
    // Les avis masqués par la modération ne sont pas publics.
    const filtre = { produit_id: produitId, "moderation.masque": { $ne: true } };
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      this.collection
        .aggregate([
          { $match: filtre },
          { $sort: TRIS[tri] },
          { $skip: skip },
          { $limit: limit },
          {
            $lookup: {
              from: "clients",
              localField: "client_id",
              foreignField: "_id",
              as: "client_info"
            }
          },
          {
            $addFields: {
              client: {
                $let: {
                  vars: { c: { $first: "$client_info" } },
                  in: { prenom: "$$c.prenom", nom: "$$c.nom" }
                }
              }
            }
          },
          { $project: { client_info: 0 } }
        ])
        .toArray(),
      this.collection.countDocuments(filtre)
    ]);

    return {
      items: items as (Avis & { client?: { prenom: string; nom: string } })[],
      pagination: construirePagination(page, limit, total)
    };
  }

  async creer(avis: Avis): Promise<Avis> {
    await this.collection.insertOne(avis);
    return avis;
  }

  async doublonExistant(clientId: string, produitId: ObjectId, commandeId: ObjectId) {
    return this.collection.findOne({ client_id: clientId, produit_id: produitId, commande_id: commandeId });
  }

  /**
   * Recalcule la dénormalisation `evaluation` du produit à partir des avis réels.
   * Source de vérité : collection `avis`.
   */
  async mettreAJourEvaluationProduit(produitId: ObjectId): Promise<{ moyenne: number; nb_avis: number }> {
    const stats = await this.collection
      .aggregate([
        { $match: { produit_id: produitId, "moderation.masque": { $ne: true } } },
        { $group: { _id: null, moyenne: { $avg: "$note" }, nb_avis: { $sum: 1 } } }
      ])
      .toArray();

    const moyenne = Math.round((stats[0]?.moyenne ?? 0) * 100) / 100;
    const nbAvis = stats[0]?.nb_avis ?? 0;

    await DatabaseSingleton.getInstance()
      .collection("produits")
      .updateOne({ _id: produitId }, { $set: { evaluation: { moyenne, nb_avis: nbAvis } } });

    return { moyenne, nb_avis: nbAvis };
  }

  /** Derniers avis enrichis pour la page d'accueil. */
  async derniers(limit = 6) {
    return this.collection
      .aggregate([
        { $match: { "moderation.masque": { $ne: true } } },
        { $sort: { date: -1 } },
        { $limit: limit },
        {
          $lookup: {
            from: "clients",
            localField: "client_id",
            foreignField: "_id",
            as: "client_info"
          }
        },
        {
          $lookup: {
            from: "produits",
            localField: "produit_id",
            foreignField: "_id",
            as: "produit_info"
          }
        },
        {
          $addFields: {
            client: {
              $let: {
                vars: { c: { $first: "$client_info" } },
                in: { prenom: "$$c.prenom", nom: "$$c.nom" }
              }
            },
            produit: {
              $let: {
                vars: { p: { $first: "$produit_info" } },
                in: { _id: "$$p._id", nom: "$$p.nom", categorie: "$$p.categorie" }
              }
            }
          }
        },
        { $project: { client_info: 0, produit_info: 0 } }
      ])
      .toArray();
  }

  async compterParProduit(produitId: ObjectId): Promise<number> {
    return this.collection.countDocuments({ produit_id: produitId });
  }
}
