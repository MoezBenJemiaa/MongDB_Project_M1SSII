import { CatalogComponent, ProductNode } from "./CatalogComponent";

/**
 * Feuille : un produit individuel. Elle ne peut pas avoir d'enfants.
 * Elle répond aux mêmes méthodes que CategoryComposite (getName,
 * countProducts, display, toJSON), ce qui rend les deux interchangeables.
 */
export class ProductLeaf extends CatalogComponent {
  private readonly produit: ProductNode;

  constructor(produit: ProductNode) {
    super(produit.nom);
    this.produit = produit;
  }

  public getId(): string {
    return this.produit.id;
  }

  public getProduct(): ProductNode {
    return this.produit;
  }

  public getChildren(): CatalogComponent[] {
    return [];
  }

  public countProducts(): number {
    return 1;
  }

  public display(indentation = 0): string {
    return `${"  ".repeat(indentation)}• ${this.produit.nom} — ${this.produit.prix} DT\n`;
  }

  public toJSON(): Record<string, unknown> {
    return {
      type: "produit",
      id: this.produit.id,
      nom: this.produit.nom,
      sku: this.produit.sku,
      prix: this.produit.prix,
      stock: this.produit.stock,
      image: this.produit.image ?? null,
      evaluation: { moyenne: this.produit.note ?? 0, nb_avis: this.produit.nbAvis ?? 0 }
    };
  }
}
