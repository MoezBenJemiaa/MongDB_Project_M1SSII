"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { CanvasMedina } from "./CanvasMedina";
import type { RenduScene } from "./Hero3D";
import { avancerInertie, PALETTE, textureCanvas, textureOmbre } from "./interaction";

/**
 * Page « Artisans » : le tour du potier.
 * Une motte d'argile tourne sur le plateau et prend forme sous nos yeux :
 * motte → cylindre → bol → vase → jarre. La forme est recalculée à chaque
 * image (profil interpolé, géométrie de révolution mise à jour) ; le
 * défilement fait avancer le façonnage (et le fait reculer en remontant) ;
 * glisser accélère le tour ; des éclats de barbotine s'échappent du bord.
 */

const { damp, smootherstep } = THREE.MathUtils;
const POINTS = 48;
const SEGMENTS = 72;

/** Profils (rayon, hauteur) des étapes de façonnage, de la base au sommet. */
const ETAPES: Array<Array<[number, number]>> = [
  // Motte
  [[0, 0], [0.55, 0], [0.68, 0.12], [0.7, 0.3], [0.62, 0.5], [0.42, 0.66], [0.18, 0.73], [0, 0.74]],
  // Cylindre monté
  [[0, 0], [0.5, 0], [0.5, 0.15], [0.47, 0.5], [0.45, 0.9], [0.44, 1.2], [0.4, 1.24], [0.33, 1.22]],
  // Bol
  [[0, 0], [0.34, 0], [0.48, 0.12], [0.7, 0.36], [0.84, 0.6], [0.9, 0.78], [0.86, 0.8], [0.76, 0.66]],
  // Vase
  [[0, 0], [0.34, 0], [0.52, 0.2], [0.62, 0.5], [0.5, 0.92], [0.3, 1.2], [0.28, 1.42], [0.36, 1.56]],
  // Jarre
  [[0, 0], [0.36, 0], [0.62, 0.22], [0.78, 0.55], [0.74, 0.9], [0.5, 1.18], [0.32, 1.32], [0.36, 1.46]]
];

const echantillonner = (profil: Array<[number, number]>) =>
  new THREE.SplineCurve(profil.map(([r, h]) => new THREE.Vector2(r, h))).getSpacedPoints(POINTS - 1);
const PROFILS = ETAPES.map(echantillonner);

function Argile({ etat, reduit }: { etat: RenduScene["etat"]; reduit: boolean }) {
  const geometrie = useMemo(() => {
    const g = new THREE.LatheGeometry(PROFILS[0], SEGMENTS);
    (g.attributes.position as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
    return g;
  }, []);
  // Stries de tournage : lignes horizontales irrégulières + traînées obliques pour lire la rotation.
  const texture = useMemo(
    () =>
      textureCanvas(512, 256, (ctx, l, h) => {
        ctx.fillStyle = "#a65c38";
        ctx.fillRect(0, 0, l, h);
        for (let y = 0; y < h; y += 5) {
          ctx.fillStyle = `rgba(${y % 15 ? "70,30,14" : "214,150,110"},${0.12 + ((y * 7) % 11) / 60})`;
          ctx.fillRect(0, y, l, 2);
        }
        for (let i = 0; i < 40; i++) {
          const x = (i * 97) % l;
          const y = (i * 53) % h;
          ctx.strokeStyle = "rgba(230,170,130,0.25)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + 60, y + 6);
          ctx.stroke();
        }
      }),
    []
  );
  const maillage = useRef<THREE.Mesh>(null);
  const progression = useRef(0);
  const courant = useMemo(() => PROFILS[0].map((p) => p.clone()), []);

  useFrame((state, delta) => {
    const temps = reduit ? 0 : state.clock.elapsedTime;
    // Façonnage : piloté par le défilement + une lente respiration automatique.
    const cible = reduit ? 3 : Math.min(ETAPES.length - 1, etat.defilement * 5.2 + (Math.sin(temps * 0.22) * 0.5 + 0.5) * 1.6 + 0.4);
    progression.current = reduit ? cible : damp(progression.current, cible, 1.6, delta);
    const p = progression.current;
    const i = Math.min(ETAPES.length - 2, Math.floor(p));
    const f = smootherstep(p - i, 0, 1);
    const a = PROFILS[i];
    const b = PROFILS[i + 1];
    for (let k = 0; k < POINTS; k++) courant[k].set(a[k].x + (b[k].x - a[k].x) * f, a[k].y + (b[k].y - a[k].y) * f);

    // Réécriture des sommets dans l'ordre de LatheGeometry (segment, puis point du profil).
    const pos = geometrie.attributes.position as THREE.BufferAttribute;
    let n = 0;
    for (let s = 0; s <= SEGMENTS; s++) {
      const phi = (s / SEGMENTS) * Math.PI * 2;
      const sin = Math.sin(phi);
      const cos = Math.cos(phi);
      // Légère ondulation de la main du potier.
      const onde = reduit ? 0 : Math.sin(phi * 3 + temps * 2) * 0.006;
      for (let k = 0; k < POINTS; k++) {
        const r = courant[k].x + (k > 2 ? onde : 0);
        pos.setXYZ(n++, r * sin, courant[k].y, r * cos);
      }
    }
    pos.needsUpdate = true;
    geometrie.computeVertexNormals();
    if (maillage.current) maillage.current.rotation.y -= delta * (reduit ? 0 : 5 + Math.abs(etat.vitesse) * 1.5);
  });

  return (
    <mesh ref={maillage} geometry={geometrie} position={[0, 0.12, 0]}>
      <meshPhysicalMaterial map={texture} roughness={0.42} clearcoat={0.7} clearcoatRoughness={0.35} side={THREE.DoubleSide} />
    </mesh>
  );
}

/** Éclats de barbotine projetés tangentiellement depuis le bord de l'argile. */
function Eclats({ reduit }: { reduit: boolean }) {
  const N = 26;
  const ref = useRef<THREE.InstancedMesh>(null);
  const particules = useMemo(
    () => Array.from({ length: N }, (_, i) => ({ age: (i / N) * 1.4, vie: 1.4, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 })),
    []
  );
  const m = useMemo(() => new THREE.Object3D(), []);
  useFrame((_, delta) => {
    if (!ref.current || reduit) return;
    particules.forEach((p, i) => {
      p.age += delta;
      if (p.age > p.vie) {
        const a = Math.random() * Math.PI * 2;
        const h = 0.35 + Math.random() * 0.6;
        p.age = 0;
        p.x = Math.sin(a) * 0.6;
        p.z = Math.cos(a) * 0.6;
        p.y = h;
        // Tangente au cercle (sens de rotation) + un peu vers l'extérieur.
        p.vx = Math.cos(a) * -1.4 + Math.sin(a) * 0.5;
        p.vz = Math.sin(a) * 1.4 + Math.cos(a) * 0.5;
        p.vy = 0.6 + Math.random() * 0.6;
      }
      p.vy -= 3.2 * delta;
      p.x += p.vx * delta;
      p.y += p.vy * delta;
      p.z += p.vz * delta;
      const s = Math.max(0, 1 - p.age / p.vie) * 0.035;
      m.position.set(p.x, Math.max(0.05, p.y), p.z);
      m.scale.setScalar(p.y < 0.06 ? 0 : s);
      m.updateMatrix();
      ref.current!.setMatrixAt(i, m.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, N]} visible={!reduit}>
      <sphereGeometry args={[1, 8, 6]} />
      <meshStandardMaterial color="#b36a44" roughness={0.5} />
    </instancedMesh>
  );
}

function Tour({ etat, reduit }: { etat: RenduScene["etat"]; reduit: boolean }) {
  const ombre = useMemo(() => textureOmbre(0.55), []);
  const plateau = useRef<THREE.Group>(null);
  const scene = useRef<THREE.Group>(null);
  const rayons = useMemo(
    () =>
      textureCanvas(256, 256, (ctx, l, h) => {
        ctx.fillStyle = "#8d8f94";
        ctx.fillRect(0, 0, l, h);
        ctx.strokeStyle = "rgba(255,255,255,0.18)";
        for (let r = 10; r < 128; r += 9) {
          ctx.beginPath();
          ctx.arc(l / 2, h / 2, r, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.strokeStyle = "rgba(20,20,20,0.35)";
        ctx.lineWidth = 3;
        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          ctx.moveTo(l / 2, h / 2);
          ctx.lineTo(l / 2 + Math.cos((i * Math.PI) / 2) * 128, h / 2 + Math.sin((i * Math.PI) / 2) * 128);
          ctx.stroke();
        }
      }),
    []
  );
  const plateauMateriaux = useMemo(
    () => [
      new THREE.MeshStandardMaterial({ color: "#7c7e83", metalness: 0.8, roughness: 0.35 }),
      new THREE.MeshStandardMaterial({ map: rayons, metalness: 0.7, roughness: 0.4 }),
      new THREE.MeshStandardMaterial({ color: "#555" })
    ],
    [rayons]
  );

  useFrame((state, delta) => {
    avancerInertie(etat, delta);
    if (plateau.current && !reduit) plateau.current.rotation.y -= delta * (5 + Math.abs(etat.vitesse) * 1.5);
    if (scene.current) scene.current.rotation.y = damp(scene.current.rotation.y, etat.angle * 0.35 + etat.pointeur.x * 0.25, 3, delta);
    const cam = state.camera;
    cam.position.y = damp(cam.position.y, 1.7 - etat.pointeur.y * 0.35 + etat.defilement * 0.8, 3, delta);
    cam.position.z = damp(cam.position.z, 4.9 - etat.defilement * 0.6, 3, delta);
    cam.lookAt(0, 0.55, 0);
  });

  return (
    <group ref={scene}>
      {/* Bac de projection en terre cuite */}
      <mesh position={[0, -0.05, 0]}>
        <cylinderGeometry args={[1.55, 1.45, 0.42, 64, 1, true]} />
        <meshStandardMaterial color={PALETTE.terre} roughness={0.85} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.16, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.55, 0.04, 10, 96]} />
        <meshStandardMaterial color="#8e4a2c" roughness={0.7} />
      </mesh>
      <mesh position={[0, -0.25, 0]}>
        <cylinderGeometry args={[1.45, 1.45, 0.04, 64]} />
        <meshStandardMaterial color="#6b3a24" roughness={0.9} />
      </mesh>
      {/* Girelle tournante */}
      <group ref={plateau}>
        <mesh position={[0, 0.06, 0]} material={plateauMateriaux}>
          <cylinderGeometry args={[0.95, 0.92, 0.1, 64]} />
        </mesh>
      </group>
      <Argile etat={etat} reduit={reduit} />
      <Eclats reduit={reduit} />
      {/* Bâti en bois */}
      <mesh position={[0, -0.75, 0]}>
        <cylinderGeometry args={[1.25, 1.6, 0.95, 48]} />
        <meshStandardMaterial color="#3d2617" roughness={0.8} />
      </mesh>
      <mesh position={[0, -1.24, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[6, 6]} />
        <meshBasicMaterial map={ombre} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      {/* Éclairage d'atelier : lampe chaude au-dessus du tour */}
      <pointLight position={[0.8, 2.6, 1.2]} intensity={9} distance={7} color="#ffcf99" />
    </group>
  );
}

export default function AtelierScene({ etat, actif, reduit, onPret }: RenduScene) {
  return (
    <CanvasMedina actif={actif} reduit={reduit} onPret={onPret} ambiance="nuit" camera={{ position: [0, 1.7, 4.9], fov: 36 }}>
      <Tour etat={etat} reduit={reduit} />
    </CanvasMedina>
  );
}
