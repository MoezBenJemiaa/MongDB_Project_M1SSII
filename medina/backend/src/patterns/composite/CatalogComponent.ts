/**
 * ============================================================
 * PATTERN STRUCTUREL — COMPOSITE
 * ============================================================
 *
 * Intent (GoF) : composer des objets en structure arborescente pour
 * représenter des hiérarchies « partie-tout », puis traiter de façon
 * uniforme un objet individuel (produit) et une composition (catégorie).
 *
 * Ici : le catalogue MEDINA est un arbre Catégorie > Sous-catégorie > Produit.
 * Le client (API / frontend) manipule toujours un `CatalogComponent` :
 * il peut appeler getName(), getChildren(), countProducts() ou display()
 * sans savoir s'il parle à une feuille ou à un composite.
 *
 * Exemple : afficher le catalogue, compter les produits d'« Artisanat »,
 * ou parcourir récursivement toutes les catégories se fait avec le même code.
 */
export interface ProductNode {
  id: string;
  nom: string;
  sku: string;
  prix: number;
  stock: number;
  image?: string;
  note?: number;
  nbAvis?: number;
}

export abstract class CatalogComponent {
  protected readonly nom: string;

  protected constructor(nom: string) {
    this.nom = nom;
  }

  public getName(): string {
    return this.nom;
  }

  /** Une feuille retourne [] ; un composite retourne ses enfants. */
  public abstract getChildren(): CatalogComponent[];

  /** Représentation lisible de l'arbre (démonstration du pattern). */
  public abstract display(indentation?: number): string;

  /** Nombre de produits contenus dans le sous-arbre. */
  public abstract countProducts(): number;

  /** Sérialisation destinée à l'API/frontend. */
  public abstract toJSON(): Record<string, unknown>;
}
