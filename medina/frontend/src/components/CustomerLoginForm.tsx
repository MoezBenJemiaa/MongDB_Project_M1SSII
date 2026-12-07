"use client";

import { Suspense } from "react";
import { LoginForm } from "@/components/auth/LoginForm";
import { LoadingState } from "@/components/StateBlocks";

/**
 * Connexion intégrée dans une page (fiche produit, panier…).
 * Ancienne version : identifiant client sans mot de passe ; remplacée par une
 * authentification réelle (e-mail + mot de passe, cookie HTTP-only).
 */
export function CustomerLoginForm({ compact = false }: { compact?: boolean; titre?: string; description?: string }) {
  return (
    <div className={compact ? "" : "surface-card p-6"}>
      <Suspense fallback={<LoadingState />}>
        <LoginForm compact onSuccess={() => undefined} />
      </Suspense>
    </div>
  );
}
