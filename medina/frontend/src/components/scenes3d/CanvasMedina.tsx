"use client";

import { ReactNode, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";

/** Mouvement réduit (rendu à la demande) : quelques images pour que la scène se pose, puis plus rien. */
function Stabiliser({ actif }: { actif: boolean }) {
  const images = useRef(0);
  useFrame(({ invalidate }) => {
    if (actif && images.current++ < 90) invalidate();
  });
  return null;
}

/**
 * Canvas commun : fond transparent, DPR adaptatif, éclairage chaud/froid et
 * environnement de reflets généré localement (aucun fichier HDR téléchargé).
 * `actif` = false suspend complètement le rendu ; `reduit` = une image fixe.
 */
export function CanvasMedina({
  children,
  actif,
  reduit,
  onPret,
  camera,
  ambiance = "jour"
}: {
  children: ReactNode;
  actif: boolean;
  reduit: boolean;
  onPret: () => void;
  camera: { position: [number, number, number]; fov: number };
  ambiance?: "jour" | "nuit";
}) {
  const [dpr, setDpr] = useState(1.5);
  const nuit = ambiance === "nuit";
  return (
    <Canvas
      dpr={[1, dpr]}
      frameloop={!actif ? "never" : reduit ? "demand" : "always"}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      camera={{ ...camera, near: 0.1, far: 60 }}
      onCreated={({ gl }) => {
        gl.setClearColor(0x000000, 0);
        requestAnimationFrame(() => onPret());
      }}
      style={{ pointerEvents: "none" }}
    >
      <PerformanceMonitor onDecline={() => setDpr(1)} onIncline={() => setDpr(1.75)} />
      <ambientLight intensity={nuit ? 0.25 : 0.4} />
      <directionalLight position={[4, 7, 5]} intensity={nuit ? 2.6 : 2.2} color="#ffe2b8" />
      <directionalLight position={[-5, 3, -4]} intensity={nuit ? 1.6 : 1} color="#9db7ff" />
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={2.2} color="#fff3dd" position={[0, 4, 3]} scale={[8, 3, 1]} />
        <Lightformer form="rect" intensity={1.4} color="#ffd29a" position={[-5, 1, 2]} rotation-y={Math.PI / 2} scale={[4, 6, 1]} />
        <Lightformer form="ring" intensity={1.2} color="#bcd0ff" position={[5, 2, -2]} scale={2} />
      </Environment>
      {children}
      <Stabiliser actif={reduit} />
    </Canvas>
  );
}
