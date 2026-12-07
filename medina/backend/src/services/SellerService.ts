import { ProductRepository } from "../repositories/ProductRepository";
import { SellerRepository } from "../repositories/SellerRepository";
import { ApiError } from "../utils/ApiError";

export class SellerService {
  private readonly vendeurs = new SellerRepository();
  private readonly produits = new ProductRepository();

  async lister(filtre: { categorie?: string; certifie?: boolean; q?: string }, page: number, limit: number) {
    return this.vendeurs.lister(filtre, page, limit);
  }

  async detail(id: string) {
    const vendeur = await this.vendeurs.parId(id);
    if (!vendeur) throw ApiError.notFound("Vendeur introuvable");
    return vendeur;
  }

  async produitsDuVendeur(id: string, page: number, limit: number) {
    const vendeur = await this.vendeurs.parId(id);
    if (!vendeur) throw ApiError.notFound("Vendeur introuvable");
    const resultat = await this.produits.parVendeur(id, page, limit);
    return { vendeur, ...resultat };
  }

  async toutesCategories() {
    return this.vendeurs.categories();
  }
}
