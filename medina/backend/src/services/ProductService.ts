import { ProductRepository } from "../repositories/ProductRepository";
import { ReviewRepository } from "../repositories/ReviewRepository";
import { SellerRepository } from "../repositories/SellerRepository";
import { ProductQuery, ProductSearchQuery } from "../validators/schemas";
import { toObjectId } from "../utils/objectId";
import { ApiError } from "../utils/ApiError";

export class ProductService {
  private readonly produits = new ProductRepository();
  private readonly avis = new ReviewRepository();
  private readonly vendeurs = new SellerRepository();

  async lister(query: ProductQuery) {
    return this.produits.lister(query);
  }

  async rechercher(query: ProductSearchQuery) {
    return this.produits.rechercher(query);
  }

  async detail(id: string) {
    const produit = await this.produits.parId(toObjectId(id, "produit_id"));
    if (!produit) throw ApiError.notFound("Produit introuvable");

    const [vendeur, derniersAvis] = await Promise.all([
      this.vendeurs.parId(produit.vendeur_id),
      this.avis.parProduit(produit._id, 1, 5, "date_desc")
    ]);

    return {
      produit,
      vendeur,
      derniers_avis: derniersAvis.items,
      avis_total: derniersAvis.pagination.total
    };
  }

  async avisProduit(id: string, page: number, limit: number, tri: "date_desc" | "date_asc" | "note_desc" | "utile_desc") {
    const produitId = toObjectId(id, "produit_id");
    const produit = await this.produits.parId(produitId);
    if (!produit) throw ApiError.notFound("Produit introuvable");
    return this.avis.parProduit(produitId, page, limit, tri);
  }

  async metadonnees() {
    return this.produits.metadata();
  }
}
