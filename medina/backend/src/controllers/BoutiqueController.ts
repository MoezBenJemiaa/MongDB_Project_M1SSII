import { Request, Response } from "express";
import { Document, Filter } from "mongodb";
import { DatabaseSingleton } from "../patterns/DatabaseSingleton";
import { echapperRegex } from "../utils/regex";

/**
 * Données de la carte des boutiques (/boutiques).
 * Les coordonnées proviennent exclusivement de MongoDB (`adresse.localisation`,
 * GeoJSON [longitude, latitude]). Une boutique sans coordonnées est renvoyée
 * avec `localisation: null` et n'est pas placée sur la carte.
 */
export class BoutiqueController {
  lister = async (req: Request, res: Response) => {
    const { ville, categorie, q, certifie } = req.query as { ville?: string; categorie?: string; q?: string; certifie?: boolean };
    const filtre: Filter<Document> = { actif: { $ne: false } };
    if (ville) filtre["adresse.ville"] = ville;
    if (categorie) filtre.categories = categorie;
    if (certifie !== undefined) filtre.certifie = certifie;
    if (q) filtre.nom_boutique = { $regex: echapperRegex(q), $options: "i" };

    const boutiques = await DatabaseSingleton.getInstance()
      .getDb()
      .collection("vendeurs")
      .aggregate([
        { $match: filtre },
        {
          $lookup: {
            from: "produits",
            let: { v: "$_id" },
            pipeline: [{ $match: { $expr: { $eq: ["$vendeur_id", "$$v"] }, actif: true } }, { $count: "n" }],
            as: "p"
          }
        },
        {
          $project: {
            nom_boutique: 1,
            categories: 1,
            certifie: 1,
            "contact.telephone": 1,
            adresse: { rue: 1, ville: 1, gouvernorat: 1, code_postal: 1 },
            localisation: {
              $cond: [
                { $eq: ["$adresse.localisation.type", "Point"] },
                {
                  latitude: { $arrayElemAt: ["$adresse.localisation.coordinates", 1] },
                  longitude: { $arrayElemAt: ["$adresse.localisation.coordinates", 0] },
                  source: { $ifNull: ["$adresse.localisation_source", "jeu_de_donnees_medina"] }
                },
                null
              ]
            },
            nombre_produits: { $ifNull: [{ $first: "$p.n" }, 0] }
          }
        },
        { $sort: { certifie: -1, nom_boutique: 1 } }
      ])
      .toArray();

    res.json({
      success: true,
      data: boutiques,
      meta: {
        total: boutiques.length,
        geolocalisees: boutiques.filter((b) => b.localisation).length
      }
    });
  };

  filtres = async (_req: Request, res: Response) => {
    const db = DatabaseSingleton.getInstance().getDb();
    const [villes, categories] = await Promise.all([
      db.collection("vendeurs").distinct("adresse.ville", { actif: { $ne: false } }),
      db.collection("vendeurs").distinct("categories", { actif: { $ne: false } })
    ]);
    res.json({
      success: true,
      data: {
        villes: (villes as string[]).sort((a, b) => a.localeCompare(b, "fr")),
        categories: (categories as string[]).sort((a, b) => a.localeCompare(b, "fr"))
      }
    });
  };
}
