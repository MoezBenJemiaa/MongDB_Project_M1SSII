import * as THREE from "three";

/**
 * Décor peint de la jarre, généré à la volée sur un canvas (aucune image
 * externe) : émail crème de Nabeul, bleu de cobalt, vert cuivre et jaune
 * d'antimoine — motifs d'étoiles à huit branches, de poissons stylisés et de
 * dents de loup. Le haut du canvas correspond à la lèvre de la jarre.
 */

const CREME = "#f4e8cf";
const COBALT = "#1d3d8f";
const COBALT_CLAIR = "#3f63b8";
const VERT = "#2e7a52";
const JAUNE = "#d9a62a";
const TERRE = "#b4643f";

function etoile8(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.62;
    ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  ctx.closePath();
}

function poisson(ctx: CanvasRenderingContext2D, cx: number, cy: number, l: number, sens: 1 | -1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(sens, 1);
  ctx.beginPath();
  ctx.moveTo(-l * 0.5, 0);
  ctx.quadraticCurveTo(-l * 0.05, -l * 0.32, l * 0.32, 0);
  ctx.quadraticCurveTo(-l * 0.05, l * 0.32, -l * 0.5, 0);
  ctx.closePath();
  ctx.fillStyle = VERT;
  ctx.fill();
  // Queue
  ctx.beginPath();
  ctx.moveTo(l * 0.28, 0);
  ctx.lineTo(l * 0.5, -l * 0.16);
  ctx.lineTo(l * 0.5, l * 0.16);
  ctx.closePath();
  ctx.fillStyle = COBALT;
  ctx.fill();
  // Écailles et œil
  ctx.strokeStyle = CREME;
  ctx.lineWidth = l * 0.025;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(-l * 0.05 + i * l * 0.1, 0, l * 0.07, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
  }
  ctx.fillStyle = JAUNE;
  ctx.beginPath();
  ctx.arc(-l * 0.32, -l * 0.03, l * 0.035, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function creerTextureJarre(anisotropie = 4): THREE.CanvasTexture {
  const L = 2048;
  const H = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = L;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const y = (f: number) => f * H;

  // Émail crème avec un léger grain (aspect fait main).
  ctx.fillStyle = CREME;
  ctx.fillRect(0, 0, L, H);
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = `rgba(150,110,60,${Math.random() * 0.05})`;
    ctx.fillRect(Math.random() * L, Math.random() * H, 2, 2);
  }

  // Lèvre et col : cobalt, filet jaune.
  ctx.fillStyle = COBALT;
  ctx.fillRect(0, 0, L, y(0.07));
  ctx.fillStyle = JAUNE;
  ctx.fillRect(0, y(0.07), L, y(0.012));

  // Col : chevrons cobalt et points verts.
  ctx.strokeStyle = COBALT_CLAIR;
  ctx.lineWidth = 7;
  const pasCol = L / 32;
  for (let i = 0; i < 32; i++) {
    const x = i * pasCol;
    ctx.beginPath();
    ctx.moveTo(x, y(0.12));
    ctx.lineTo(x + pasCol / 2, y(0.2));
    ctx.lineTo(x + pasCol, y(0.12));
    ctx.stroke();
    ctx.fillStyle = VERT;
    ctx.beginPath();
    ctx.arc(x + pasCol / 2, y(0.235), 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Épaule : bandeau cobalt perlé.
  ctx.fillStyle = COBALT;
  ctx.fillRect(0, y(0.27), L, y(0.045));
  ctx.fillStyle = CREME;
  for (let i = 0; i < 64; i++) {
    ctx.beginPath();
    ctx.arc((i + 0.5) * (L / 64), y(0.2925), 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = JAUNE;
  ctx.fillRect(0, y(0.315), L, y(0.008));

  // Panse : médaillons à étoile à huit branches alternant avec des poissons.
  const n = 6;
  const pas = L / n;
  const cy = y(0.5);
  for (let i = 0; i < n; i++) {
    const cx = i * pas + pas / 2;
    ctx.fillStyle = COBALT;
    ctx.beginPath();
    ctx.arc(cx, cy, y(0.135), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = JAUNE;
    ctx.lineWidth = 8;
    ctx.stroke();
    etoile8(ctx, cx, cy, y(0.11));
    ctx.fillStyle = CREME;
    ctx.fill();
    etoile8(ctx, cx, cy, y(0.07));
    ctx.fillStyle = JAUNE;
    ctx.fill();
    ctx.fillStyle = VERT;
    ctx.beginPath();
    ctx.arc(cx, cy, y(0.025), 0, Math.PI * 2);
    ctx.fill();
    // Poissons entre deux médaillons
    poisson(ctx, cx + pas / 2, cy - y(0.07), pas * 0.42, i % 2 === 0 ? 1 : -1);
    poisson(ctx, cx + pas / 2, cy + y(0.08), pas * 0.36, i % 2 === 0 ? -1 : 1);
  }

  // Bas de panse : filets et dents de loup.
  ctx.fillStyle = JAUNE;
  ctx.fillRect(0, y(0.69), L, y(0.008));
  ctx.fillStyle = COBALT;
  ctx.fillRect(0, y(0.7), L, y(0.03));
  const dents = 40;
  for (let i = 0; i < dents; i++) {
    const x = i * (L / dents);
    ctx.fillStyle = i % 2 === 0 ? COBALT_CLAIR : VERT;
    ctx.beginPath();
    ctx.moveTo(x, y(0.73));
    ctx.lineTo(x + L / dents / 2, y(0.84));
    ctx.lineTo(x + L / dents, y(0.73));
    ctx.closePath();
    ctx.fill();
  }

  // Pied : terre cuite non émaillée.
  const degrade = ctx.createLinearGradient(0, y(0.86), 0, H);
  degrade.addColorStop(0, CREME);
  degrade.addColorStop(0.15, TERRE);
  degrade.addColorStop(1, "#8f4a2c");
  ctx.fillStyle = degrade;
  ctx.fillRect(0, y(0.86), L, H - y(0.86));

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.anisotropy = anisotropie;
  texture.needsUpdate = true;
  return texture;
}
