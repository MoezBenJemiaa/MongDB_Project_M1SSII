"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { brancherDefilement, brancherPointeur, etatScene } from "./scrollStory";

// Three.js n'est téléchargé qu'au besoin, côté client uniquement (aucun rendu serveur du canvas).
const MedinaVaseScene = dynamic(() => import("./MedinaVaseScene"), { ssr: false, loading: () => null });

function webglDisponible(): boolean {
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") ?? c.getContext("webgl"));
  } catch {
    return false;
  }
}

/**
 * Calque 3D collant (sticky) derrière les sections de l'accueil.
 *  - `prefers-reduced-motion` : pas de 3D animée, l'illustration statique reste affichée ;
 *  - pas de WebGL : idem ;
 *  - sinon la scène est importée quand le navigateur est inactif (n'entrave pas
 *    l'affichage initial), puis l'illustration statique s'efface en fondu.
 * Le canvas ne capte aucun événement : le défilement et les clics restent natifs.
 */
export function HomeScene() {
  const [mode, setMode] = useState<"attente" | "3d" | "statique">("attente");
  const calque = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (media.matches || !webglDisponible()) {
      setMode("statique");
      return;
    }
    const demarrer = () => setMode("3d");
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    const id = w.requestIdleCallback ? w.requestIdleCallback(demarrer, { timeout: 1200 }) : window.setTimeout(demarrer, 400);
    const surChangement = () => {
      if (media.matches) setMode("statique");
    };
    media.addEventListener("change", surChangement);
    return () => {
      if (w.cancelIdleCallback) w.cancelIdleCallback(id);
      else window.clearTimeout(id);
      media.removeEventListener("change", surChangement);
    };
  }, []);

  useEffect(() => {
    if (mode !== "3d" || !calque.current) return;
    etatScene.mouvementReduit = false;
    const fin1 = brancherDefilement(calque.current, (opacite) => {
      if (calque.current) calque.current.style.opacity = String(opacite);
    });
    const fin2 = brancherPointeur();
    return () => {
      fin1();
      fin2();
      document.documentElement.classList.remove("medina-3d-pret");
    };
  }, [mode]);

  if (mode !== "3d") return null;
  return (
    // Piste absolue couvrant toute l'histoire ; le calque collant y reste confiné (jamais sur le pied de page).
    <div className="pointer-events-none absolute inset-0 z-0" aria-hidden>
      <div className="sticky top-0 h-[100svh] w-full transition-opacity duration-300" ref={calque}>
        <MedinaVaseScene onReady={() => document.documentElement.classList.add("medina-3d-pret")} />
      </div>
    </div>
  );
}

/**
 * Illustration statique (SVG) de la jarre : repli sans WebGL, mouvement réduit,
 * et pendant le chargement de la scène 3D.
 */
export function VaseStatique({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 320" className={className} role="img" aria-label="Jarre en céramique de Nabeul, émail crème et bleu de cobalt">
      <defs>
        <linearGradient id="vs-ombre" x1="0" x2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0.18" />
          <stop offset="0.45" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.25" />
        </linearGradient>
        <clipPath id="vs-forme">
          <path d="M66 300 Q60 292 70 280 Q30 236 28 180 Q28 128 70 96 Q92 80 96 58 Q96 44 88 34 L152 34 Q144 44 144 58 Q148 80 170 96 Q212 128 212 180 Q210 236 170 280 Q180 292 174 300 Z" />
        </clipPath>
      </defs>
      <ellipse cx="120" cy="306" rx="70" ry="8" fill="#3b2414" opacity="0.18" />
      <g clipPath="url(#vs-forme)">
        <rect width="240" height="320" fill="#f4e8cf" />
        <rect y="30" width="240" height="24" fill="#1d3d8f" />
        <rect y="54" width="240" height="4" fill="#d9a62a" />
        <rect y="100" width="240" height="14" fill="#1d3d8f" />
        <rect y="114" width="240" height="3" fill="#d9a62a" />
        {[70, 120, 170].map((x) => (
          <g key={x}>
            <circle cx={x} cy="172" r="30" fill="#1d3d8f" stroke="#d9a62a" strokeWidth="3" />
            <path d={`M${x} 148 L${x + 7} ${165} L${x + 24} ${172} L${x + 7} ${179} L${x} 196 L${x - 7} ${179} L${x - 24} ${172} L${x - 7} ${165} Z`} fill="#f4e8cf" />
            <circle cx={x} cy="172" r="6" fill="#2e7a52" />
          </g>
        ))}
        <rect y="226" width="240" height="10" fill="#1d3d8f" />
        {Array.from({ length: 12 }).map((_, i) => (
          <path key={i} d={`M${i * 20} 236 L${i * 20 + 10} 262 L${i * 20 + 20} 236 Z`} fill={i % 2 ? "#2e7a52" : "#3f63b8"} />
        ))}
        <rect y="272" width="240" height="40" fill="#b4643f" />
        <rect width="240" height="320" fill="url(#vs-ombre)" />
      </g>
      <path d="M96 62 Q70 58 62 82 Q58 100 72 106" fill="none" stroke="#1d3d8f" strokeWidth="7" strokeLinecap="round" />
      <path d="M144 62 Q170 58 178 82 Q182 100 168 106" fill="none" stroke="#1d3d8f" strokeWidth="7" strokeLinecap="round" />
      <ellipse cx="120" cy="34" rx="33" ry="5" fill="none" stroke="#d6aa4c" strokeWidth="3" />
    </svg>
  );
}
