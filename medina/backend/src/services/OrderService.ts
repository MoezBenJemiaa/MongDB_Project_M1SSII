import { Document, Filter, ObjectId, UpdateFilter } from "mongodb";
import { env } from "../config/env";
import { DatabaseSingleton } from "../patterns/DatabaseSingleton";
import { CustomerRepository } from "../repositories/CustomerRepository";
import { OrderRepository } from "../repositories/OrderRepository";
import { ProductRepository } from "../repositories/ProductRepository";
import { Commande, LigneCommande, Produit } from "../types/models";
import { CreateOrderInput } from "../validators/schemas";
import { ApiError } from "../utils/ApiError";
import { arrondirMontant } from "../utils/format";
import { toObjectId } from "../utils/objectId";

interface Reservation {
  produitId: ObjectId;
  quantite: number;
  taille?: string;
  nom: string;
}

/**
 * Prix réellement facturé : la promotion active est alignée sur l'affichage
 * du catalogue et du panier. Une promotion expirée est ignorée.
 */
const prixFacture = (produit: Produit): number => {
  const promotion = produit.promotion;
  if (
    promotion &&
    promotion.pourcentage > 0 &&
    new Date(promotion.date_fin).getTime() >= Date.now()
  ) {
    return arrondirMontant(produit.prix * (1 - promotion.pourcentage / 100));
  }
  return produit.prix;
};

/**
 * Création de commande avec réservation atomique du stock.
 *
 * MongoDB local est généralement en mode standalone : les transactions
 * multi-documents ne sont pas disponibles. On applique donc une stratégie
 * de réservation conditionnelle par produit :
 *   findOneAndUpdate({ stock: { $gte: q }, ... }, { $inc: { stock: -q } })
 * L'opération est atomique AU NIVEAU DU DOCUMENT, donc deux commandes
 * concurrentes ne peuvent pas descendre le stock sous zéro.
 * Si une ligne échoue après des réservations précédentes, on compense
 * en réincrémentant les stocks déjà réservés (rollback applicatif).
 */
export class OrderService {
  private readonly commandes = new OrderRepository();
  private readonly produits = new ProductRepository();
  private readonly clients = new CustomerRepository();

  async creer(input: CreateOrderInput & { client_id: string }): Promise<Commande> {
    const client = await this.clients.parId(input.client_id);
    if (!client) throw ApiError.notFound("Client introuvable");

    if (input.lignes.length === 0) throw ApiError.badRequest("Commande vide");

    const idsUniques = [...new Set(input.lignes.map((l) => l.produit_id))].map((id) =>
      toObjectId(id, "produit_id")
    );
    const produits = await this.produits.plusieursParIds(idsUniques);
    const index = new Map(produits.map((p) => [String(p._id), p]));

    // 1) Validation complète AVANT toute réservation.
    const preparees: { produit: Produit; quantite: number; taille?: string }[] = [];
    for (const ligne of input.lignes) {
      const produit = index.get(new ObjectId(ligne.produit_id).toHexString());
      if (!produit || !produit.actif) {
        throw ApiError.conflict(`Produit indisponible : ${ligne.produit_id}`);
      }

      if (produit.variantes && produit.variantes.length > 0) {
        if (!ligne.taille) {
          throw ApiError.badRequest(`La taille est requise pour « ${produit.nom} »`);
        }
        const variante = produit.variantes.find((v) => v.taille === ligne.taille);
        if (!variante) {
          throw ApiError.conflict(`Taille ${ligne.taille} indisponible pour « ${produit.nom} »`);
        }
        if (produit.stock < ligne.quantite || variante.stock < ligne.quantite) {
          throw ApiError.conflict(
            `Stock insuffisant pour « ${produit.nom} » (taille ${ligne.taille})`,
            {
              // ObjectId, comme dans les 10 000 commandes existantes (cohérence des agrégations).
        produit_id: produit._id,
              stock_disponible: Math.min(produit.stock, variante.stock),
              quantite_demandee: ligne.quantite
            }
          );
        }
      } else {
        if (produit.stock < ligne.quantite) {
          throw ApiError.conflict(`Stock insuffisant pour « ${produit.nom} »`, {
            // ObjectId, comme dans les 10 000 commandes existantes (cohérence des agrégations).
        produit_id: produit._id,
            stock_disponible: produit.stock,
            quantite_demandee: ligne.quantite
          });
        }
      }

      preparees.push({ produit, quantite: ligne.quantite, taille: ligne.taille });
    }

    // 2) Réservation conditionnelle, produit par produit.
    const reservations: Reservation[] = [];
    try {
      for (const item of preparees) {
        const reserve = await this.reserverStock(item.produit, item.quantite, item.taille);
        if (!reserve) {
          throw ApiError.conflict(`Stock insuffisant pour « ${item.produit.nom} »`, {
            produit_id: String(item.produit._id),
            quantite_demandee: item.quantite
          });
        }
        reservations.push({
          produitId: item.produit._id,
          quantite: item.quantite,
          taille: item.taille,
          nom: item.produit.nom
        });
      }

      // 3) Construction de la commande avec instantané des prix/noms.
      const lignes: LigneCommande[] = preparees.map(({ produit, quantite, taille }) => ({
        // ObjectId, comme dans les 10 000 commandes existantes (cohérence des agrégations).
        produit_id: produit._id,
        sku: produit.sku,
        nom: produit.nom,
        categorie: produit.categorie,
        vendeur_id: produit.vendeur_id,
        quantite,
        prix_unitaire: prixFacture(produit),
        ...(taille ? { taille } : {})
      }));

      const sousTotal = arrondirMontant(
        lignes.reduce((total, ligne) => total + ligne.prix_unitaire * ligne.quantite, 0)
      );
      const fraisLivraison = env.SHIPPING_FEE_DT;
      const remise = 0;
      const montantTotal = arrondirMontant(sousTotal + fraisLivraison - remise);
      const maintenant = new Date();
      const annee = maintenant.getUTCFullYear();

      const adresse =
        input.adresse ??
        client.adresses?.find((a) => a.par_defaut) ??
        client.adresses?.[0];

      if (!adresse) {
        throw ApiError.badRequest(
          "Aucune adresse de livraison : renseignez une adresse dans la commande."
        );
      }

      const paiement: Commande["paiement"] = { mode: input.mode_paiement };
      if (input.mode_paiement !== "paiement_a_la_livraison") {
        paiement.date = maintenant;
      }

      let commande: Commande | null = null;
      for (let tentative = 0; tentative < 3 && !commande; tentative += 1) {
        const numero = await this.commandes.genererNumero(annee);
        const candidate: Commande = {
          _id: new ObjectId(),
          numero,
          client_id: client._id,
          date_commande: maintenant,
          lignes,
          sous_total: sousTotal,
          frais_livraison: fraisLivraison,
          montant_total: montantTotal,
          statut: "en_attente",
          historique_statuts: [{ statut: "en_attente", date: maintenant }],
          paiement,
          livraison: { adresse },
          remise
        };

        try {
          commande = await this.commandes.creer(candidate);
        } catch (erreur) {
          if ((erreur as { code?: number }).code !== 11000) throw erreur;
        }
      }

      if (!commande) {
        throw ApiError.internal("Impossible de générer un numéro de commande unique");
      }

      return commande;
    } catch (erreur) {
      // Compensation : on rend les unités déjà réservées.
      await this.libererReservations(reservations);
      throw erreur;
    }
  }

  /**
   * Réservation atomique. Le filtre contient la condition de stock :
   * si un autre client a acheté entre-temps, le document ne correspond plus
   * et la méthode retourne null sans jamais produire de stock négatif.
   */
  private async reserverStock(
    produit: Produit,
    quantite: number,
    taille?: string
  ): Promise<boolean> {
    const collection = DatabaseSingleton.getInstance().collection<Produit>("produits");

    if (taille) {
      const filtre = {
        _id: produit._id,
        actif: true,
        stock: { $gte: quantite },
        variantes: { $elemMatch: { taille, stock: { $gte: quantite } } }
      } as Filter<Produit>;

      const update = {
        $inc: { stock: -quantite, "variantes.$[v].stock": -quantite }
      } as unknown as UpdateFilter<Produit & Document>;

      const resultat = await collection.findOneAndUpdate(filtre, update, {
        arrayFilters: [{ "v.taille": taille }],
        returnDocument: "after"
      });
      return Boolean(resultat);
    }

    const filtre = {
      _id: produit._id,
      actif: true,
      stock: { $gte: quantite }
    } as Filter<Produit>;

    const resultat = await collection.findOneAndUpdate(
      filtre,
      { $inc: { stock: -quantite } },
      { returnDocument: "after" }
    );
    return Boolean(resultat);
  }

  private async libererReservations(reservations: Reservation[]): Promise<void> {
    const collection = DatabaseSingleton.getInstance().collection<Produit>("produits");
    for (const reservation of reservations) {
      try {
        if (reservation.taille) {
          await collection.updateOne(
            { _id: reservation.produitId },
            { $inc: { stock: reservation.quantite, "variantes.$[v].stock": reservation.quantite } } as unknown as UpdateFilter<Produit & Document>,
            { arrayFilters: [{ "v.taille": reservation.taille }] }
          );
        } else {
          await collection.updateOne(
            { _id: reservation.produitId },
            { $inc: { stock: reservation.quantite } }
          );
        }
      } catch (erreur) {
        // Journalisation : une compensation doit rester visible pour l'exploitation.
        // eslint-disable-next-line no-console
        console.error("⚠️ Échec de compensation de stock :", reservation, erreur);
      }
    }
  }

  async detail(id: string) {
    const commande = await this.commandes.parId(toObjectId(id, "commande_id"));
    if (!commande) throw ApiError.notFound("Commande introuvable");
    const client = await this.clients.parId(commande.client_id);
    const produits = await this.produits.plusieursParIds(
      commande.lignes.map((l) => (l.produit_id instanceof ObjectId ? l.produit_id : new ObjectId(String(l.produit_id))))
    );
    const images = Object.fromEntries(produits.map((p) => [String(p._id), p.images?.[0] ?? null]));
    return { commande, client, images };
  }

  async historiqueClient(clientId: string, page: number, limit: number) {
    const client = await this.clients.parId(clientId);
    if (!client) throw ApiError.notFound("Client introuvable");
    return this.commandes.parClient(clientId, page, limit);
  }
}
