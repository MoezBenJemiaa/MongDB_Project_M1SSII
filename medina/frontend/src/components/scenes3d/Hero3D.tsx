"use client";

import { ReactNode, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/format";
import { EtatInteraction, nouvelEtat } from "./interaction";

export interface RenduScene {
  etat: EtatInteraction;
  /** false quand le bandeau est hors écran : le rendu est suspendu. */
  actif: boolean;
  /** prefers-reduced-motion : une seule image fixe, aucune animation. */
  reduit: boolean;
  onPret: () => void;
}

function webglDisponible(): boolean {
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") ?? c.getContext("webgl"));
  } catch {
    return false;
  }
}

/**
 * Bandeau 3D réutilisable des pages Boutique, Artisans et Carte.
 *  - la scène (Three.js) est importée à la demande, côté client, quand le navigateur est inactif ;
 *  - rendu suspendu hors écran (IntersectionObserver) ;
 *  - défilement : `etat.defilement` passe de 0 à 1 pendant que le bandeau quitte l'écran (réversible) ;
 *  - souris : parallaxe ; glisser (souris ou doigt) : rotation avec inertie ;
 *    `touch-action: pan-y` laisse le défilement vertical tactile natif ;
 *  - mouvement réduit : image fixe ; pas de WebGL : le visuel de repli reste affiché.
 */
export function Hero3D({
  rendu,
  repli,
  className,
  label
}: {
  rendu: (p: RenduScene) => ReactNode;
  repli?: ReactNode;
  className?: string;
  label: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const etat = useRef<EtatInteraction>(nouvelEtat()).current;
  const [mode, setMode] = useState<"attente" | "3d" | "repli">("attente");
  const [reduit, setReduit] = useState(false);
  const [actif, setActif] = useState(true);
  const [pret, setPret] = useState(false);

  useEffect(() => {
    if (!webglDisponible()) {
      setMode("repli");
      return;
    }
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const appliquer = () => {
      setReduit(media.matches);
      etat.reduit = media.matches;
    };
    appliquer();
    media.addEventListener("change", appliquer);
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    const demarrer = () => setMode("3d");
    const id = w.requestIdleCallback ? w.requestIdleCallback(demarrer, { timeout: 900 }) : window.setTimeout(demarrer, 300);
    return () => {
      media.removeEventListener("change", appliquer);
      if (w.cancelIdleCallback) w.cancelIdleCallback(id);
      else window.clearTimeout(id);
    };
  }, [etat]);

  useEffect(() => {
    const el = ref.current;
    if (mode !== "3d" || !el) return;

    const observateur = new IntersectionObserver(([entree]) => setActif(entree.isIntersecting), { rootMargin: "80px" });
    observateur.observe(el);

    // Progression du défilement : 0 en haut de page, 1 quand le bandeau a quitté l'écran.
    const defiler = () => {
      const r = el.getBoundingClientRect();
      const depart = r.top + window.scrollY;
      etat.defilement = Math.min(1, Math.max(0, window.scrollY / Math.max(1, depart + r.height)));
    };
    defiler();

    const g = etat;
    const bouger = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      if (e.pointerType === "mouse") {
        g.pointeur.x = ((e.clientX - r.left) / r.width) * 2 - 1;
        g.pointeur.y = ((e.clientY - r.top) / r.height) * 2 - 1;
        g.survol = true;
      }
      if (g.glisse) {
        const dx = e.clientX - g.dernierX;
        g.dernierX = e.clientX;
        const delta = dx * 0.011;
        g.angle += delta;
        g.vitesse = g.vitesse * 0.6 + (delta / (1 / 60)) * 0.4;
      }
    };
    const quitter = () => {
      g.survol = false;
      g.pointeur.x = 0;
      g.pointeur.y = 0;
    };
    const appuyer = (e: PointerEvent) => {
      if ((e.target as Element).closest("a, button, input, select, textarea, label")) return;
      g.glisse = true;
      g.dernierX = e.clientX;
      g.vitesse = 0;
      el.setPointerCapture?.(e.pointerId);
      el.classList.add("cursor-grabbing");
    };
    const relacher = () => {
      g.glisse = false;
      el.classList.remove("cursor-grabbing");
    };

    window.addEventListener("scroll", defiler, { passive: true });
    window.addEventListener("resize", defiler, { passive: true });
    el.addEventListener("pointermove", bouger, { passive: true });
    el.addEventListener("pointerleave", quitter, { passive: true });
    el.addEventListener("pointerdown", appuyer, { passive: true });
    el.addEventListener("pointerup", relacher, { passive: true });
    el.addEventListener("pointercancel", relacher, { passive: true });
    return () => {
      observateur.disconnect();
      window.removeEventListener("scroll", defiler);
      window.removeEventListener("resize", defiler);
      el.removeEventListener("pointermove", bouger);
      el.removeEventListener("pointerleave", quitter);
      el.removeEventListener("pointerdown", appuyer);
      el.removeEventListener("pointerup", relacher);
      el.removeEventListener("pointercancel", relacher);
      relacher();
    };
  }, [mode, etat]);

  return (
    <div
      ref={ref}
      role="img"
      aria-label={label}
      className={cn("relative select-none", mode === "3d" && "cursor-grab", className)}
      style={{ touchAction: "pan-y" }}
    >
      <div className={cn("pointer-events-none absolute inset-0 transition-opacity duration-700", pret ? "opacity-0" : "opacity-100")} aria-hidden>
        {repli}
      </div>
      {mode === "3d" && (
        <div className={cn("absolute inset-0 transition-opacity duration-700", pret ? "opacity-100" : "opacity-0")} aria-hidden>
          {rendu({ etat, actif, reduit, onPret: () => setPret(true) })}
        </div>
      )}
    </div>
  );
}
