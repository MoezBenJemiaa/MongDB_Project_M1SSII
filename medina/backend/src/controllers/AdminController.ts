import { Request, Response } from "express";
import { ObjectId } from "mongodb";
import { DatabaseSingleton } from "../patterns/DatabaseSingleton";
import { AdminCustomerService } from "../services/admin/AdminCustomerService";
import { AdminOrderService } from "../services/admin/AdminOrderService";
import { AdminReviewService } from "../services/admin/AdminReviewService";
import { AdminSellerService } from "../services/admin/AdminSellerService";
import { MarketplaceService } from "../services/admin/MarketplaceService";
import { AuditService, difference } from "../services/AuditService";
import { DashboardService } from "../services/DashboardService";
import { FiltreGestionProduits, ProductManagementService } from "../services/ProductManagementService";
import { ApiError } from "../utils/ApiError";

const q = <T>(req: Request) => req.query as unknown as T;
const oid = (id: string) => new ObjectId(id);

/**
 * Contrôleur d'administration. Toutes ses routes sont montées derrière
 * `exigerAdmin` (rôle vérifié en base). Chaque écriture est journalisée.
 */
export class AdminController {
  private readonly audit = new AuditService();
  private readonly clients = new AdminCustomerService();
  private readonly vendeurs = new AdminSellerService();
  private readonly produits = new ProductManagementService();
  private readonly commandes = new AdminOrderService();
  private readonly avis = new AdminReviewService();
  private readonly marketplace = new MarketplaceService();
  private readonly dashboard = new DashboardService();

  private journal(req: Request, action: string, type: string, id: string, resume: Record<string, unknown> = {}) {
    return this.audit.journaliser(req.auth!.compte, action, type, id, resume);
  }

  // ---------- Vue d'ensemble ----------
  vueEnsemble = async (_req: Request, res: Response) => {
    const db = DatabaseSingleton.getInstance().getDb();
    const [kpi, statuts, recentes, avisRecents] = await Promise.all([
      this.dashboard.vueEnsemble(),
      this.commandes.statistiquesStatuts(),
      db
        .collection("commandes")
        .aggregate([
          { $sort: { date_commande: -1 } },
          { $limit: 8 },
          { $lookup: { from: "clients", localField: "client_id", foreignField: "_id", pipeline: [{ $project: { prenom: 1, nom: 1 } }], as: "client" } },
          { $addFields: { client: { $first: "$client" } } },
          { $project: { numero: 1, date_commande: 1, statut: 1, montant_total: 1, client: 1, client_id: 1 } }
        ])
        .toArray(),
      db
        .collection("avis")
        .aggregate([
          { $sort: { date: -1 } },
          { $limit: 6 },
          { $lookup: { from: "produits", localField: "produit_id", foreignField: "_id", pipeline: [{ $project: { nom: 1 } }], as: "produit" } },
          { $lookup: { from: "clients", localField: "client_id", foreignField: "_id", pipeline: [{ $project: { prenom: 1, nom: 1 } }], as: "client" } },
          { $addFields: { produit: { $first: "$produit" }, client: { $first: "$client" } } }
        ])
        .toArray()
    ]);
    const annulees = statuts.find((s) => s._id === "annulee")?.n ?? 0;
    res.json({
      success: true,
      data: { kpi: { ...kpi, commandes_annulees: annulees }, commandes_par_statut: statuts, commandes_recentes: recentes, avis_recents: avisRecents }
    });
  };

  // ---------- Clients ----------
  listerClients = async (req: Request, res: Response) => {
    const r = await this.clients.lister(q(req));
    res.json({ success: true, data: r.items, pagination: r.pagination });
  };

  detailClient = async (req: Request, res: Response) => {
    res.json({ success: true, data: await this.clients.detail(req.params.id) });
  };

  modifierClient = async (req: Request, res: Response) => {
    const { avant, apres, actif } = await this.clients.modifier(req.params.id, req.body);
    await this.journal(req, "client.modifie", "client", req.params.id, {
      changements: difference(avant as unknown as Record<string, unknown>, (apres ?? {}) as unknown as Record<string, unknown>),
      ...(actif !== undefined ? { compte_actif: actif } : {})
    });
    res.json({ success: true, message: "Client mis à jour.", data: apres });
  };

  supprimerClient = async (req: Request, res: Response) => {
    const client = await this.clients.supprimer(req.params.id);
    await this.journal(req, "client.supprime", "client", req.params.id, { email: client.email, nom: `${client.prenom} ${client.nom}` });
    res.json({ success: true, message: "Client supprimé." });
  };

  reinitialiserClient = async (req: Request, res: Response) => {
    const r = await this.clients.reinitialiserMotDePasse("client", req.params.id);
    await this.journal(req, "client.mot_de_passe_reinitialise", "client", req.params.id, { email: r.email });
    res.json({ success: true, message: "Mot de passe temporaire généré. Il ne sera plus affiché.", data: r });
  };

  niveauxFidelite = async (_req: Request, res: Response) => {
    res.json({ success: true, data: await this.clients.niveauxFidelite() });
  };

  // ---------- Vendeurs ----------
  listerVendeurs = async (req: Request, res: Response) => {
    const r = await this.vendeurs.lister(q(req));
    res.json({ success: true, data: r.items, pagination: r.pagination });
  };

  detailVendeur = async (req: Request, res: Response) => {
    res.json({ success: true, data: await this.vendeurs.detail(req.params.id) });
  };

  creerVendeur = async (req: Request, res: Response) => {
    const r = await this.vendeurs.creer(req.body);
    await this.journal(req, "vendeur.cree", "vendeur", r.vendeur._id, { nom_boutique: r.vendeur.nom_boutique, email: r.vendeur.contact.email });
    res.status(201).json({ success: true, message: "Vendeur créé. Communiquez-lui le mot de passe temporaire.", data: r });
  };

  modifierVendeur = async (req: Request, res: Response) => {
    const { avant, apres } = await this.vendeurs.modifier(req.params.id, req.body);
    await this.journal(req, "vendeur.modifie", "vendeur", req.params.id, {
      changements: difference(avant as unknown as Record<string, unknown>, (apres ?? {}) as unknown as Record<string, unknown>)
    });
    res.json({ success: true, message: "Vendeur mis à jour.", data: apres });
  };

  supprimerVendeur = async (req: Request, res: Response) => {
    const v = await this.vendeurs.supprimer(req.params.id);
    await this.journal(req, "vendeur.supprime", "vendeur", req.params.id, { nom_boutique: v.nom_boutique });
    res.json({ success: true, message: "Vendeur supprimé." });
  };

  reinitialiserVendeur = async (req: Request, res: Response) => {
    const r = await this.clients.reinitialiserMotDePasse("vendeur", req.params.id);
    await this.journal(req, "vendeur.mot_de_passe_reinitialise", "vendeur", req.params.id, { email: r.email });
    res.json({ success: true, message: "Mot de passe temporaire généré. Il ne sera plus affiché.", data: r });
  };

  // ---------- Produits ----------
  listerProduits = async (req: Request, res: Response) => {
    const r = await this.produits.lister(q<FiltreGestionProduits>(req));
    res.json({ success: true, data: r.items, pagination: r.pagination });
  };

  detailProduit = async (req: Request, res: Response) => {
    res.json({ success: true, data: await this.produits.detail(oid(req.params.id)) });
  };

  creerProduit = async (req: Request, res: Response) => {
    if (!req.body.vendeur_id) throw ApiError.badRequest("vendeur_id est requis pour créer un produit.");
    const produit = await this.produits.creer(req.body, req.body.vendeur_id);
    await this.journal(req, "produit.cree", "produit", String(produit._id), { nom: produit.nom, sku: produit.sku, vendeur_id: produit.vendeur_id, prix: produit.prix });
    res.status(201).json({ success: true, message: "Produit créé.", data: produit });
  };

  modifierProduit = async (req: Request, res: Response) => {
    const { avant, apres } = await this.produits.modifier(oid(req.params.id), req.body);
    const changements = difference(avant as unknown as Record<string, unknown>, apres as unknown as Record<string, unknown>);
    const action =
      Object.keys(changements).length === 1 && changements.actif
        ? apres.actif
          ? "produit.active"
          : "produit.desactive"
        : changements.promotion
          ? "produit.promotion_modifiee"
          : "produit.modifie";
    await this.journal(req, action, "produit", req.params.id, { sku: avant.sku, changements });
    res.json({ success: true, message: "Produit mis à jour.", data: apres });
  };

  supprimerProduit = async (req: Request, res: Response) => {
    const p = await this.produits.supprimer(oid(req.params.id));
    await this.journal(req, "produit.supprime", "produit", req.params.id, { nom: p.nom, sku: p.sku });
    res.json({ success: true, message: "Produit supprimé." });
  };

  // ---------- Commandes ----------
  listerCommandes = async (req: Request, res: Response) => {
    const r = await this.commandes.lister(q(req));
    res.json({ success: true, data: r.items, pagination: r.pagination });
  };

  detailCommande = async (req: Request, res: Response) => {
    res.json({ success: true, data: await this.commandes.detail(oid(req.params.id)) });
  };

  changerStatutCommande = async (req: Request, res: Response) => {
    const { statut, commentaire, transporteur } = req.body;
    const r = await this.commandes.changerStatut(oid(req.params.id), statut, commentaire, transporteur, req.auth!.compte.email);
    await this.journal(req, statut === "annulee" ? "commande.annulee" : "commande.statut_modifie", "commande", req.params.id, {
      numero: r.commande.numero,
      avant: r.avant,
      apres: statut,
      ...(commentaire ? { commentaire } : {})
    });
    res.json({ success: true, message: "Statut mis à jour.", data: r.commande });
  };

  // ---------- Avis ----------
  listerAvis = async (req: Request, res: Response) => {
    const r = await this.avis.lister(q(req));
    res.json({ success: true, data: r.items, pagination: r.pagination });
  };

  modererAvis = async (req: Request, res: Response) => {
    const r = await this.avis.moderer(oid(req.params.id), req.body.masque, req.body.motif, req.auth!.compte.email);
    await this.journal(req, req.body.masque ? "avis.masque" : "avis.reaffiche", "avis", req.params.id, {
      produit_id: String(r.avis.produit_id),
      motif: req.body.motif,
      evaluation: r.evaluation
    });
    res.json({ success: true, message: req.body.masque ? "Avis masqué." : "Avis réaffiché.", data: r.evaluation });
  };

  supprimerAvis = async (req: Request, res: Response) => {
    const r = await this.avis.supprimer(oid(req.params.id));
    await this.journal(req, "avis.supprime", "avis", req.params.id, {
      produit_id: String(r.avis.produit_id),
      client_id: r.avis.client_id,
      note: r.avis.note,
      evaluation: r.evaluation
    });
    res.json({ success: true, message: "Avis supprimé.", data: r.evaluation });
  };

  // ---------- Catalogue & marketplace ----------
  categories = async (_req: Request, res: Response) => {
    res.json({ success: true, data: await this.marketplace.arbreCategories() });
  };

  renommerCategorie = async (req: Request, res: Response) => {
    const { ancien, nouveau, categorie } = req.body;
    const r = categorie
      ? await this.marketplace.renommerSousCategorie(categorie, ancien, nouveau)
      : await this.marketplace.renommerCategorie(ancien, nouveau);
    await this.journal(req, categorie ? "sous_categorie.renommee" : "categorie.renommee", "categorie", categorie ? `${categorie}/${ancien}` : ancien, { ancien, nouveau, ...r });
    res.json({ success: true, message: "Renommage effectué.", data: r });
  };

  tags = async (_req: Request, res: Response) => {
    res.json({ success: true, data: await this.marketplace.tags() });
  };

  renommerTag = async (req: Request, res: Response) => {
    const r = await this.marketplace.renommerTag(req.body.ancien, req.body.nouveau);
    await this.journal(req, "tag.renomme", "tag", req.body.ancien, { nouveau: req.body.nouveau, ...r });
    res.json({ success: true, message: "Tag renommé.", data: r });
  };

  supprimerTag = async (req: Request, res: Response) => {
    const r = await this.marketplace.supprimerTag(req.body.tag);
    await this.journal(req, "tag.supprime", "tag", req.body.tag, r);
    res.json({ success: true, message: "Tag retiré des produits.", data: r });
  };

  promotions = async (_req: Request, res: Response) => {
    res.json({ success: true, data: await this.marketplace.promotions() });
  };

  promotionEnMasse = async (req: Request, res: Response) => {
    const r = await this.marketplace.promotionEnMasse(req.body);
    await this.journal(req, req.body.promotion ? "promotion.creee" : "promotion.retiree", "promotion", req.body.categorie ?? req.body.vendeur_id ?? "selection", {
      cible: { categorie: req.body.categorie, sous_categorie: req.body.sous_categorie, vendeur_id: req.body.vendeur_id, produits: req.body.produit_ids?.length },
      promotion: req.body.promotion,
      ...r
    });
    res.json({ success: true, message: "Promotion appliquée.", data: r });
  };

  configuration = async (_req: Request, res: Response) => {
    res.json({ success: true, data: await this.marketplace.configuration() });
  };

  majConfiguration = async (req: Request, res: Response) => {
    const { avant, apres } = await this.marketplace.majConfiguration(req.body, req.auth!.compte.email);
    await this.journal(req, "configuration.modifiee", "configuration", "marketplace", {
      changements: difference(avant as unknown as Record<string, unknown>, req.body)
    });
    res.json({ success: true, message: "Configuration enregistrée.", data: apres });
  };

  journalAudit = async (req: Request, res: Response) => {
    const { type_ressource, action, page, limit } = q<{ type_ressource?: string; action?: string; page: number; limit: number }>(req);
    const r = await this.audit.lister({ type_ressource, action }, page, limit);
    res.json({ success: true, data: r.items, pagination: r.pagination });
  };
}
