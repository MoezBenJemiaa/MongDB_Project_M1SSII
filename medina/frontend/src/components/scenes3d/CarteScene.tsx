"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { CanvasMedina } from "./CanvasMedina";
import type { RenduScene } from "./Hero3D";
import { avancerInertie, PALETTE, textureOmbre } from "./interaction";

/**
 * Page « Carte des boutiques » : les boutiques en relief.
 * Chaque épingle est placée à partir des coordonnées RÉELLES de la base
 * (`adresse.localisation`) — aucune position inventée, aucun contour dessiné à
 * la main : le plateau porte seulement le quadrillage des degrés de latitude et
 * de longitude couvrant les boutiques. La hauteur d'une épingle suit son nombre
 * de produits ; or = boutique certifiée, terre cuite = boutique.
 * Les épingles s'élèvent en cascade (à nouveau quand un filtre change la
 * liste) ; la boutique choisie dans la liste s'illumine et la caméra s'y
 * dirige ; le défilement incline la vue ; le glisser fait pivoter le plateau.
 */

export interface PointCarte {
  id: string;
  latitude: number;
  longitude: number;
  certifie: boolean;
  produits: number;
}

const { damp } = THREE.MathUtils;
const LARGEUR = 4.6;

function projection(points: PointCarte[]) {
  if (!points.length) return { proj: () => [0, 0] as [number, number], lignes: [] as Array<[number, number, number, number]>, profondeur: 3 };
  const lats = points.map((p) => p.latitude);
  const lons = points.map((p) => p.longitude);
  const [latMin, latMax] = [Math.floor(Math.min(...lats)), Math.ceil(Math.max(...lats))];
  const [lonMin, lonMax] = [Math.floor(Math.min(...lons)), Math.ceil(Math.max(...lons))];
  const latC = (latMin + latMax) / 2;
  const lonC = (lonMin + lonMax) / 2;
  const k = Math.cos((latC * Math.PI) / 180); // équirectangulaire corrigée
  const etendue = Math.max((lonMax - lonMin) * k, latMax - latMin);
  const echelle = LARGEUR / Math.max(etendue, 1e-6);
  const proj = (lat: number, lon: number): [number, number] => [(lon - lonC) * k * echelle, -(lat - latC) * echelle];
  // Graticule : une ligne par degré entier.
  const lignes: Array<[number, number, number, number]> = [];
  for (let lat = latMin; lat <= latMax; lat++) {
    const [x1, z] = proj(lat, lonMin);
    const [x2] = proj(lat, lonMax);
    lignes.push([x1, z, x2, z]);
  }
  for (let lon = lonMin; lon <= lonMax; lon++) {
    const [x, z1] = proj(latMin, lon);
    const [, z2] = proj(latMax, lon);
    lignes.push([x, z1, x, z2]);
  }
  const [, zHaut] = proj(latMax, lonC);
  const [, zBas] = proj(latMin, lonC);
  const [xG] = proj(latC, lonMin);
  const [xD] = proj(latC, lonMax);
  return { proj, lignes, profondeur: Math.abs(zBas - zHaut), largeur: Math.abs(xD - xG) };
}

function Epingle({
  x,
  z,
  hauteur,
  certifie,
  choisie,
  retard,
  reduit
}: {
  x: number;
  z: number;
  hauteur: number;
  certifie: boolean;
  choisie: boolean;
  retard: number;
  reduit: boolean;
}) {
  const tige = useRef<THREE.Group>(null);
  const anneau = useRef<THREE.Mesh>(null);
  const tete = useRef<THREE.MeshStandardMaterial>(null);
  const boule = useRef<THREE.Mesh>(null);
  const naissance = useRef<number | null>(null);
  const couleur = certifie ? PALETTE.or : PALETTE.terre;

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    if (naissance.current === null) naissance.current = t;
    const age = t - naissance.current - retard;
    const croissance = reduit ? 1 : THREE.MathUtils.clamp(age * 2.2, 0, 1);
    const elan = croissance < 1 ? 1 - Math.pow(1 - croissance, 3) : 1;
    if (tige.current) {
      const cible = elan * (choisie ? 1.25 : 1);
      tige.current.scale.y = reduit ? cible : damp(tige.current.scale.y, cible, 8, delta);
    }
    if (anneau.current) {
      const cycle = reduit ? 0.5 : ((t * 0.8 + retard * 3) % 1);
      anneau.current.scale.setScalar(0.06 + cycle * (choisie ? 0.32 : 0.18));
      (anneau.current.material as THREE.MeshBasicMaterial).opacity = (1 - cycle) * (choisie ? 0.9 : 0.45) * elan;
    }
    if (tete.current) tete.current.emissiveIntensity = damp(tete.current.emissiveIntensity, choisie ? 2.4 : 0.15, 6, delta);
    if (boule.current) boule.current.scale.setScalar(damp(boule.current.scale.x, choisie ? 2 : 1, 6, delta));
  });

  return (
    <group position={[x, 0.09, z]}>
      <group ref={tige} scale={[1, 0.001, 1]}>
        <mesh position={[0, hauteur / 2, 0]}>
          <cylinderGeometry args={[0.012, 0.018, hauteur, 8]} />
          <meshStandardMaterial color={couleur} metalness={certifie ? 0.9 : 0.2} roughness={0.35} />
        </mesh>
        <mesh ref={boule} position={[0, hauteur, 0]}>
          <sphereGeometry args={[0.055, 20, 14]} />
          <meshStandardMaterial ref={tete} color={couleur} emissive={couleur} emissiveIntensity={0.15} metalness={certifie ? 0.8 : 0.1} roughness={0.3} />
        </mesh>
      </group>
      <mesh ref={anneau} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
        <ringGeometry args={[0.8, 1, 40]} />
        <meshBasicMaterial color={couleur} transparent opacity={0.4} depthWrite={false} toneMapped={false} />
      </mesh>
      {choisie && (
        <mesh position={[0, 0.9, 0]}>
          <cylinderGeometry args={[0.05, 0.16, 1.8, 20, 1, true]} />
          <meshBasicMaterial color={couleur} transparent opacity={0.4} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>
      )}
    </group>
  );
}

function Plateau({ etat, reduit, points, selection }: { etat: RenduScene["etat"]; reduit: boolean; points: PointCarte[]; selection: string | null }) {
  const ombre = useMemo(() => textureOmbre(0.45), []);
  const groupe = useRef<THREE.Group>(null);
  const visee = useRef(new THREE.Vector3());
  const { proj, lignes, profondeur, largeur } = useMemo(() => projection(points), [points]);
  const maxProduits = Math.max(1, ...points.map((p) => p.produits));
  const graticule = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(lignes.flatMap(([x1, z1, x2, z2]) => [x1, 0.091, z1, x2, 0.091, z2]), 3));
    return g;
  }, [lignes]);
  const choisi = points.find((p) => p.id === selection);

  useFrame((state, delta) => {
    avancerInertie(etat, delta);
    const temps = reduit ? 0 : state.clock.elapsedTime;
    if (groupe.current) groupe.current.rotation.y = etat.angle + Math.sin(temps * 0.25) * 0.12;
    // La caméra vise la boutique choisie (repère local tourné avec le plateau).
    const cible = new THREE.Vector3();
    if (choisi && groupe.current) {
      const [x, z] = proj(choisi.latitude, choisi.longitude);
      cible.set(x, 0, z).applyEuler(groupe.current.rotation);
    }
    visee.current.lerp(cible, 1 - Math.exp(-3 * delta));
    const d = etat.defilement;
    const cam = state.camera;
    // Écran étroit : la caméra recule pour garder tout le plateau dans le cadre.
    const recul = Math.max(1, 1.6 / (state.size.width / Math.max(1, state.size.height))) * (choisi ? 0.62 : 1);
    cam.position.x = damp(cam.position.x, visee.current.x + etat.pointeur.x * 0.5, 2.5, delta);
    cam.position.y = damp(cam.position.y, (4.3 - d * 1.8) * recul - etat.pointeur.y * 0.3, 2.5, delta);
    cam.position.z = damp(cam.position.z, visee.current.z + (5.2 + d * 0.9) * recul, 2.5, delta);
    cam.lookAt(visee.current.x, 0, visee.current.z);
  });

  const marge = 0.45;
  return (
    <group ref={groupe}>
      <RoundedBox args={[(largeur ?? LARGEUR) + marge * 2, 0.16, profondeur + marge * 2]} radius={0.07} smoothness={4} position={[0, 0, 0]}>
        <meshStandardMaterial color="#13244a" roughness={0.55} metalness={0.15} />
      </RoundedBox>
      <lineSegments geometry={graticule}>
        <lineBasicMaterial color={PALETTE.or} transparent opacity={0.35} />
      </lineSegments>
      {points.map((p) => {
        const [x, z] = proj(p.latitude, p.longitude);
        return (
          <Epingle
            key={p.id}
            x={x}
            z={z}
            hauteur={0.25 + (p.produits / maxProduits) * 0.75}
            certifie={p.certifie}
            choisie={p.id === selection}
            retard={Math.hypot(x, z) * 0.12}
            reduit={reduit}
          />
        );
      })}
      <mesh position={[0, -0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[9, 9]} />
        <meshBasicMaterial map={ombre} transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

export default function CarteScene({ etat, actif, reduit, onPret, points, selection }: RenduScene & { points: PointCarte[]; selection: string | null }) {
  return (
    <CanvasMedina actif={actif} reduit={reduit} onPret={onPret} camera={{ position: [0, 4.3, 5.2], fov: 40 }}>
      <Plateau etat={etat} reduit={reduit} points={points} selection={selection} />
    </CanvasMedina>
  );
}
