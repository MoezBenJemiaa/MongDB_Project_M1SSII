import { Filter } from "mongodb";
import { DatabaseSingleton } from "../patterns/DatabaseSingleton";
import { ResultatPagine, Vendeur } from "../types/models";
import { construirePagination } from "../utils/pagination";
import { regexExacteInsensible } from "../utils/regex";

interface FiltreVendeur {
  categorie?: string;
  certifie?: boolean;
  q?: string;
}

export class SellerRepository {
  private get collection() {
    return DatabaseSingleton.getInstance().collection<Vendeur>("vendeurs");
  }

  async lister(
    filtre: FiltreVendeur,
    page = 1,
    limit = 12
  ): Promise<ResultatPagine<Vendeur & { nombre_produits?: number }>> {
    // Les boutiques désactivées par l'administration n'apparaissent plus dans l'annuaire.
    const mongoFiltre: Filter<Vendeur> = { actif: { $ne: false } } as Filter<Vendeur>;
    if (filtre.categorie) mongoFiltre.categories = filtre.categorie;
    if (filtre.certifie !== undefined) mongoFiltre.certifie = filtre.certifie;
    if (filtre.q) {
      mongoFiltre.nom_boutique = {
        $regex: filtre.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        $options: "i"
      };
    }

    const [items, total] = await Promise.all([
      this.collection
        .aggregate([
          { $match: mongoFiltre },
          {
            $lookup: {
              from: "produits",
              let: { vendeurId: "$_id" },
              pipeline: [
                { $match: { $expr: { $eq: ["$vendeur_id", "$$vendeurId"] }, actif: true } },
                { $count: "total" }
              ],
              as: "produits_info"
            }
          },
          {
            $addFields: {
              nombre_produits: { $ifNull: [{ $first: "$produits_info.total" }, 0] }
            }
          },
          { $project: { produits_info: 0 } },
          { $sort: { certifie: -1, nom_boutique: 1 } },
          { $skip: (page - 1) * limit },
          { $limit: limit }
        ])
        .toArray(),
      this.collection.countDocuments(mongoFiltre)
    ]);

    return {
      items: items as (Vendeur & { nombre_produits: number })[],
      pagination: construirePagination(page, limit, total)
    };
  }

  async parId(id: string): Promise<Vendeur | null> {
    return this.collection.findOne({ _id: id });
  }

  async parIds(ids: string[]): Promise<Vendeur[]> {
    if (ids.length === 0) return [];
    return this.collection.find({ _id: { $in: ids } }).toArray();
  }

  async parNom(nom: string): Promise<Vendeur | null> {
    return this.collection.findOne({ nom_boutique: regexExacteInsensible(nom) });
  }

  async compter(): Promise<number> {
    return this.collection.countDocuments();
  }

  async categories(): Promise<string[]> {
    return (await this.collection.distinct("categories")) as string[];
  }
}
