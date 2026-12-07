import { ObjectId } from "mongodb";
import { CustomerRepository } from "../repositories/CustomerRepository";
import { OrderRepository } from "../repositories/OrderRepository";
import { ProductRepository } from "../repositories/ProductRepository";
import { ReviewRepository } from "../repositories/ReviewRepository";
import { Avis } from "../types/models";
import { CreateReviewInput } from "../validators/schemas";
import { ApiError } from "../utils/ApiError";
import { toObjectId } from "../utils/objectId";

export class ReviewService {
  private readonly avis = new ReviewRepository();
  private readonly produits = new ProductRepository();
  private readonly clients = new CustomerRepository();
  private readonly commandes = new OrderRepository();

  async parProduit(
    produitId: string,
    page: number,
    limit: number,
    tri: "date_desc" | "date_asc" | "note_desc" | "utile_desc"
  ) {
    const id = toObjectId(produitId, "produit_id");
    const produit = await this.produits.parId(id);
    if (!produit) throw ApiError.notFound("Produit introuvable");
    return this.avis.parProduit(id, page, limit, tri);
  }

  async creer(input: CreateReviewInput & { client_id: string }) {
    const produitId = toObjectId(input.produit_id, "produit_id");
    const [produit, client] = await Promise.all([
      this.produits.parId(produitId),
      this.clients.parId(input.client_id)
    ]);

    if (!produit) throw ApiError.notFound("Produit introuvable");
    if (!client) throw ApiError.notFound("Client introuvable");

    let commande;
    if (input.commande_id) {
      commande = await this.commandes.commandeDuClient(
        client._id,
        toObjectId(input.commande_id, "commande_id")
      );
      if (!commande) {
        throw ApiError.badRequest("Cette commande n'appartient pas à ce client");
      }
    } else {
      // On rattache l'avis à une commande réelle contenant ce produit.
      commande = await this.commandes.commandeContenantProduit(client._id, produitId);
    }

    if (!commande) {
      throw ApiError.badRequest(
        "Aucune commande contenant ce produit n'a été trouvée pour ce client. L'avis doit correspondre à un achat réel."
      );
    }

    const ligne = commande.lignes.find(
      (l) => String(l.produit_id) === produitId.toHexString()
    );
    if (!ligne) {
      throw ApiError.badRequest("Ce produit ne figure pas dans la commande indiquée");
    }

    const doublon = await this.avis.doublonExistant(client._id, produitId, commande._id);
    if (doublon) {
      throw ApiError.conflict("Un avis existe déjà pour ce produit et cette commande");
    }

    const avis: Avis = {
      _id: new ObjectId(),
      produit_id: produitId,
      client_id: client._id,
      commande_id: commande._id,
      note: input.note,
      titre: input.titre,
      commentaire: input.commentaire,
      date: new Date(),
      achat_verifie: commande.statut === "livree",
      votes_utiles: 0
    };

    await this.avis.creer(avis);
    // Maintien de la dénormalisation : source de vérité = collection avis.
    const evaluation = await this.avis.mettreAJourEvaluationProduit(produitId);

    return { avis, evaluation };
  }

  async derniers(limit: number) {
    return this.avis.derniers(limit);
  }
}
