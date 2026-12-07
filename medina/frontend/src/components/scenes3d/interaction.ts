import * as THREE from "three";

/** État partagé hors React (aucun re-rendu pendant le défilement ou le glisser). */
export interface EtatInteraction {
  pointeur: { x: number; y: number };
  survol: boolean;
  glisse: boolean;
  dernierX: number;
  /** Angle cumulé par le glisser (radians). */
  angle: number;
  /** Vitesse angulaire du glisser, conservée au relâchement (inertie). */
  vitesse: number;
  /** 0 → 1 pendant que le bandeau quitte l'écran. */
  defilement: number;
  reduit: boolean;
}

export const nouvelEtat = (): EtatInteraction => ({
  pointeur: { x: 0, y: 0 },
  survol: false,
  glisse: false,
  dernierX: 0,
  angle: 0,
  vitesse: 0,
  defilement: 0,
  reduit: false
});

/** Inertie après relâchement : l'angle continue puis ralentit. À appeler une fois par image. */
export function avancerInertie(e: EtatInteraction, delta: number) {
  if (e.glisse) return;
  e.angle += e.vitesse * delta;
  e.vitesse = THREE.MathUtils.damp(e.vitesse, 0, 2.2, delta);
}

/** Texture canvas utilitaire. */
export function textureCanvas(l: number, h: number, dessiner: (ctx: CanvasRenderingContext2D, l: number, h: number) => void, repetition?: [number, number]) {
  const canvas = document.createElement("canvas");
  canvas.width = l;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  dessiner(ctx, l, h);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repetition) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repetition);
  }
  return t;
}

/** Ombre portée précalculée (dégradé radial), plus légère qu'une ombre dynamique. */
export function textureOmbre(opacite = 0.45) {
  return textureCanvas(256, 256, (ctx) => {
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, `rgba(40,22,10,${opacite})`);
    g.addColorStop(0.55, `rgba(40,22,10,${opacite * 0.45})`);
    g.addColorStop(1, "rgba(40,22,10,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  });
}

export const PALETTE = {
  creme: "#f4e8cf",
  cobalt: "#1d3d8f",
  cobaltClair: "#3f63b8",
  vert: "#2e7a52",
  jaune: "#d9a62a",
  terre: "#b4643f",
  or: "#d6aa4c",
  nuit: "#0f1d3a"
};
