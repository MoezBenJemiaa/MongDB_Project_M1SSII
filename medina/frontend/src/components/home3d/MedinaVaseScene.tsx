"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";
import { etatScene, FOV } from "./scrollStory";
import { creerTextureJarre } from "./vaseTexture";

const { damp } = THREE.MathUtils;

/** Profil (rayon, hauteur) d'une jarre de Nabeul : pied étroit, panse ample, col fin, lèvre évasée. */
const PROFIL: Array<[number, number]> = [
  [0, -1.5],
  [0.38, -1.5],
  [0.44, -1.46],
  [0.42, -1.36],
  [0.5, -1.2],
  [0.72, -0.95],
  [0.92, -0.6],
  [1.0, -0.22],
  [0.97, 0.12],
  [0.84, 0.42],
  [0.62, 0.7],
  [0.44, 0.92],
  [0.37, 1.12],
  [0.38, 1.3],
  [0.47, 1.44],
  [0.54, 1.5]
];

function geometrieJarre() {
  const courbe = new THREE.SplineCurve(PROFIL.map(([r, h]) => new THREE.Vector2(r, h)));
  // Points répartis à abscisse curviligne constante : le décor n'est pas déformé.
  const points = courbe.getSpacedPoints(140);
  const g = new THREE.LatheGeometry(points, 128);
  g.computeVertexNormals();
  return g;
}

function geometrieInterieur() {
  const pts = [
    [0.05, 0.6],
    [0.3, 0.88],
    [0.33, 1.12],
    [0.35, 1.3],
    [0.44, 1.44],
    [0.525, 1.495]
  ].map(([r, h]) => new THREE.Vector2(r, h));
  return new THREE.LatheGeometry(pts, 96);
}

function geometrieAnse() {
  const courbe = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.38, 1.12, 0),
    new THREE.Vector3(0.66, 1.18, 0),
    new THREE.Vector3(0.86, 0.98, 0),
    new THREE.Vector3(0.86, 0.68, 0),
    new THREE.Vector3(0.72, 0.52, 0)
  ]);
  return new THREE.TubeGeometry(courbe, 48, 0.055, 16, false);
}

/** Étoile à huit branches extrudée : carreau de zellige. */
function geometrieZellige() {
  const forme = new THREE.Shape();
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    const r = i % 2 === 0 ? 0.16 : 0.1;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) forme.moveTo(x, y);
    else forme.lineTo(x, y);
  }
  forme.closePath();
  const g = new THREE.ExtrudeGeometry(forme, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2 });
  g.center();
  return g;
}

/** Ombre portée précalculée (dégradé radial) : sans passe de rendu supplémentaire. */
function textureOmbre() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, "rgba(59,36,20,0.55)");
  g.addColorStop(0.35, "rgba(59,36,20,0.28)");
  g.addColorStop(1, "rgba(59,36,20,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

const COULEURS_ZELLIGE = ["#1d3d8f", "#2e7a52", "#d9a62a", "#b4643f", "#1d3d8f", "#f4e8cf", "#2e7a52", "#d9a62a", "#1d3d8f", "#b4643f"];
const ZELLIGES = COULEURS_ZELLIGE.map((couleur, i) => ({
  couleur,
  phase: (i / COULEURS_ZELLIGE.length) * Math.PI * 2,
  hauteur: -0.9 + ((i * 7) % 10) * 0.22,
  rayon: 1.55 + ((i * 3) % 4) * 0.12,
  vitesse: 0.18 + (i % 3) * 0.05,
  inclinaison: (i % 5) * 0.4
}));

function Jarre() {
  const { gl } = useThree();
  const groupe = useRef<THREE.Group>(null);
  const objet = useRef<THREE.Group>(null);
  const orbite = useRef<THREE.Group>(null);
  const carreaux = useRef<Array<THREE.Mesh | null>>([]);
  const etat = useRef({ ...etatScene.cible });

  const geo = useMemo(
    () => ({ jarre: geometrieJarre(), interieur: geometrieInterieur(), anse: geometrieAnse(), zellige: geometrieZellige() }),
    []
  );
  const texture = useMemo(() => creerTextureJarre(Math.min(8, gl.capabilities.getMaxAnisotropy())), [gl]);
  const ombre = useMemo(() => textureOmbre(), []);

  useEffect(
    () => () => {
      Object.values(geo).forEach((g) => g.dispose());
      texture.dispose();
      ombre.dispose();
    },
    [geo, texture, ombre]
  );

  useFrame((state, dt) => {
    const delta = Math.min(dt, 0.05);
    const c = etatScene.cible;
    const e = etat.current;
    const reduit = etatScene.mouvementReduit;
    const lambda = reduit ? 60 : 3.6;
    (Object.keys(c) as Array<keyof typeof c>).forEach((k) => {
      e[k] = damp(e[k], c[k], lambda, delta);
    });

    // Inertie de la rotation manuelle.
    const g = etatScene.glisser;
    if (!g.actif) {
      g.angle += g.vitesse * delta;
      g.vitesse *= Math.exp(-2.6 * delta);
    }

    const vue = state.viewport.getCurrentViewport(state.camera, [0, 0, 0]);
    const t = state.clock.elapsedTime;
    const souris = reduit ? { x: 0, y: 0 } : etatScene.pointeur;

    if (groupe.current) {
      groupe.current.position.set(e.x * (vue.width / 2), e.y * (vue.height / 2) + (reduit ? 0 : Math.sin(t * 0.8) * 0.04 * e.echelle), 0);
      groupe.current.scale.setScalar(e.echelle);
    }
    if (objet.current) {
      // Rotation = défilement + glisser + légère dérive continue + suivi de la souris.
      objet.current.rotation.y = e.rotY + g.angle + (reduit ? 0 : t * 0.12) + souris.x * 0.25;
      objet.current.rotation.x = e.rotX + souris.y * 0.12;
      objet.current.rotation.z = e.rotZ;
    }
    if (orbite.current) {
      ZELLIGES.forEach((z, i) => {
        const m = carreaux.current[i];
        if (!m) return;
        const a = z.phase + (reduit ? 0 : t * z.vitesse) + e.rotY * 0.25;
        const r = z.rayon * e.ecart;
        m.position.set(Math.cos(a) * r, z.hauteur * (0.6 + e.ecart * 0.4), Math.sin(a) * r);
        m.rotation.set(z.inclinaison + t * 0.3, a + t * 0.2, z.inclinaison);
      });
    }
    // Caméra : distance pilotée par le défilement, parallaxe douce à la souris.
    state.camera.position.x = damp(state.camera.position.x, souris.x * 0.35, 2.5, delta);
    state.camera.position.y = damp(state.camera.position.y, -souris.y * 0.2, 2.5, delta);
    state.camera.position.z = e.camZ;
    state.camera.lookAt(0, 0, 0);
  });

  return (
    <group ref={groupe}>
      <group ref={objet}>
        <mesh geometry={geo.jarre}>
          <meshPhysicalMaterial map={texture} roughness={0.32} clearcoat={1} clearcoatRoughness={0.12} sheen={0.2} side={THREE.FrontSide} />
        </mesh>
        <mesh geometry={geo.interieur}>
          <meshStandardMaterial color="#5a2d1c" roughness={0.9} side={THREE.BackSide} />
        </mesh>
        {/* Lèvre dorée */}
        <mesh position={[0, 1.5, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.535, 0.03, 16, 96]} />
          <meshStandardMaterial color="#d6aa4c" metalness={1} roughness={0.22} />
        </mesh>
        {/* Anses émaillées */}
        {[0, Math.PI].map((r) => (
          <mesh key={r} geometry={geo.anse} rotation={[0, r, 0]}>
            <meshPhysicalMaterial color="#1d3d8f" roughness={0.3} clearcoat={1} clearcoatRoughness={0.15} />
          </mesh>
        ))}
      </group>
      <group ref={orbite}>
        {ZELLIGES.map((z, i) => (
          <mesh key={i} ref={(m) => { carreaux.current[i] = m; }} geometry={geo.zellige}>
            <meshPhysicalMaterial color={z.couleur} roughness={0.25} clearcoat={1} clearcoatRoughness={0.1} metalness={z.couleur === "#d9a62a" ? 0.6 : 0} />
          </mesh>
        ))}
      </group>
      <mesh position={[0, -1.53, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={-1}>
        <planeGeometry args={[3.2, 3.2]} />
        <meshBasicMaterial map={ombre} transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

/** Scène complète. Chargée uniquement côté client (next/dynamic, ssr: false). */
export default function MedinaVaseScene({ onReady }: { onReady?: () => void }) {
  const [dpr, setDpr] = useState(1.5);
  return (
    <Canvas
      dpr={[1, dpr]}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      camera={{ position: [0, 0, 8], fov: FOV, near: 0.1, far: 50 }}
      onCreated={({ gl }) => {
        gl.setClearColor(0x000000, 0);
        requestAnimationFrame(() => onReady?.());
      }}
      style={{ pointerEvents: "none" }}
      aria-hidden
    >
      <PerformanceMonitor onDecline={() => setDpr(1)} onIncline={() => setDpr(1.75)} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[4, 6, 5]} intensity={2.3} color="#ffe2b8" />
      <directionalLight position={[-5, 2, -4]} intensity={1.1} color="#9db7ff" />
      <pointLight position={[0, -2, 4]} intensity={6} distance={10} color="#ffb98a" />
      {/* Environnement généré localement (aucun fichier HDR téléchargé) pour les reflets de l'émail et de l'or. */}
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={2.2} color="#fff3dd" position={[0, 4, 3]} scale={[8, 3, 1]} />
        <Lightformer form="rect" intensity={1.4} color="#ffd29a" position={[-5, 1, 2]} rotation-y={Math.PI / 2} scale={[4, 6, 1]} />
        <Lightformer form="ring" intensity={1.2} color="#bcd0ff" position={[5, 2, -2]} scale={2} />
      </Environment>
      <Jarre />
    </Canvas>
  );
}
