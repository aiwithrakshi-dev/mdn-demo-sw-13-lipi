import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows } from "@react-three/drei";
import { SCENE_COLORS } from "./sceneColors";

type Mode = "hero" | "auth" | "onboarding";

function RibbonsAndPage({
  mode,
  isDark,
  progress = 0.65,
}: {
  mode: Mode;
  isDark: boolean;
  progress?: number;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const palette = isDark ? SCENE_COLORS.dark : SCENE_COLORS.light;

  const ribbonGeometries = useMemo(() => {
    const curves = [
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-3.2, 1.35, -0.4),
        new THREE.Vector3(-1.8, 0.85, 0.2),
        new THREE.Vector3(-0.7, 0.45, 0.05),
        new THREE.Vector3(0.45, 0.35, 0.03),
      ]),
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-3.4, 0.45, 0.3),
        new THREE.Vector3(-1.7, 0.18, -0.15),
        new THREE.Vector3(-0.65, 0.08, 0.04),
        new THREE.Vector3(0.55, 0.05, 0.03),
      ]),
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-3.1, -0.45, -0.25),
        new THREE.Vector3(-1.6, -0.28, 0.25),
        new THREE.Vector3(-0.6, -0.22, 0.05),
        new THREE.Vector3(0.48, -0.25, 0.03),
      ]),
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-3.3, -1.25, 0.15),
        new THREE.Vector3(-1.8, -0.82, -0.2),
        new THREE.Vector3(-0.65, -0.58, 0.04),
        new THREE.Vector3(0.4, -0.55, 0.03),
      ]),
    ];
    return curves.map((curve) => new THREE.TubeGeometry(curve, 40, 0.032, 8, false));
  }, []);

  useFrame((state) => {
    if (!groupRef.current) return;
    const t = state.clock.getElapsedTime();
    if (mode === "auth") {
      groupRef.current.rotation.y = Math.sin(t * 0.28) * 0.08;
      groupRef.current.position.y = Math.sin(t * 0.45) * 0.04;
    } else if (mode === "hero") {
      groupRef.current.rotation.y = -0.14 + progress * 0.2 + Math.sin(t * 0.35) * 0.04;
      groupRef.current.position.y = Math.sin(t * 0.5) * 0.03;
    } else {
      groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, 0.04, 0.06);
    }
  });

  return (
    <group ref={groupRef} position={[0.35, 0, 0]}>
      {/* Four muted language ribbons */}
      {ribbonGeometries.map((geo, i) => (
        <mesh key={i} geometry={geo}>
          <meshStandardMaterial
            color={palette.ribbons[i]}
            roughness={0.72}
            metalness={0.04}
          />
        </mesh>
      ))}

      {/* Clean notebook page */}
      <group position={[0.62, 0, 0]}>
        <mesh receiveShadow castShadow>
          <boxGeometry args={[1.95, 2.55, 0.04]} />
          <meshStandardMaterial color={palette.paper} roughness={0.92} metalness={0} />
        </mesh>
        {/* Clay vertical margin rule */}
        <mesh position={[-0.64, 0, 0.024]}>
          <planeGeometry args={[0.025, 2.53]} />
          <meshBasicMaterial color={palette.marginRule} />
        </mesh>
        {/* Subtle ruled text strokes */}
        {[0.72, 0.42, 0.12, -0.18, -0.48, -0.78].map((y, idx) => (
          <mesh key={idx} position={[0.14 - (idx % 2) * 0.1, y, 0.024]}>
            <planeGeometry args={[1.1 - (idx % 3) * 0.14, 0.022]} />
            <meshBasicMaterial color={palette.inkLine} transparent opacity={0.35} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

export default function LipiSceneCanvas({
  mode = "hero",
  isDark = false,
  progress = 0.65,
}: {
  mode?: Mode;
  isDark?: boolean;
  progress?: number;
}) {
  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 0.15, 4.4], fov: 36 }}
      frameloop={mode === "onboarding" ? "demand" : "always"}
      gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
      aria-label="Abstract illustration of four multilingual ribbons settling into one clean clinic notebook page"
    >
      <ambientLight intensity={0.85} />
      <directionalLight position={[3, 4, 5]} intensity={1.1} />
      <RibbonsAndPage mode={mode} isDark={isDark} progress={progress} />
      <ContactShadows
        position={[0.6, -1.55, 0]}
        opacity={isDark ? 0.45 : 0.2}
        scale={6}
        blur={2.2}
        far={3}
      />
    </Canvas>
  );
}
