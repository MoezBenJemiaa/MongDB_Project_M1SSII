import { DatabaseSingleton } from "../patterns/DatabaseSingleton";

export class DashboardRepository {
  private get db() {
    return DatabaseSingleton.getInstance().getDb();
  }

  async vueEnsemble() {
    const [produits, produitsActifs, clients, commandes, avis, vendeurs, ca, panier, notes] =
      await Promise.all([
        this.db.collection("produits").countDocuments(),
        this.db.collection("produits").countDocuments({ actif: true }),
        this.db.collection("clients").countDocuments(),
        this.db.collection("commandes").countDocuments(),
        this.db.collection("avis").countDocuments(),
        this.db.collection("vendeurs").countDocuments(),
        this.db
          .collection("commandes")
          .aggregate([
            { $match: { statut: "livree" } },
            {
              $group: {
                _id: null,
                chiffre_affaires: { $sum: "$montant_total" },
                commandes: { $sum: 1 }
              }
            }
          ])
          .toArray(),
        this.db
          .collection("commandes")
          .aggregate([
            { $match: { statut: "livree" } },
            { $project: { panier: { $divide: ["$montant_total", 1] } } },
            { $group: { _id: null, moyenne: { $avg: "$panier" } } }
          ])
          .toArray(),
        this.db
          .collection("avis")
          .aggregate([{ $group: { _id: null, moyenne: { $avg: "$note" } } }])
          .toArray()
      ]);

    const enAttente = await this.db
      .collection("commandes")
      .countDocuments({ statut: "en_attente" });

    return {
      produits_total: produits,
      produits_actifs: produitsActifs,
      clients_total: clients,
      commandes_total: commandes,
      commandes_livrees: ca[0]?.commandes ?? 0,
      commandes_en_attente: enAttente,
      vendeurs_total: vendeurs,
      avis_total: avis,
      chiffre_affaires_total: Math.round((ca[0]?.chiffre_affaires ?? 0) * 1000) / 1000,
      panier_moyen: Math.round((panier[0]?.moyenne ?? 0) * 1000) / 1000,
      note_moyenne: Math.round((notes[0]?.moyenne ?? 0) * 100) / 100
    };
  }

  async chiffreAffairesMensuel(annee: number) {
    const debut = new Date(Date.UTC(annee, 0, 1));
    const fin = new Date(Date.UTC(annee + 1, 0, 1));

    return this.db
      .collection("commandes")
      .aggregate([
        { $match: { statut: "livree", date_commande: { $gte: debut, $lt: fin } } },
        {
          $group: {
            _id: { mois: { $month: "$date_commande" } },
            chiffre_affaires: { $sum: "$montant_total" },
            commandes: { $sum: 1 },
            panier_moyen: { $avg: "$montant_total" }
          }
        },
        { $sort: { "_id.mois": 1 } },
        {
          $project: {
            _id: 0,
            mois: "$_id.mois",
            chiffre_affaires: { $round: ["$chiffre_affaires", 3] },
            commandes: 1,
            panier_moyen: { $round: ["$panier_moyen", 3] }
          }
        }
      ])
      .toArray();
  }

  async meilleursProduits(limit = 10) {
    return this.db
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
                      { $convert: { input: "$$pid", to: "objectId", onError: null, onNull: null } }
                    ]
                  }
                }
              },
              { $project: { nom: 1, prix: 1, images: 1, evaluation: 1, stock: 1, actif: 1 } }
            ],
            as: "produit"
          }
        },
        { $unwind: { path: "$produit", preserveNullAndEmptyArrays: true } },
        {
          $project: {
            _id: 0,
            produit_id: "$_id",
            nom: { $ifNull: ["$produit.nom", "$nom"] },
            sku: 1,
            categorie: 1,
            quantite_vendue: 1,
            chiffre_affaires: { $round: ["$chiffre_affaires", 3] },
            prix: "$produit.prix",
            images: "$produit.images",
            evaluation: "$produit.evaluation",
            stock: "$produit.stock"
          }
        }
      ])
      .toArray();
  }

  async meilleursVendeurs(limit = 5) {
    return this.db
      .collection("commandes")
      .aggregate([
        { $match: { statut: "livree" } },
        { $unwind: "$lignes" },
        {
          $group: {
            _id: "$lignes.vendeur_id",
            chiffre_affaires: {
              $sum: { $multiply: ["$lignes.quantite", "$lignes.prix_unitaire"] }
            },
            quantite_vendue: { $sum: "$lignes.quantite" },
            commandes: { $addToSet: "$_id" }
          }
        },
        {
          $lookup: {
            from: "vendeurs",
            localField: "_id",
            foreignField: "_id",
            as: "vendeur"
          }
        },
        { $unwind: { path: "$vendeur", preserveNullAndEmptyArrays: true } },
        {
          $project: {
            _id: 0,
            vendeur_id: "$_id",
            nom_boutique: { $ifNull: ["$vendeur.nom_boutique", "$_id"] },
            certifie: { $ifNull: ["$vendeur.certifie", false] },
            categories: { $ifNull: ["$vendeur.categories", []] },
            taux_commission: { $ifNull: ["$vendeur.taux_commission", 0] },
            chiffre_affaires: { $round: ["$chiffre_affaires", 3] },
            commission: {
              $round: [
                { $multiply: ["$chiffre_affaires", { $ifNull: ["$vendeur.taux_commission", 0] }] },
                3
              ]
            },
            quantite_vendue: 1,
            nombre_commandes: { $size: "$commandes" }
          }
        },
        { $sort: { chiffre_affaires: -1 } },
        { $limit: limit }
      ])
      .toArray();
  }

  async statistiquesAvis() {
    const [global, distribution, parCategorie, derniers] = await Promise.all([
      this.db
        .collection("avis")
        .aggregate([
          {
            $group: {
              _id: null,
              note_moyenne: { $avg: "$note" },
              total_avis: { $sum: 1 },
              avis_verifies: { $sum: { $cond: ["$achat_verifie", 1, 0] } }
            }
          }
        ])
        .toArray(),
      this.db
        .collection("avis")
        .aggregate([
          { $group: { _id: "$note", nombre: { $sum: 1 } } },
          { $sort: { _id: -1 } }
        ])
        .toArray(),
      this.db
        .collection("avis")
        .aggregate([
          {
            $lookup: {
              from: "produits",
              localField: "produit_id",
              foreignField: "_id",
              as: "produit"
            }
          },
          { $unwind: "$produit" },
          {
            $group: {
              _id: "$produit.categorie",
              note_moyenne: { $avg: "$note" },
              total_avis: { $sum: 1 }
            }
          },
          { $sort: { note_moyenne: -1 } },
          { $project: { _id: 0, categorie: "$_id", note_moyenne: { $round: ["$note_moyenne", 2] }, total_avis: 1 } }
        ])
        .toArray(),
      this.db
        .collection("avis")
        .aggregate([
          { $sort: { date: -1 } },
          { $limit: 8 },
          {
            $lookup: {
              from: "clients",
              localField: "client_id",
              foreignField: "_id",
              as: "client"
            }
          },
          {
            $lookup: {
              from: "produits",
              localField: "produit_id",
              foreignField: "_id",
              as: "produit"
            }
          },
          {
            $project: {
              note: 1,
              titre: 1,
              commentaire: 1,
              date: 1,
              achat_verifie: 1,
              client: {
                $let: {
                  vars: { c: { $first: "$client" } },
                  in: { prenom: "$$c.prenom", nom: "$$c.nom" }
                }
              },
              produit: {
                $let: {
                  vars: { p: { $first: "$produit" } },
                  in: { _id: "$$p._id", nom: "$$p.nom" }
                }
              }
            }
          }
        ])
        .toArray()
    ]);

    return {
      global: {
        note_moyenne: Math.round((global[0]?.note_moyenne ?? 0) * 100) / 100,
        total_avis: global[0]?.total_avis ?? 0,
        avis_verifies: global[0]?.avis_verifies ?? 0
      },
      distribution: distribution.map((d) => ({ note: d._id, nombre: d.nombre })),
      par_categorie: parCategorie,
      derniers_avis: derniers
    };
  }

  async statistiquesCommandes() {
    const [parStatut, parPaiement, recentes, parMois] = await Promise.all([
      this.db
        .collection("commandes")
        .aggregate([
          { $group: { _id: "$statut", nombre: { $sum: 1 }, montant: { $sum: "$montant_total" } } },
          { $sort: { nombre: -1 } },
          { $project: { _id: 0, statut: "$_id", nombre: 1, montant: { $round: ["$montant", 3] } } }
        ])
        .toArray(),
      this.db
        .collection("commandes")
        .aggregate([
          {
            $group: {
              _id: "$paiement.mode",
              nombre: { $sum: 1 },
              annulees: { $sum: { $cond: [{ $eq: ["$statut", "annulee"] }, 1, 0] } }
            }
          },
          {
            $project: {
              _id: 0,
              mode: "$_id",
              nombre: 1,
              annulees: 1,
              taux_annulation: {
                $round: [{ $multiply: [{ $divide: ["$annulees", "$nombre"] }, 100] }, 2]
              }
            }
          },
          { $sort: { nombre: -1 } }
        ])
        .toArray(),
      this.db
        .collection("commandes")
        .aggregate([
          { $sort: { date_commande: -1 } },
          { $limit: 8 },
          {
            $lookup: {
              from: "clients",
              localField: "client_id",
              foreignField: "_id",
              as: "client"
            }
          },
          {
            $project: {
              numero: 1,
              date_commande: 1,
              statut: 1,
              montant_total: 1,
              client_id: 1,
              client: {
                $let: {
                  vars: { c: { $first: "$client" } },
                  in: {
                    prenom: "$$c.prenom",
                    nom: "$$c.nom",
                    email: "$$c.email"
                  }
                }
              }
            }
          }
        ])
        .toArray(),
      this.db
        .collection("commandes")
        .aggregate([
          {
            $group: {
              _id: {
                annee: { $year: "$date_commande" },
                mois: { $month: "$date_commande" }
              },
              nombre: { $sum: 1 }
            }
          },
          { $sort: { "_id.annee": 1, "_id.mois": 1 } }
        ])
        .toArray()
    ]);

    return {
      par_statut: parStatut,
      par_paiement: parPaiement,
      recentes,
      par_mois: parMois.map((m) => ({
        annee: m._id.annee,
        mois: m._id.mois,
        nombre: m.nombre
      }))
    };
  }
}
