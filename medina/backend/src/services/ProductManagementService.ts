import { Document, Filter, ObjectId, Sort, UpdateFilter } from "mongodb";
import { DatabaseSingleton } from "../patterns/DatabaseSingleton";
import { Produit } from "../types/models";
import { ApiError } from "../utils/ApiError";
import { construirePagination } from "../utils/pagination";
import { echapperRegex } from "../utils/regex";
import { ProduitCreation, ProduitMaj } from "../validators/adminSchemas";

const TRIS: Record<string, Sort> = {
  date_desc: { date_ajout: -1 },
  prix_asc: { prix: 1 },
  prix_desc: { prix: -1 },
  stock_asc: { stock: 1 },
  nom_asc: { nom: 1 },
  note_desc: { "evaluation.moyenne": -1 }
};

export interface FiltreGestionProduits {
  q?: string;
  categorie?: string;
  vendeur_id?: string;
  actif?: boolean;
  stock?: "rupture" | "faible" | "disponible";
  promotion?: boolean;
  tri: string;
  page: number;
  limit: number;
}

/**
 * Gestion des produits partagée entre l'administration (tous les produits)
 * et l'espace vendeur (périmètre limité à `vendeur_id`).
 * La portée est imposée côté serveur par le paramètre `perimetreVendeur`.
 */
export class ProductManagementService {
  private get produits() {
    return DatabaseSingleton.getInstance().collection<Produit>("produits");
  }

  private get db() {
    return DatabaseSingleton.getInstance().getDb();
  }

  async lister(filtre: FiltreGestionProduits, perimetreVendeur?: string) {
    const mongo: Filter<Produit> = {};
    if (perimetreVendeur) mongo.vendeur_id = perimetreVendeur;
    else if (filtre.vendeur_id) mongo.vendeur_id = filtre.vendeur_id;
    if (filtre.categorie) mongo.categorie = filtre.categorie;
    if (filtre.actif !== undefined) mongo.actif = filtre.actif;
    if (filtre.stock === "rupture") mongo.stock = { $lte: 0 };
    if (filtre.stock === "faible") mongo.stock = { $gt: 0, $lte: 5 };
    if (filtre.stock === "disponible") mongo.stock = { $gt: 5 };
    if (filtre.promotion === true) mongo.promotion = { $exists: true };
    if (filtre.promotion === false) mongo.promotion = { $exists: false };
    if (filtre.q) {
      const motif = new RegExp(echapperRegex(filtre.q), "i");
      mongo.$or = [{ nom: motif }, { sku: motif }, { tags: motif }];
    }

    const [items, total] = await Promise.all([
      this.produits
        .find(mongo)
        .sort(TRIS[filtre.tri] ?? TRIS.date_desc)
        .skip((filtre.page - 1) * filtre.limit)
        .limit(filtre.limit)
        .toArray(),
      this.produits.countDocuments(mongo)
    ]);
    return { items, pagination: construirePagination(filtre.page, filtre.limit, total) };
  }

  async detail(id: ObjectId, perimetreVendeur?: string) {
    const produit = await this.produits.findOne({ _id: id, ...(perimetreVendeur ? { vendeur_id: perimetreVendeur } : {}) });
    if (!produit) throw ApiError.notFound("Produit introuvable");
    const [ventes, avis] = await Promise.all([
      this.db
        .collection("commandes")
        .aggregate([
          { $match: { "lignes.produit_id": id } },
          { $unwind: "$lignes" },
          { $match: { "lignes.produit_id": id } },
          {
            $group: {
              _id: null,
              commandes: { $sum: 1 },
              quantite: { $sum: "$lignes.quantite" },
              chiffre_affaires: { $sum: { $multiply: ["$lignes.quantite", "$lignes.prix_unitaire"] } }
            }
          }
        ])
        .toArray(),
      this.db.collection("avis").countDocuments({ produit_id: id })
    ]);
    return {
      produit,
      statistiques: {
        commandes: ventes[0]?.commandes ?? 0,
        quantite_vendue: ventes[0]?.quantite ?? 0,
        chiffre_affaires: Math.round((ventes[0]?.chiffre_affaires ?? 0) * 1000) / 1000,
        avis
      }
    };
  }

  /** SKU au format existant : préfixe catégorie + numéro global (ex. ART-00801). */
  private async genererSku(categorie: string): Promise<string> {
    const prefixe =
      categorie
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .replace(/[^A-Za-z]/g, "")
        .slice(0, 3)
        .toUpperCase()
        .padEnd(3, "X") || "PRD";
    const [max] = await this.produits
      .aggregate<{ n: number }>([
        { $project: { n: { $convert: { input: { $arrayElemAt: [{ $split: ["$sku", "-"] }, 1] }, to: "int", onError: 0, onNull: 0 } } } },
        { $group: { _id: null, n: { $max: "$n" } } }
      ])
      .toArray();
    return `${prefixe}-${String((max?.n ?? 0) + 1).padStart(5, "0")}`;
  }

  private normaliserVariantes(stock: number, variantes?: ProduitCreation["variantes"] | null) {
    if (!variantes || variantes.length === 0) return { stock, variantes: undefined };
    // Cohérence : le stock total d'un produit à variantes est la somme des variantes.
    return { stock: variantes.reduce((s, v) => s + v.stock, 0), variantes };
  }

  async creer(input: ProduitCreation, vendeurId: string) {
    const vendeur = await this.db.collection("vendeurs").findOne({ _id: vendeurId } as unknown as Filter<Document>);
    if (!vendeur) throw ApiError.badRequest("Vendeur inconnu");

    const { stock, variantes } = this.normaliserVariantes(input.stock, input.variantes);
    const produit: Produit = {
      _id: new ObjectId(),
      sku: await this.genererSku(input.categorie),
      nom: input.nom,
      description: input.description,
      categorie: input.categorie,
      sous_categorie: input.sous_categorie,
      prix: input.prix,
      stock,
      vendeur_id: vendeurId,
      tags: [...new Set(input.tags)],
      caracteristiques: input.caracteristiques,
      date_ajout: new Date(),
      actif: input.actif,
      ...(input.promotion ? { promotion: input.promotion } : {}),
      ...(variantes ? { variantes } : {}),
      ...(input.images?.length ? { images: input.images } : {}),
      evaluation: { moyenne: 0, nb_avis: 0 }
    };
    if (input.images_meta?.length) (produit as Produit & { images_meta?: unknown }).images_meta = input.images_meta;

    await this.produits.insertOne(produit);
    return produit;
  }

  async modifier(id: ObjectId, input: ProduitMaj, perimetreVendeur?: string) {
    const filtre: Filter<Produit> = { _id: id, ...(perimetreVendeur ? { vendeur_id: perimetreVendeur } : {}) };
    const avant = await this.produits.findOne(filtre);
    if (!avant) throw ApiError.notFound("Produit introuvable");

    if (perimetreVendeur && input.vendeur_id && input.vendeur_id !== perimetreVendeur) {
      throw ApiError.forbidden("Un vendeur ne peut pas réattribuer un produit.");
    }
    if (input.vendeur_id && input.vendeur_id !== avant.vendeur_id) {
      const existe = await this.db.collection("vendeurs").countDocuments({ _id: input.vendeur_id } as unknown as Filter<Document>);
      if (!existe) throw ApiError.badRequest("Vendeur inconnu");
    }

    const set: Record<string, unknown> = {};
    const unset: Record<string, ""> = {};
    const champsSimples = ["nom", "description", "categorie", "sous_categorie", "prix", "caracteristiques", "actif", "images", "images_meta", "vendeur_id"] as const;
    for (const champ of champsSimples) {
      if (input[champ] !== undefined) set[champ] = input[champ];
    }
    if (input.tags) set.tags = [...new Set(input.tags)];
    if (input.promotion === null) unset.promotion = "";
    else if (input.promotion) set.promotion = input.promotion;

    if (input.variantes === null) {
      unset.variantes = "";
      if (input.stock !== undefined) set.stock = input.stock;
    } else if (input.variantes) {
      const n = this.normaliserVariantes(input.stock ?? avant.stock, input.variantes);
      set.variantes = n.variantes;
      set.stock = n.stock;
    } else if (input.stock !== undefined) {
      if (avant.variantes?.length) {
        throw ApiError.badRequest("Ce produit a des variantes : modifiez le stock de chaque variante.");
      }
      set.stock = input.stock;
    }

    const update: UpdateFilter<Produit> = {};
    if (Object.keys(set).length) update.$set = set as Partial<Produit>;
    if (Object.keys(unset).length) update.$unset = unset as never;
    const apres = await this.produits.findOneAndUpdate(filtre, update as never, { returnDocument: "after" });
    return { avant, apres: apres! };
  }

  /**
   * Suppression définitive uniquement si le produit n'a jamais été commandé
   * ni évalué (préserve l'historique des commandes et la cohérence des avis).
   * Sinon : 409, la désactivation doit être utilisée.
   */
  async supprimer(id: ObjectId, perimetreVendeur?: string) {
    const produit = await this.produits.findOne({ _id: id, ...(perimetreVendeur ? { vendeur_id: perimetreVendeur } : {}) });
    if (!produit) throw ApiError.notFound("Produit introuvable");
    const [commandes, avis] = await Promise.all([
      this.db.collection("commandes").countDocuments({ "lignes.produit_id": id }, { limit: 1 }),
      this.db.collection("avis").countDocuments({ produit_id: id }, { limit: 1 })
    ]);
    if (commandes || avis) {
      throw ApiError.conflict(
        "Ce produit figure dans des commandes ou des avis : il ne peut pas être supprimé. Désactivez-le à la place.",
        { commandes: Boolean(commandes), avis: Boolean(avis) }
      );
    }
    await this.produits.deleteOne({ _id: id });
    return produit;
  }
}
