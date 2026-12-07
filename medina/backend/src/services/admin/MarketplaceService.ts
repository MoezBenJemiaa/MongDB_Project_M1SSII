import { Document, Filter, ObjectId } from "mongodb";
import { DatabaseSingleton } from "../../patterns/DatabaseSingleton";
import { Produit } from "../../types/models";
import { ApiError } from "../../utils/ApiError";

export interface ConfigurationMarketplace {
  _id: "marketplace";
  produits_vedettes: string[];
  boutiques_vedettes: string[];
  bandeau?: string;
  frais_livraison_affiches?: number;
  maj_le?: Date;
  maj_par?: string;
}

/**
 * Catégories, sous-catégories, tags, promotions et configuration de la vitrine.
 * Le modèle existant ne contient pas de collection « catégories » : elles sont
 * dérivées des produits. Renommer une catégorie met donc à jour les produits
 * (et les catégories des vendeurs) sans changer la structure des documents.
 */
export class MarketplaceService {
  private get db() {
    return DatabaseSingleton.getInstance().getDb();
  }

  private get produits() {
    return this.db.collection<Produit>("produits");
  }

  async arbreCategories() {
    return this.produits
      .aggregate([
        {
          $group: {
            _id: { categorie: "$categorie", sous_categorie: "$sous_categorie" },
            produits: { $sum: 1 },
            actifs: { $sum: { $cond: ["$actif", 1, 0] } },
            prix_moyen: { $avg: "$prix" }
          }
        },
        { $sort: { "_id.sous_categorie": 1 } },
        {
          $group: {
            _id: "$_id.categorie",
            produits: { $sum: "$produits" },
            actifs: { $sum: "$actifs" },
            sous_categories: {
              $push: { nom: "$_id.sous_categorie", produits: "$produits", actifs: "$actifs", prix_moyen: { $round: ["$prix_moyen", 2] } }
            }
          }
        },
        { $sort: { _id: 1 } }
      ])
      .toArray();
  }

  async renommerCategorie(ancien: string, nouveau: string) {
    const r = await this.produits.updateMany({ categorie: ancien }, { $set: { categorie: nouveau } });
    if (r.matchedCount === 0) throw ApiError.notFound("Catégorie introuvable");
    // Vendeurs : remplace l'ancienne catégorie sans créer de doublon.
    const v = await this.db.collection("vendeurs").updateMany({ categories: ancien }, [
      {
        $set: {
          categories: {
            $setUnion: [{ $filter: { input: "$categories", cond: { $ne: ["$$this", ancien] } } }, [nouveau]]
          }
        }
      }
    ]);
    return { produits_modifies: r.modifiedCount, vendeurs_modifies: v.modifiedCount };
  }

  async renommerSousCategorie(categorie: string, ancien: string, nouveau: string) {
    const r = await this.produits.updateMany({ categorie, sous_categorie: ancien }, { $set: { sous_categorie: nouveau } });
    if (r.matchedCount === 0) throw ApiError.notFound("Sous-catégorie introuvable");
    return { produits_modifies: r.modifiedCount };
  }

  async tags() {
    return this.produits
      .aggregate([
        { $unwind: "$tags" },
        { $group: { _id: "$tags", produits: { $sum: 1 }, actifs: { $sum: { $cond: ["$actif", 1, 0] } } } },
        { $sort: { produits: -1, _id: 1 } }
      ])
      .toArray();
  }

  async renommerTag(ancien: string, nouveau: string) {
    const r = await this.produits.updateMany({ tags: ancien }, [
      { $set: { tags: { $setUnion: [{ $filter: { input: "$tags", cond: { $ne: ["$$this", ancien] } } }, [nouveau]] } } }
    ]);
    if (r.matchedCount === 0) throw ApiError.notFound("Tag introuvable");
    return { produits_modifies: r.modifiedCount };
  }

  async supprimerTag(tag: string) {
    const r = await this.produits.updateMany({ tags: tag }, { $pull: { tags: tag } });
    return { produits_modifies: r.modifiedCount };
  }

  async promotions() {
    const maintenant = new Date();
    const [actives, expirees, parCategorie] = await Promise.all([
      this.produits.countDocuments({ "promotion.date_fin": { $gte: maintenant } }),
      this.produits.countDocuments({ "promotion.date_fin": { $lt: maintenant } }),
      this.produits
        .aggregate([
          { $match: { promotion: { $exists: true } } },
          {
            $group: {
              _id: "$categorie",
              actives: { $sum: { $cond: [{ $gte: ["$promotion.date_fin", maintenant] }, 1, 0] } },
              expirees: { $sum: { $cond: [{ $lt: ["$promotion.date_fin", maintenant] }, 1, 0] } },
              remise_moyenne: { $avg: "$promotion.pourcentage" }
            }
          },
          { $sort: { _id: 1 } }
        ])
        .toArray()
    ]);
    return { actives, expirees, par_categorie: parCategorie };
  }

  /** Applique ou retire une promotion sur un ensemble de produits ciblé. */
  async promotionEnMasse(cible: {
    categorie?: string;
    sous_categorie?: string;
    vendeur_id?: string;
    produit_ids?: string[];
    promotion: { pourcentage: number; date_fin: Date } | null;
  }) {
    const filtre: Filter<Produit> = {};
    if (cible.categorie) filtre.categorie = cible.categorie;
    if (cible.sous_categorie) filtre.sous_categorie = cible.sous_categorie;
    if (cible.vendeur_id) filtre.vendeur_id = cible.vendeur_id;
    if (cible.produit_ids?.length) filtre._id = { $in: cible.produit_ids.map((id) => new ObjectId(id)) };
    if (Object.keys(filtre).length === 0) throw ApiError.badRequest("Précisez au moins une cible (catégorie, vendeur ou produits).");
    if (cible.promotion && cible.promotion.date_fin.getTime() <= Date.now()) {
      throw ApiError.badRequest("La date de fin de promotion doit être dans le futur.");
    }
    const r = cible.promotion
      ? await this.produits.updateMany(filtre, { $set: { promotion: cible.promotion } })
      : await this.produits.updateMany(filtre, { $unset: { promotion: "" } });
    return { produits_cibles: r.matchedCount, produits_modifies: r.modifiedCount };
  }

  async configuration(): Promise<ConfigurationMarketplace> {
    const doc = await this.db.collection<ConfigurationMarketplace>("configuration").findOne({ _id: "marketplace" });
    return doc ?? { _id: "marketplace", produits_vedettes: [], boutiques_vedettes: [] };
  }

  async majConfiguration(champs: Partial<ConfigurationMarketplace>, adminEmail: string) {
    if (champs.produits_vedettes?.length) {
      const n = await this.produits.countDocuments({ _id: { $in: champs.produits_vedettes.map((id) => new ObjectId(id)) } });
      if (n !== champs.produits_vedettes.length) throw ApiError.badRequest("Un des produits vedettes n'existe pas.");
    }
    if (champs.boutiques_vedettes?.length) {
      const n = await this.db.collection("vendeurs").countDocuments({ _id: { $in: champs.boutiques_vedettes } } as unknown as Filter<Document>);
      if (n !== champs.boutiques_vedettes.length) throw ApiError.badRequest("Une des boutiques vedettes n'existe pas.");
    }
    const avant = await this.configuration();
    await this.db
      .collection<ConfigurationMarketplace>("configuration")
      .updateOne({ _id: "marketplace" }, { $set: { ...champs, maj_le: new Date(), maj_par: adminEmail } }, { upsert: true });
    return { avant, apres: await this.configuration() };
  }

  /**
   * Vitrine publique de l'accueil : produits et boutiques mis en avant par
   * l'administration ; à défaut, les produits les mieux notés et les boutiques certifiées.
   */
  async vitrine() {
    const config = await this.configuration();
    const ids = config.produits_vedettes.map((id) => new ObjectId(id));
    let produits = ids.length ? await this.produits.find({ _id: { $in: ids }, actif: true }).toArray() : [];
    if (produits.length < 4) {
      const complement = await this.produits
        .find({
          actif: true,
          stock: { $gt: 0 },
          "evaluation.nb_avis": { $gte: 5 },
          images: { $regex: /^\/images\// },
          _id: { $nin: produits.map((p) => p._id) }
        })
        .sort({ "evaluation.moyenne": -1, "evaluation.nb_avis": -1 })
        .limit(8 - produits.length)
        .toArray();
      produits = [...produits, ...complement];
      if (produits.length < 4) {
        // Avant la migration des images : même critère, sans exiger de photo locale.
        const secours = await this.produits
          .find({ actif: true, stock: { $gt: 0 }, _id: { $nin: produits.map((p) => p._id) } })
          .sort({ "evaluation.moyenne": -1, "evaluation.nb_avis": -1 })
          .limit(8 - produits.length)
          .toArray();
        produits = [...produits, ...secours];
      }
    } else {
      // Ordre choisi par l'administrateur.
      produits.sort((a, b) => config.produits_vedettes.indexOf(String(a._id)) - config.produits_vedettes.indexOf(String(b._id)));
    }

    const vendeurs = this.db.collection("vendeurs");
    let boutiques = config.boutiques_vedettes.length
      ? await vendeurs.find({ _id: { $in: config.boutiques_vedettes }, actif: { $ne: false } } as unknown as Filter<Document>).toArray()
      : [];
    if (boutiques.length < 3) {
      const complement = await vendeurs
        .find({ certifie: true, actif: { $ne: false }, _id: { $nin: boutiques.map((b) => b._id) } } as unknown as Filter<Document>)
        .sort({ date_inscription: 1 })
        .limit(6 - boutiques.length)
        .toArray();
      boutiques = [...boutiques, ...complement];
    }
    return {
      produits,
      boutiques,
      chiffres: await this.chiffresPublics(),
      bandeau: config.bandeau ?? null,
      frais_livraison_affiches: config.frais_livraison_affiches ?? null
    };
  }

  /** Chiffres publics de l'accueil (agrégats non sensibles, sans chiffre d'affaires). */
  async chiffresPublics() {
    const [produitsActifs, boutiques, villes, notes] = await Promise.all([
      this.produits.countDocuments({ actif: true }),
      this.db.collection("vendeurs").countDocuments({ actif: { $ne: false } }),
      this.db.collection("vendeurs").distinct("adresse.ville", { actif: { $ne: false } }),
      this.db
        .collection("avis")
        .aggregate([{ $match: { "moderation.masque": { $ne: true } } }, { $group: { _id: null, moyenne: { $avg: "$note" }, total: { $sum: 1 } } }])
        .toArray()
    ]);
    return {
      produits_actifs: produitsActifs,
      boutiques,
      villes: villes.length,
      note_moyenne: Math.round((notes[0]?.moyenne ?? 0) * 100) / 100,
      avis_total: notes[0]?.total ?? 0
    };
  }
}
