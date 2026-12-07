import { Request, Response } from "express";
import { ObjectId } from "mongodb";
import { DatabaseSingleton } from "../patterns/DatabaseSingleton";
import { AdminSellerService } from "../services/admin/AdminSellerService";
import { FiltreGestionProduits, ProductManagementService } from "../services/ProductManagementService";
import { construirePagination } from "../utils/pagination";

/**
 * Espace vendeur : toutes les opérations sont limitées à la boutique du compte
 * connecté (`ref_id` lu en base). Un vendeur ne peut ni voir ni modifier
 * les produits ou commandes d'une autre boutique.
 */
export class SellerSpaceController {
  private readonly boutiques = new AdminSellerService();
  private readonly produits = new ProductManagementService();

  private vendeurId(req: Request) {
    return req.auth!.compte.ref_id!;
  }

  maBoutique = async (req: Request, res: Response) => {
    res.json({ success: true, data: await this.boutiques.detail(this.vendeurId(req)) });
  };

  modifierBoutique = async (req: Request, res: Response) => {
    const { apres } = await this.boutiques.modifier(this.vendeurId(req), req.body, true);
    res.json({ success: true, message: "Boutique mise à jour.", data: apres });
  };

  mesProduits = async (req: Request, res: Response) => {
    const r = await this.produits.lister(req.query as unknown as FiltreGestionProduits, this.vendeurId(req));
    res.json({ success: true, data: r.items, pagination: r.pagination });
  };

  detailProduit = async (req: Request, res: Response) => {
    res.json({ success: true, data: await this.produits.detail(new ObjectId(req.params.id), this.vendeurId(req)) });
  };

  creerProduit = async (req: Request, res: Response) => {
    const produit = await this.produits.creer({ ...req.body, vendeur_id: undefined }, this.vendeurId(req));
    res.status(201).json({ success: true, message: "Produit créé.", data: produit });
  };

  modifierProduit = async (req: Request, res: Response) => {
    const { apres } = await this.produits.modifier(new ObjectId(req.params.id), req.body, this.vendeurId(req));
    res.json({ success: true, message: "Produit mis à jour.", data: apres });
  };

  supprimerProduit = async (req: Request, res: Response) => {
    await this.produits.supprimer(new ObjectId(req.params.id), this.vendeurId(req));
    res.json({ success: true, message: "Produit supprimé." });
  };

  /** Commandes contenant au moins une ligne du vendeur ; seules SES lignes sont renvoyées. */
  mesCommandes = async (req: Request, res: Response) => {
    const id = this.vendeurId(req);
    const { page, limit, statut } = req.query as unknown as { page: number; limit: number; statut?: string };
    const filtre: Record<string, unknown> = { "lignes.vendeur_id": id };
    if (statut) filtre.statut = statut;
    const commandes = DatabaseSingleton.getInstance().getDb().collection("commandes");
    const [items, total] = await Promise.all([
      commandes
        .aggregate([
          { $match: filtre },
          { $sort: { date_commande: -1 } },
          { $skip: (page - 1) * limit },
          { $limit: limit },
          {
            $project: {
              numero: 1,
              date_commande: 1,
              statut: 1,
              historique_statuts: 1,
              "livraison.adresse.ville": 1,
              "livraison.transporteur": 1,
              lignes: { $filter: { input: "$lignes", cond: { $eq: ["$$this.vendeur_id", id] } } }
            }
          },
          {
            $addFields: {
              montant_vendeur: {
                $round: [{ $sum: { $map: { input: "$lignes", in: { $multiply: ["$$this.quantite", "$$this.prix_unitaire"] } } } }, 3]
              }
            }
          }
        ])
        .toArray(),
      commandes.countDocuments(filtre)
    ]);
    res.json({ success: true, data: items, pagination: construirePagination(page, limit, total) });
  };
}
