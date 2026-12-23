import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { Theme } from "../hooks/useTheme";

interface AmbientScene3DProps {
  theme: Theme;
  className?: string;
}

function canUseWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl2") || canvas.getContext("webgl")),
    );
  } catch {
    return false;
  }
}

export function AmbientScene3D({ theme, className }: AmbientScene3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [supported, setSupported] = useState(true);
  const paletteRef = useRef<{
    primary: THREE.Color;
    secondary: THREE.Color;
    particles: THREE.Color;
    opacityScale: number;
  }>({
    primary: new THREE.Color(0x52e5b8),
    secondary: new THREE.Color(0x38bdf8),
    particles: new THREE.Color(0x7ef2cd),
    opacityScale: 1,
  });

  useEffect(() => {
    const p = paletteRef.current;
    if (theme === "light") {
      p.primary.setHex(0x0d9468);
      p.secondary.setHex(0x0284c7);
      p.particles.setHex(0x10b981);
      p.opacityScale = 0.6;
    } else {
      p.primary.setHex(0x52e5b8);
      p.secondary.setHex(0x38bdf8);
      p.particles.setHex(0x7ef2cd);
      p.opacityScale = 1;
    }
  }, [theme]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    if (!canUseWebGL()) {
      setSupported(false);
      return;
    }

    const reducedMotion = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const isNarrow = window.innerWidth < 768;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: !isNarrow,
        powerPreference: "low-power",
      });
    } catch {
      setSupported(false);
      return;
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || 620;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(46, width / Math.max(height, 1), 0.1, 100);
    camera.position.set(0, 0.2, 9.2);

    const group = new THREE.Group();
    scene.add(group);

    // Subtle ambient + directional glow lights
    const ambient = new THREE.AmbientLight(0xffffff, 0.8);
    scene.add(ambient);
    const pointEmerald = new THREE.PointLight(0x52e5b8, 22, 24);
    pointEmerald.position.set(4.5, 2.5, 4);
    scene.add(pointEmerald);
    const pointCyan = new THREE.PointLight(0x38bdf8, 16, 22);
    pointCyan.position.set(-4.5, -2.0, 3.5);
    scene.add(pointCyan);

    // 1. Primary sculpted wireframe icosahedron (subtle AI core motif)
    const icoGeo = new THREE.IcosahedronGeometry(2.15, 1);
    const icoMat = new THREE.MeshBasicMaterial({
      color: paletteRef.current.primary.clone(),
      wireframe: true,
      transparent: true,
      opacity: 0.2 * paletteRef.current.opacityScale,
    });
    const icoMesh = new THREE.Mesh(icoGeo, icoMat);
    icoMesh.position.set(3.15, 0.25, -1.2);
    group.add(icoMesh);

    // 2. Outer precision orbital torus ring
    const torusGeo = new THREE.TorusGeometry(3.1, 0.018, 12, 96);
    const torusMat = new THREE.MeshBasicMaterial({
      color: paletteRef.current.secondary.clone(),
      transparent: true,
      opacity: 0.28 * paletteRef.current.opacityScale,
    });
    const torusMesh = new THREE.Mesh(torusGeo, torusMat);
    torusMesh.position.set(3.15, 0.25, -1.2);
    torusMesh.rotation.x = Math.PI * 0.36;
    torusMesh.rotation.y = Math.PI * 0.14;
    group.add(torusMesh);

    // 3. Secondary counter-orbiting ring
    const ringGeo = new THREE.TorusGeometry(2.65, 0.012, 10, 72);
    const ringMat = new THREE.MeshBasicMaterial({
      color: paletteRef.current.primary.clone(),
      transparent: true,
      opacity: 0.22 * paletteRef.current.opacityScale,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.set(3.15, 0.25, -1.2);
    ringMesh.rotation.x = -Math.PI * 0.28;
    group.add(ringMesh);

    // 4. Floating glass-like octahedra distributed symmetrically
    const octGeo = new THREE.OctahedronGeometry(0.42, 0);
    const floaters: THREE.Mesh[] = [];
    const floaterPositions: [number, number, number][] = [
      [-4.1, 1.85, -1.4],
      [-2.8, -1.65, -0.6],
      [0.4, 2.35, -2.5],
      [4.7, -1.75, -0.8],
      [-0.6, -2.1, -2.2],
    ];
    for (let i = 0; i < floaterPositions.length; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: i % 2 === 0 ? 0x52e5b8 : 0x38bdf8,
        roughness: 0.25,
        metalness: 0.72,
        transparent: true,
        opacity: 0.42 * paletteRef.current.opacityScale,
        wireframe: i % 2 === 1,
      });
      const mesh = new THREE.Mesh(octGeo, mat);
      mesh.position.set(...floaterPositions[i]);
      const scale = 0.65 + (i % 3) * 0.35;
      mesh.scale.setScalar(scale);
      mesh.userData = {
        baseY: floaterPositions[i][1],
        speed: 0.45 + i * 0.14,
        phase: i * 1.4,
      };
      floaters.push(mesh);
      group.add(mesh);
    }

    // 5. Depth-layered particle constellation
    const particleCount = isNarrow ? 95 : 190;
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 18;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 10;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 8 - 1.5;
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: paletteRef.current.particles.clone(),
      size: isNarrow ? 0.055 : 0.048,
      transparent: true,
      opacity: 0.58 * paletteRef.current.opacityScale,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      const ny = (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
      pointer.targetX = nx * 0.45;
      pointer.targetY = ny * 0.3;
    };
    if (!reducedMotion) {
      window.addEventListener("pointermove", onPointerMove, { passive: true });
    }

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || 620;
      camera.aspect = w / Math.max(h, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    const clock = new THREE.Clock();
    let rafId = 0;
    let disposed = false;

    const applyPalette = () => {
      const p = paletteRef.current;
      icoMat.color.lerp(p.primary, 0.08);
      icoMat.opacity = 0.22 * p.opacityScale;
      torusMat.color.lerp(p.secondary, 0.08);
      torusMat.opacity = 0.3 * p.opacityScale;
      ringMat.color.lerp(p.primary, 0.08);
      ringMat.opacity = 0.22 * p.opacityScale;
      particleMat.color.lerp(p.particles, 0.08);
      particleMat.opacity = 0.56 * p.opacityScale;
      for (let i = 0; i < floaters.length; i++) {
        const m = floaters[i].material as THREE.MeshStandardMaterial;
        m.color.lerp(i % 2 === 0 ? p.primary : p.secondary, 0.08);
        m.opacity = 0.42 * p.opacityScale;
      }
    };

    const renderFrame = () => {
      if (disposed) return;
      const t = clock.getElapsedTime();
      applyPalette();

      if (!reducedMotion) {
        pointer.x += (pointer.targetX - pointer.x) * 0.04;
        pointer.y += (pointer.targetY - pointer.y) * 0.04;

        group.rotation.y = pointer.x * 0.24;
        group.rotation.x = pointer.y * 0.16;

        icoMesh.rotation.y = t * 0.14;
        icoMesh.rotation.x = t * 0.08;
        torusMesh.rotation.z = t * 0.12;
        ringMesh.rotation.z = -t * 0.1;
        ringMesh.rotation.y = t * 0.07;

        for (const f of floaters) {
          const { baseY, speed, phase } = f.userData as {
            baseY: number;
            speed: number;
            phase: number;
          };
          f.position.y = baseY + Math.sin(t * speed + phase) * 0.28;
          f.rotation.x = t * speed * 0.4;
          f.rotation.y = t * speed * 0.5;
        }

        particles.rotation.y = t * 0.02 + pointer.x * 0.08;
        particles.rotation.x = pointer.y * 0.06;
      }

      renderer.render(scene, camera);
    };

    const animate = () => {
      if (disposed) return;
      if (!document.hidden) {
        renderFrame();
      }
      if (!reducedMotion) {
        rafId = requestAnimationFrame(animate);
      }
    };

    // Initial render + start loop (or single static frame if reduced motion).
    renderFrame();
    if (!reducedMotion) {
      rafId = requestAnimationFrame(animate);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointerMove);
      icoGeo.dispose();
      icoMat.dispose();
      torusGeo.dispose();
      torusMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      octGeo.dispose();
      for (const f of floaters) {
        (f.material as THREE.Material).dispose();
      }
      particleGeo.dispose();
      particleMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (!supported) return null;

  return (
    <div
      ref={containerRef}
      className={className}
      aria-hidden="true"
    />
  );
}
