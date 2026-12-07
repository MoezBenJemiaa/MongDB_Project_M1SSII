import { CatalogComponent } from "./CatalogComponent";

/**
 * Composite : peut contenir des sous-catégories ET des produits.
 * Les opérations add/remove et le comptage récursif sont possibles
 * parce que tous les enfants partagent le même type abstrait.
 */
export class CategoryComposite extends CatalogComponent {
  private readonly enfants: CatalogComponent[] = [];

  constructor(nom: string) {
    super(nom);
  }

  public add(composant: CatalogComponent): this {
    this.enfants.push(composant);
    return this;
  }

  public remove(nom: string): boolean {
    const index = this.enfants.findIndex((enfant) => enfant.getName() === nom);
    if (index === -1) return false;
    this.enfants.splice(index, 1);
    return true;
  }

  /** Recherche récursive d'une sous-catégorie par son nom. */
  public find(nom: string): CatalogComponent | null {
    if (this.getName() === nom) return this;
    for (const enfant of this.enfants) {
      if (enfant instanceof CategoryComposite) {
        const trouve = enfant.find(nom);
        if (trouve) return trouve;
      } else if (enfant.getName() === nom) {
        return enfant;
      }
    }
    return null;
  }

  public getChildren(): CatalogComponent[] {
    return [...this.enfants];
  }

  public countProducts(): number {
    // Délégation récursive : le composite ne connaît pas le type concret.
    return this.enfants.reduce((total, enfant) => total + enfant.countProducts(), 0);
  }

  public display(indentation = 0): string {
    const prefixe = `${"  ".repeat(indentation)}📁 ${this.nom} (${this.countProducts()} produits)\n`;
    return prefixe + this.enfants.map((enfant) => enfant.display(indentation + 1)).join("");
  }

  public toJSON(): Record<string, unknown> {
    return {
      type: "categorie",
      nom: this.nom,
      nombre_produits: this.countProducts(),
      enfants: this.enfants.map((enfant) => enfant.toJSON())
    };
  }
}
