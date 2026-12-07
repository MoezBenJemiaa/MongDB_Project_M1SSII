import { Filter, ObjectId } from "mongodb";
import { DatabaseSingleton } from "../../patterns/DatabaseSingleton";
import { ReviewRepository } from "../../repositories/ReviewRepository";
import { Avis } from "../../types/models";
import { ApiError } from "../../utils/ApiError";
import { construirePagination } from "../../utils/pagination";
import { echapperRegex } from "../../utils/regex";

type AvisModere = Avis & { moderation?: { masque: boolean; motif?: string; date: Date; par: string } };

/**
 * Modération des avis. Après chaque masquage, réaffichage ou suppression,
 * l'évaluation dénormalisée du produit est recalculée depuis la collection
 * `avis` (avis visibles uniquement) pour rester cohérente.
 */
export class AdminReviewService {
  private readonly repo = new ReviewRepository();

  private get avis() {
    return DatabaseSingleton.getInstance().collection<AvisModere>("avis");
  }

  async lister(f: { q?: string; note?: number; masque?: boolean; produit_id?: string; page: number; limit: number }) {
    const filtre: Filter<AvisModere> = {};
    if (f.note) filtre.note = f.note;
    if (f.masque === true) filtre["moderation.masque"] = true;
    if (f.masque === false) filtre["moderation.masque"] = { $ne: true };
    if (f.produit_id) filtre.produit_id = new ObjectId(f.produit_id);
    if (f.q) {
      const motif = new RegExp(echapperRegex(f.q), "i");
      filtre.$or = [{ titre: motif }, { commentaire: motif }, { client_id: motif }];
    }
    const [items, total] = await Promise.all([
      this.avis
        .aggregate([
          { $match: filtre },
          { $sort: { date: -1 } },
          { $skip: (f.page - 1) * f.limit },
          { $limit: f.limit },
          {
            $lookup: {
              from: "produits",
              localField: "produit_id",
              foreignField: "_id",
              pipeline: [{ $project: { nom: 1, categorie: 1, images: { $slice: ["$images", 1] }, evaluation: 1 } }],
              as: "produit"
            }
          },
          {
            $lookup: {
              from: "clients",
              localField: "client_id",
              foreignField: "_id",
              pipeline: [{ $project: { prenom: 1, nom: 1, email: 1 } }],
              as: "client"
            }
          },
          { $addFields: { produit: { $first: "$produit" }, client: { $first: "$client" } } }
        ])
        .toArray(),
      this.avis.countDocuments(filtre)
    ]);
    return { items, pagination: construirePagination(f.page, f.limit, total) };
  }

  async moderer(id: ObjectId, masque: boolean, motif: string | undefined, adminEmail: string) {
    const avis = await this.avis.findOne({ _id: id });
    if (!avis) throw ApiError.notFound("Avis introuvable");
    if (masque) {
      await this.avis.updateOne(
        { _id: id },
        { $set: { moderation: { masque: true, ...(motif ? { motif } : {}), date: new Date(), par: adminEmail } } }
      );
    } else {
      await this.avis.updateOne({ _id: id }, { $unset: { moderation: "" } });
    }
    const evaluation = await this.repo.mettreAJourEvaluationProduit(avis.produit_id);
    return { avis, evaluation };
  }

  async supprimer(id: ObjectId) {
    const avis = await this.avis.findOne({ _id: id });
    if (!avis) throw ApiError.notFound("Avis introuvable");
    await this.avis.deleteOne({ _id: id });
    const evaluation = await this.repo.mettreAJourEvaluationProduit(avis.produit_id);
    return { avis, evaluation };
  }
}
