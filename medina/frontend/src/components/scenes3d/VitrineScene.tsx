"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Sparkles } from "@react-three/drei";
import { CanvasMedina } from "./CanvasMedina";
import type { RenduScene } from "./Hero3D";
import { avancerInertie, PALETTE, textureCanvas, textureOmbre } from "./interaction";

/**
 * Page « Boutique » : un présentoir tournant de souk.
 * Cinq objets artisanaux modélisés procéduralement (tajine, lanterne ajourée,
 * pile de foutas, bouteille d'huile d'olive, assiette de Nabeul) sur un plateau
 * en bois. Le défilement fait tourner le présentoir et rapproche la caméra ;
 * l'objet placé face au visiteur se soulève ; le glisser fait tourner le
 * plateau avec inertie ; la souris incline la vue.
 */

const { damp } = THREE.MathUtils;
const RAYON = 1.38;

const lathe = (pts: Array<[number, number]>, segments = 64) =>
  new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([r, h]) => new THREE.Vector2(r, h))).getSpacedPoints(60), segments);

/** Bandes horizontales (sur un tour : anneaux). */
const bandes = (couleurs: Array<[string, number]>) =>
  textureCanvas(16, 512, (ctx, l, h) => {
    let y = 0;
    for (const [c, part] of couleurs) {
      ctx.fillStyle = c;
      ctx.fillRect(0, y, l, part * h + 1);
      y += part * h;
    }
  });

function texturesVitrine() {
  const tajineCouvercle = bandes([
    [PALETTE.cobalt, 0.08],
    [PALETTE.jaune, 0.03],
    [PALETTE.terre, 0.42],
    [PALETTE.creme, 0.04],
    [PALETTE.vert, 0.1],
    [PALETTE.creme, 0.04],
    [PALETTE.terre, 0.29]
  ]);
  const tajineBase = bandes([
    [PALETTE.terre, 0.55],
    [PALETTE.cobalt, 0.15],
    [PALETTE.terre, 0.3]
  ]);
  const fouta = (fond: string, raie: string) =>
    textureCanvas(256, 64, (ctx, l, h) => {
      ctx.fillStyle = fond;
      ctx.fillRect(0, 0, l, h);
      for (let x = 0; x < l; x += 32) {
        ctx.fillStyle = raie;
        ctx.fillRect(x + 6, 0, 8, h);
        ctx.fillStyle = PALETTE.creme;
        ctx.fillRect(x + 18, 0, 3, h);
      }
    });
  // Lanterne : métal ajouré (trous en étoile), transparence par alphaTest.
  const ajoure = textureCanvas(256, 256, (ctx, l, h) => {
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, l, h);
    ctx.fillStyle = "#000";
    for (let y = 16; y < h; y += 32)
      for (let x = (y / 32) % 2 ? 16 : 0; x < l + 16; x += 32) {
        ctx.beginPath();
        for (let i = 0; i < 16; i++) {
          const a = (i * Math.PI) / 8;
          const r = i % 2 ? 4 : 9;
          ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
        }
        ctx.fill();
      }
  }, [2, 2]);
  // Assiette : rosace de Nabeul.
  const assiette = textureCanvas(512, 512, (ctx) => {
    const c = 256;
    const disque = (r: number, couleur: string) => {
      ctx.beginPath();
      ctx.arc(c, c, r, 0, Math.PI * 2);
      ctx.fillStyle = couleur;
      ctx.fill();
    };
    disque(256, PALETTE.cobalt);
    disque(236, PALETTE.creme);
    for (let i = 0; i < 16; i++) {
      ctx.save();
      ctx.translate(c, c);
      ctx.rotate((i * Math.PI) / 8);
      ctx.beginPath();
      ctx.ellipse(0, -170, 22, 52, 0, 0, Math.PI * 2);
      ctx.fillStyle = i % 2 ? PALETTE.vert : PALETTE.cobaltClair;
      ctx.fill();
      ctx.restore();
    }
    disque(110, PALETTE.cobalt);
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8 - Math.PI / 2;
      const r = i % 2 ? 58 : 96;
      ctx.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = PALETTE.creme;
    ctx.fill();
    disque(26, PALETTE.jaune);
  });
  const bois = textureCanvas(512, 512, (ctx, l, h) => {
    ctx.fillStyle = "#7b4a2a";
    ctx.fillRect(0, 0, l, h);
    for (let r = 8; r < 360; r += 7 + Math.sin(r) * 3) {
      ctx.beginPath();
      ctx.arc(l / 2, h / 2, r, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${r % 3 ? "60,32,16" : "150,96,58"},0.35)`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  });
  return { tajineCouvercle, tajineBase, foutas: [fouta("#c8553d", PALETTE.cobalt), fouta("#2f6f8f", PALETTE.jaune), fouta("#e2c290", PALETTE.terre)], ajoure, assiette, bois };
}

function Tajine({ t }: { t: ReturnType<typeof texturesVitrine> }) {
  const geo = useMemo(
    () => ({
      base: lathe([[0, 0], [0.42, 0], [0.5, 0.04], [0.56, 0.12], [0.58, 0.16]]),
      couvercle: lathe([[0.54, 0.16], [0.46, 0.26], [0.3, 0.46], [0.16, 0.72], [0.08, 0.92], [0.1, 1.0], [0.07, 1.06], [0, 1.08]])
    }),
    []
  );
  return (
    <group scale={0.82}>
      <mesh geometry={geo.base}>
        <meshPhysicalMaterial map={t.tajineBase} roughness={0.35} clearcoat={0.8} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={geo.couvercle}>
        <meshPhysicalMaterial map={t.tajineCouvercle} roughness={0.3} clearcoat={1} clearcoatRoughness={0.15} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

function Lanterne({ t, reduit }: { t: ReturnType<typeof texturesVitrine>; reduit: boolean }) {
  const flamme = useRef<THREE.PointLight>(null);
  useFrame(({ clock }) => {
    if (flamme.current && !reduit) flamme.current.intensity = 2.2 + Math.sin(clock.elapsedTime * 9) * 0.25 + Math.sin(clock.elapsedTime * 23) * 0.15;
  });
  const laiton = <meshStandardMaterial color={PALETTE.or} metalness={1} roughness={0.28} />;
  return (
    <group scale={0.9}>
      <mesh position={[0, 0.03, 0]}>
        <cylinderGeometry args={[0.26, 0.3, 0.06, 6]} />
        {laiton}
      </mesh>
      <mesh position={[0, 0.42, 0]}>
        <cylinderGeometry args={[0.26, 0.26, 0.72, 6, 1, true]} />
        <meshStandardMaterial color={PALETTE.or} metalness={1} roughness={0.3} alphaMap={t.ajoure} alphaTest={0.5} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.78, 0]}>
        <coneGeometry args={[0.3, 0.3, 6]} />
        {laiton}
      </mesh>
      <mesh position={[0, 0.98, 0]}>
        <sphereGeometry args={[0.05, 16, 12]} />
        {laiton}
      </mesh>
      <mesh position={[0, 1.08, 0]} rotation={[0, 0, Math.PI / 2]}>
        <torusGeometry args={[0.06, 0.012, 8, 24]} />
        {laiton}
      </mesh>
      <mesh position={[0, 0.36, 0]}>
        <sphereGeometry args={[0.07, 16, 12]} />
        <meshBasicMaterial color="#ffd27a" toneMapped={false} />
      </mesh>
      <pointLight ref={flamme} position={[0, 0.4, 0]} intensity={2.2} distance={2.2} color="#ffb24d" />
    </group>
  );
}

function Foutas({ t }: { t: ReturnType<typeof texturesVitrine> }) {
  return (
    <group>
      {t.foutas.map((tex, i) => (
        <mesh key={i} position={[0, 0.07 + i * 0.13, 0]} rotation={[0, i * 0.18 - 0.15, 0]}>
          <boxGeometry args={[0.66, 0.12, 0.42]} />
          <meshStandardMaterial map={tex} roughness={0.95} />
        </mesh>
      ))}
    </group>
  );
}

function Bouteille() {
  const geo = useMemo(
    () => ({
      verre: lathe([[0, 0], [0.18, 0], [0.2, 0.04], [0.2, 0.5], [0.16, 0.62], [0.07, 0.74], [0.06, 0.92], [0.07, 0.95]], 48),
      huile: lathe([[0, 0.02], [0.17, 0.02], [0.18, 0.05], [0.18, 0.46], [0.13, 0.58], [0, 0.58]], 48)
    }),
    []
  );
  return (
    <group scale={1.05}>
      <mesh geometry={geo.huile}>
        <meshStandardMaterial color="#b49a1e" roughness={0.2} emissive="#3a3000" />
      </mesh>
      <mesh geometry={geo.verre}>
        <meshPhysicalMaterial color="#cfe3c8" transparent opacity={0.35} roughness={0.05} clearcoat={1} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.98, 0]}>
        <cylinderGeometry args={[0.055, 0.05, 0.1, 16]} />
        <meshStandardMaterial color="#a77a4c" roughness={0.9} />
      </mesh>
    </group>
  );
}

function Assiette({ t }: { t: ReturnType<typeof texturesVitrine> }) {
  const materiaux = useMemo(
    () => [
      new THREE.MeshPhysicalMaterial({ color: PALETTE.creme, roughness: 0.3, clearcoat: 1 }),
      new THREE.MeshPhysicalMaterial({ map: t.assiette, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 }),
      new THREE.MeshPhysicalMaterial({ color: PALETTE.creme, roughness: 0.4 })
    ],
    [t]
  );
  return (
    <group>
      {/* Chevalet */}
      <mesh position={[0, 0.2, -0.12]} rotation={[0.35, 0, 0]}>
        <boxGeometry args={[0.05, 0.42, 0.03]} />
        <meshStandardMaterial color="#5a3a22" />
      </mesh>
      <mesh position={[0, 0.48, 0]} rotation={[Math.PI / 2 - 0.25, 0, 0]} material={materiaux}>
        <cylinderGeometry args={[0.46, 0.4, 0.05, 64]} />
      </mesh>
    </group>
  );
}

function Presentoir({ etat, reduit }: { etat: RenduScene["etat"]; reduit: boolean }) {
  const t = useMemo(texturesVitrine, []);
  const ombre = useMemo(() => textureOmbre(0.5), []);
  const plateau = useRef<THREE.Group>(null);
  const objets = useRef<Array<THREE.Group | null>>([]);
  const vue = useRef<THREE.Group>(null);

  const elements = useMemo(
    () => [
      (k: number) => <Tajine key={k} t={t} />,
      (k: number) => <Lanterne key={k} t={t} reduit={reduit} />,
      (k: number) => <Foutas key={k} t={t} />,
      (k: number) => <Bouteille key={k} />,
      (k: number) => <Assiette key={k} t={t} />
    ],
    [t, reduit]
  );

  useFrame((state, delta) => {
    const temps = reduit ? 0 : state.clock.elapsedTime;
    avancerInertie(etat, delta);
    const d = etat.defilement;
    const rotation = temps * 0.18 + d * Math.PI * 1.4 + etat.angle;
    if (plateau.current) plateau.current.rotation.y = rotation;

    // L'objet le plus proche du visiteur (axe +z) se soulève légèrement.
    objets.current.forEach((g, i) => {
      if (!g) return;
      const a = (i / elements.length) * Math.PI * 2 + rotation;
      const face = Math.max(0, Math.cos(a));
      const cible = Math.pow(face, 6);
      g.position.y = damp(g.position.y, cible * 0.16 + (reduit ? 0 : Math.sin(temps * 1.6 + i) * 0.015), 6, delta);
      const s = damp(g.scale.x / 1.15, 1 + cible * 0.12, 6, delta);
      g.scale.setScalar(s * 1.15);
      // Chaque objet tourne doucement sur lui-même pour se montrer.
      g.rotation.y = -rotation + a * 0.15 + temps * 0.25;
    });

    if (vue.current) {
      vue.current.rotation.x = damp(vue.current.rotation.x, etat.pointeur.y * 0.08, 3, delta);
      vue.current.rotation.z = damp(vue.current.rotation.z, -etat.pointeur.x * 0.04, 3, delta);
    }
    const cam = state.camera;
    cam.position.x = damp(cam.position.x, etat.pointeur.x * 0.5, 2.5, delta);
    cam.position.y = damp(cam.position.y, 2.1 + d * 1.2, 3, delta);
    cam.position.z = damp(cam.position.z, 5.2 - d * 1.1, 3, delta);
    cam.lookAt(0, 0.12, 0);
  });

  return (
    <group ref={vue}>
      <group ref={plateau}>
        {/* Plateau tournant en bois cerclé de laiton */}
        <mesh position={[0, -0.03, 0]}>
          <cylinderGeometry args={[2, 2.05, 0.12, 96]} />
          <meshStandardMaterial map={t.bois} roughness={0.75} />
        </mesh>
        <mesh position={[0, 0.03, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[2.0, 0.025, 12, 128]} />
          <meshStandardMaterial color={PALETTE.or} metalness={1} roughness={0.25} />
        </mesh>
        {elements.map((creer, i) => {
          const a = (i / elements.length) * Math.PI * 2;
          return (
            <group key={i} position={[Math.sin(-a) * RAYON, 0.09, Math.cos(-a) * RAYON]}>
              <group ref={(g) => { objets.current[i] = g; }}>{creer(i)}</group>
            </group>
          );
        })}
      </group>
      {/* Socle fixe */}
      <mesh position={[0, -0.26, 0]}>
        <cylinderGeometry args={[1.2, 1.5, 0.34, 64]} />
        <meshStandardMaterial color="#2a1a10" roughness={0.6} />
      </mesh>
      <mesh position={[0, -0.44, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[6, 6]} />
        <meshBasicMaterial map={ombre} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      {!reduit && <Sparkles count={36} scale={[4.5, 2.4, 4.5]} position={[0, 1.2, 0]} size={2.2} speed={0.25} color="#f2c96b" opacity={0.7} />}
    </group>
  );
}

export default function VitrineScene({ etat, actif, reduit, onPret }: RenduScene) {
  return (
    <CanvasMedina actif={actif} reduit={reduit} onPret={onPret} camera={{ position: [0, 2.1, 4.9], fov: 38 }}>
      <Presentoir etat={etat} reduit={reduit} />
    </CanvasMedina>
  );
}
