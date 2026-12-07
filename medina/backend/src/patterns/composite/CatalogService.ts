import { DatabaseSingleton } from "../DatabaseSingleton";
import { Produit } from "../../types/models";
import { CategoryComposite } from "./CategoryComposite";
import { CatalogComponent } from "./CatalogComponent";
import { ProductLeaf } from "./ProductLeaf";

/**
 * Service de construction du catalogue avec le pattern Composite.
 * Les catégories et sous-catégories ne sont jamais codées en dur :
 * elles sont lues dans les champs réels `categorie` et `sous_categorie`.
 */
export class CatalogService {
  /**
   * Construit l'arbre complet à partir de MongoDB.
   * En incluant les produits inactifs ? Non : le catalogue public
   * n'affiche que les produits actifs, mais le total est calculé par le Composite.
   */
  public async construireCatalogue(includeInactive = false): Promise<CategoryComposite> {
    const collection = DatabaseSingleton.getInstance().collection<Produit>("produits");
    const filtre = includeInactive ? {} : { actif: true };

    const produits = await collection
      .find(filtre, {
        projection: {
          nom: 1,
          sku: 1,
          prix: 1,
          stock: 1,
          categorie: 1,
          sous_categorie: 1,
          images: 1,
          evaluation: 1
        }
      })
      .sort({ categorie: 1, sous_categorie: 1, nom: 1 })
      .toArray();

    const racine = new CategoryComposite("Catalogue MEDINA");
    const categories = new Map<string, CategoryComposite>();
    const sousCategories = new Map<string, CategoryComposite>();

    for (const produit of produits) {
      const nomCategorie = produit.categorie || "Non classé";
      const nomSousCategorie = produit.sous_categorie || "Divers";
      const cleSousCategorie = `${nomCategorie}::${nomSousCategorie}`;

      let categorie = categories.get(nomCategorie);
      if (!categorie) {
        categorie = new CategoryComposite(nomCategorie);
        categories.set(nomCategorie, categorie);
        racine.add(categorie);
      }

      let sousCategorie = sousCategories.get(cleSousCategorie);
      if (!sousCategorie) {
        sousCategorie = new CategoryComposite(nomSousCategorie);
        sousCategories.set(cleSousCategorie, sousCategorie);
        categorie.add(sousCategorie);
      }

      sousCategorie.add(
        new ProductLeaf({
          id: String(produit._id),
          nom: produit.nom,
          sku: produit.sku,
          prix: produit.prix,
          stock: produit.stock,
          image: produit.images?.[0],
          note: produit.evaluation?.moyenne,
          nbAvis: produit.evaluation?.nb_avis
        })
      );
    }

    return racine;
  }

  /** Démonstration : un produit et une catégorie via la même interface. */
  public static demonstrationInterfaceCommune(
    composant: CatalogComponent
  ): { nom: string; enfants: number; produits: number } {
    return {
      nom: composant.getName(),
      enfants: composant.getChildren().length,
      produits: composant.countProducts()
    };
  }
}
