"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { apiGet, apiPost, ApiError } from "@/lib/api";
import { AuthUser, Customer } from "@/lib/types";
import { useToast } from "./ToastContext";

/**
 * Contexte d'authentification.
 *
 * La session est portée par un cookie HTTP-only posé par l'API : le frontend
 * ne voit jamais le jeton et ne stocke aucune information sensible.
 * L'utilisateur courant est relu depuis GET /api/auth/me ; le rôle affiché
 * provient donc toujours du serveur.
 */
export interface RegisterPayload {
  prenom: string;
  nom: string;
  email: string;
  password: string;
  telephone?: string;
  date_naissance?: string;
  newsletter?: boolean;
  adresse?: { rue: string; ville: string; gouvernorat: string; code_postal: string };
}

interface AuthContextValue {
  user: AuthUser | null;
  /** Document client lié (rôle client uniquement) — compatibilité avec les vues existantes. */
  customer: Customer | null;
  hydrated: boolean;
  login: (email: string, password: string, remember?: boolean) => Promise<AuthUser>;
  register: (payload: RegisterPayload) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refresh: () => Promise<AuthUser | null>;
  setUser: (user: AuthUser | null) => void;
  updateCustomer: (client: Customer) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Page d'arrivée selon le rôle vérifié par le serveur. */
export function destinationParRole(user: AuthUser): string {
  if (user.mustChangePassword) return "/account/change-password";
  if (user.role === "admin") return "/admin/dashboard";
  if (user.role === "vendeur") return "/seller";
  return "/account";
}

export function CustomerProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const { showToast } = useToast();
  const router = useRouter();
  const pathname = usePathname();

  const refresh = useCallback(async () => {
    try {
      const reponse = await apiGet<AuthUser>("/auth/me");
      setUser(reponse.data);
      return reponse.data;
    } catch (erreur) {
      if (erreur instanceof ApiError && erreur.status === 401) setUser(null);
      return null;
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    // Nettoyage de l'ancienne « session » localStorage sans mot de passe (version précédente).
    try {
      window.localStorage.removeItem("medina_client_v1");
    } catch {
      /* stockage indisponible */
    }
    void refresh();
  }, [refresh]);

  // Redirections globales déclenchées par le client API.
  useEffect(() => {
    const changement = () => {
      if (!pathname.startsWith("/account/change-password")) router.push("/account/change-password");
    };
    const nonAutorise = () => setUser(null);
    window.addEventListener("medina:password-change-required", changement);
    window.addEventListener("medina:unauthorized", nonAutorise);
    return () => {
      window.removeEventListener("medina:password-change-required", changement);
      window.removeEventListener("medina:unauthorized", nonAutorise);
    };
  }, [pathname, router]);

  const login = useCallback(
    async (email: string, password: string, remember = false) => {
      const reponse = await apiPost<AuthUser>("/auth/login", { email: email.trim(), password, remember });
      setUser(reponse.data);
      showToast(`Bienvenue ${reponse.data.nom_affiche} !`, "success");
      return reponse.data;
    },
    [showToast]
  );

  const register = useCallback(
    async (payload: RegisterPayload) => {
      const reponse = await apiPost<AuthUser>("/auth/register", payload);
      setUser(reponse.data);
      showToast("Votre compte MEDINA est créé. Bienvenue !", "success");
      return reponse.data;
    },
    [showToast]
  );

  const logout = useCallback(async () => {
    try {
      await apiPost("/auth/logout", {});
    } finally {
      setUser(null);
      showToast("Vous êtes déconnecté.", "info");
      router.push("/");
      router.refresh();
    }
  }, [router, showToast]);

  const updateCustomer = useCallback((client: Customer) => {
    setUser((u) => (u ? { ...u, client } : u));
  }, []);

  const value = useMemo(
    () => ({
      user,
      customer: user?.role === "client" ? user.client ?? null : null,
      hydrated,
      login,
      register,
      logout,
      refresh,
      setUser,
      updateCustomer
    }),
    [user, hydrated, login, register, logout, refresh, updateCustomer]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth doit être utilisé dans CustomerProvider");
  return context;
}

/** Alias conservé pour les composants existants (panier, checkout, avis…). */
export const useCustomer = useAuth;
