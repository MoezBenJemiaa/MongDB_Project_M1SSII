"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState
} from "react";
import { prixFinal, arrondir } from "@/lib/format";
import { Product } from "@/lib/types";
import { useToast } from "./ToastContext";

export interface CartItem {
  key: string;
  produitId: string;
  nom: string;
  sku: string;
  categorie: string;
  prixUnitaire: number;
  prixOriginal: number;
  image?: string;
  stockMax: number;
  quantite: number;
  taille?: string;
  vendeurId: string;
}

interface AddResult {
  success: boolean;
  message: string;
}

interface CartContextValue {
  items: CartItem[];
  hydrated: boolean;
  nombreArticles: number;
  sousTotal: number;
  fraisLivraison: number;
  total: number;
  addItem: (produit: Product, quantite?: number, taille?: string) => AddResult;
  removeItem: (key: string) => void;
  updateQuantite: (key: string, quantite: number) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);
const STORAGE_KEY = "medina_cart_v2";
const FRAIS_LIVRAISON = 8;

function cleArticle(produitId: string, taille?: string): string {
  return taille ? `${produitId}::${taille}` : produitId;
}

function estArticleValide(valeur: unknown): valeur is CartItem {
  if (!valeur || typeof valeur !== "object") return false;
  const item = valeur as Partial<CartItem>;
  return (
    typeof item.key === "string" &&
    typeof item.produitId === "string" &&
    typeof item.nom === "string" &&
    typeof item.prixUnitaire === "number" &&
    typeof item.quantite === "number" &&
    item.quantite > 0
  );
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const { showToast } = useToast();

  useEffect(() => {
    try {
      const brut = window.localStorage.getItem(STORAGE_KEY);
      if (brut) {
        const parse = JSON.parse(brut);
        if (Array.isArray(parse)) {
          setItems(parse.filter(estArticleValide));
        }
      }
    } catch {
      // Un panier corrompu ne doit jamais bloquer l'application.
      window.localStorage.removeItem(STORAGE_KEY);
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Stockage plein ou navigation privée : le panier reste en mémoire.
    }
  }, [items, hydrated]);

  const addItem = useCallback(
    (produit: Product, quantite = 1, taille?: string): AddResult => {
      const variante = taille
        ? produit.variantes?.find((v) => v.taille === taille)
        : undefined;
      const stockMax = taille ? variante?.stock ?? 0 : produit.stock ?? 0;

      if (produit.actif === false) {
        return { success: false, message: "Ce produit n’est plus disponible." };
      }
      if (taille && !variante) {
        return { success: false, message: "Cette taille n’est pas disponible." };
      }
      if (stockMax <= 0) {
        return { success: false, message: "Ce produit est en rupture de stock." };
      }

      const key = cleArticle(produit._id, taille);
      let message = "Article ajouté au panier.";
      let success = true;

      setItems((current) => {
        const existant = current.find((item) => item.key === key);
        if (existant) {
          const nouvelleQuantite = Math.min(existant.quantite + quantite, stockMax);
          if (nouvelleQuantite === existant.quantite) {
            success = false;
            message = `Stock maximum atteint (${stockMax} pièce${stockMax > 1 ? "s" : ""}).`;
            return current;
          }
          return current.map((item) =>
            item.key === key ? { ...item, quantite: nouvelleQuantite, stockMax } : item
          );
        }

        const prixEffectif = prixFinal(produit.prix, produit.promotion);
        const nouveau: CartItem = {
          key,
          produitId: produit._id,
          nom: produit.nom,
          sku: produit.sku,
          categorie: produit.categorie,
          prixUnitaire: prixEffectif,
          prixOriginal: arrondir(produit.prix),
          image: produit.images?.[0],
          stockMax,
          quantite: Math.min(quantite, stockMax),
          taille,
          vendeurId: produit.vendeur_id
        };
        return [...current, nouveau];
      });

      return { success, message };
    },
    []
  );

  const removeItem = useCallback((key: string) => {
    setItems((current) => current.filter((item) => item.key !== key));
    showToast("Article retiré du panier.", "info");
  }, [showToast]);

  const updateQuantite = useCallback((key: string, quantite: number) => {
    setItems((current) =>
      current
        .map((item) => {
          if (item.key !== key) return item;
          const nouvelle = Math.max(0, Math.min(Math.floor(quantite), item.stockMax));
          return { ...item, quantite: nouvelle };
        })
        .filter((item) => item.quantite > 0)
    );
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignorer : le state est déjà vidé.
    }
  }, []);

  const nombreArticles = useMemo(
    () => items.reduce((total, item) => total + item.quantite, 0),
    [items]
  );

  const sousTotal = useMemo(
    () => arrondir(items.reduce((total, item) => total + item.prixUnitaire * item.quantite, 0)),
    [items]
  );

  const fraisLivraison = items.length > 0 ? FRAIS_LIVRAISON : 0;
  const total = arrondir(sousTotal + fraisLivraison);

  const value = useMemo(
    () => ({
      items,
      hydrated,
      nombreArticles,
      sousTotal,
      fraisLivraison,
      total,
      addItem,
      removeItem,
      updateQuantite,
      clearCart
    }),
    [
      items,
      hydrated,
      nombreArticles,
      sousTotal,
      fraisLivraison,
      total,
      addItem,
      removeItem,
      updateQuantite,
      clearCart
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart doit être utilisé dans CartProvider");
  return context;
}
