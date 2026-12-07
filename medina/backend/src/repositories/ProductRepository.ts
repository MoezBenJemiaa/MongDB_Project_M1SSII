import { Filter, ObjectId, Sort } from "mongodb";
import { DatabaseSingleton } from "../patterns/DatabaseSingleton";
import { Produit, ResultatPagine } from "../types/models";
import { ProductQuery, ProductSearchQuery } from "../validators/schemas";
import { construirePagination } from "../utils/pagination";
import { regexExacteInsensible } from "../utils/regex";

/** Filtre Mongo construit uniquement à partir de champs validés. */
const construireFiltre = (query: Partial<ProductQuery>): Filter<Produit> => {
  const filtre: Filter<Produit> = {};

  // Par défaut le catalogue public n'expose que les produits actifs.
  filtre.actif = query.actif === undefined ? true : query.actif;

  if (query.categorie) filtre.categorie = regexExacteInsensible(query.categorie);
  if (query.sous_categorie) {
    filtre.sous_categorie = regexExacteInsensible(query.sous_categorie);
  }
  if (query.tag) filtre.tags = query.tag;
  if (query.stock === true) filtre.stock = { $gt: 0 };
  if (query.stock === false) filtre.stock = { $lte: 0 };

  if (query.prix_min !== undefined || query.prix_max !== undefined) {
    filtre.prix = {};
    if (query.prix_min !== undefined) filtre.prix.$gte = query.prix_min;
    if (query.prix_max !== undefined) filtre.prix.$lte = query.prix_max;
  }

  if (query.promotion === true) {
    filtre.promotion = { $exists: true };
    (filtre as Record<string, unknown>)["promotion.date_fin"] = { $gte: new Date() };
    (filtre as Record<string, unknown>)["promotion.pourcentage"] = { $gt: 0 };
  }

  return filtre;
};

const TRI: Record<string, Sort> = {
  prix_asc: { prix: 1 },
  prix_desc: { prix: -1 },
  date_desc: { date_ajout: -1 },
  date_asc: { date_ajout: 1 },
  popularite: { "evaluation.nb_avis": -1, "evaluation.moyenne": -1 },
  note_desc: { "evaluation.moyenne": -1, "evaluation.nb_avis": -1 },
  nom_asc: { nom: 1 }
};

export class ProductRepository {
  private get collection() {
    return DatabaseSingleton.getInstance().collection<Produit>("produits");
  }

  async lister(query: ProductQuery): Promise<ResultatPagine<Produit>> {
    const filtre = construireFiltre(query);
    const tri = TRI[query.tri] ?? TRI.date_desc;
    const skip = (query.page - 1) * query.limit;

    const [items, total] = await Promise.all([
      this.collection.find(filtre).sort(tri).skip(skip).limit(query.limit).toArray(),
      this.collection.countDocuments(filtre)
    ]);

    return { items, pagination: construirePagination(query.page, query.limit, total) };
  }

  /** Recherche plein texte via l'index `produits_text` (créé par createIndexes.ts). */
  async rechercher(query: ProductSearchQuery): Promise<ResultatPagine<Produit> & { score?: number }> {
    const base = construireFiltre(query);
    const filtre = { ...base, $text: { $search: query.q } } as Filter<Produit>;
    const skip = (query.page - 1) * query.limit;

    const [items, total] = await Promise.all([
      this.collection
        .find(filtre, { projection: { score: { $meta: "textScore" } } })
        .sort({ score: { $meta: "textScore" }, "evaluation.moyenne": -1 })
        .skip(skip)
        .limit(query.limit)
        .toArray(),
      this.collection.countDocuments(filtre)
    ]);

    return { items, pagination: construirePagination(query.page, query.limit, total) };
  }

  async parId(id: ObjectId): Promise<Produit | null> {
    return this.collection.findOne({ _id: id });
  }

  async plusieursParIds(ids: ObjectId[]): Promise<Produit[]> {
    if (ids.length === 0) return [];
    return this.collection.find({ _id: { $in: ids } }).toArray();
  }

  async parVendeur(vendeurId: string, page = 1, limit = 12) {
    const filtre = { vendeur_id: vendeurId, actif: true };
    const [items, total] = await Promise.all([
      this.collection
        .find(filtre)
        .sort({ date_ajout: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .toArray(),
      this.collection.countDocuments(filtre)
    ]);
    return { items, pagination: construirePagination(page, limit, total) };
  }

  async meilleuresVentes(limit = 10) {
    return DatabaseSingleton.getInstance()
      .collection("commandes")
      .aggregate([
        { $match: { statut: "livree" } },
        { $unwind: "$lignes" },
        {
          $group: {
            _id: "$lignes.produit_id",
            nom: { $first: "$lignes.nom" },
            sku: { $first: "$lignes.sku" },
            categorie: { $first: "$lignes.categorie" },
            quantite_vendue: { $sum: "$lignes.quantite" },
            chiffre_affaires: {
              $sum: { $multiply: ["$lignes.quantite", "$lignes.prix_unitaire"] }
            }
          }
        },
        { $sort: { quantite_vendue: -1 } },
        { $limit: limit },
        {
          $lookup: {
            from: "produits",
            let: { pid: "$_id" },
            pipeline: [
              {
                $match: {
                  $expr: {
                    $eq: [
                      "$_id",
                      {
                        $convert: {
                          input: "$$pid",
                          to: "objectId",
                          onError: null,
                          onNull: null
                        }
                      }
                    ]
                  }
                }
              },
              { $project: { nom: 1, prix: 1, images: 1, evaluation: 1, stock: 1, actif: 1 } }
            ],
            as: "produit"
          }
        },
        { $unwind: { path: "$produit", preserveNullAndEmptyArrays: true } }
      ])
      .toArray();
  }

  /** Métadonnées pour alimenter les filtres du catalogue. */
  async metadata() {
    const [categories, sousCategories, tags, prix, stock] = await Promise.all([
      this.collection
        .aggregate([
          { $match: { actif: true } },
          { $group: { _id: "$categorie", nombre: { $sum: 1 } } },
          { $sort: { _id: 1 } }
        ])
        .toArray(),
      this.collection
        .aggregate([
          { $match: { actif: true } },
          {
            $group: {
              _id: { categorie: "$categorie", sous_categorie: "$sous_categorie" },
              nombre: { $sum: 1 }
            }
          },
          { $sort: { "_id.categorie": 1, "_id.sous_categorie": 1 } }
        ])
        .toArray(),
      this.collection.distinct("tags", { actif: true }),
      this.collection
        .aggregate([
          { $match: { actif: true } },
          { $group: { _id: null, min: { $min: "$prix" }, max: { $max: "$prix" } } }
        ])
        .toArray(),
      this.collection.countDocuments({ actif: true, stock: { $gt: 0 } })
    ]);

    return {
      categories,
      sous_categories: sousCategories,
      tags: (tags as string[]).sort((a, b) => a.localeCompare(b, "fr")),
      prix: prix[0] ?? { min: 0, max: 0 },
      produits_en_stock: stock
    };
  }

  async compterActifs(): Promise<number> {
    return this.collection.countDocuments({ actif: true });
  }
}
