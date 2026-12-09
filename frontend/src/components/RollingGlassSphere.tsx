import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export interface SphereTargetState {
  x: number;
  y: number;
  z: number;
  scale: number;
  rollX: number;
  rollZ: number;
  opacity: number;
}

interface Props {
  targetRef: React.MutableRefObject<SphereTargetState>;
}

export function RollingGlassSphere({ targetRef }: Props) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      setFallback(true);
      return;
    }

    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 800;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    el.innerHTML = "";
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 100);
    camera.position.set(0, 0, 8.2);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();

    const hemi = new THREE.HemisphereLight(0xffffff, 0xe2e8f0, 1.35);
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(4.5, 6.5, 5.5);
    const skyFill = new THREE.DirectionalLight(0xbae6fd, 0.9);
    skyFill.position.set(-5, 3, 2);
    const emeraldBounce = new THREE.PointLight(0xa7f3d0, 1.1, 12);
    emeraldBounce.position.set(-1.5, -2.5, 3);
    scene.add(hemi, keyLight, skyFill, emeraldBounce);

    const sphereGroup = new THREE.Group();
    scene.add(sphereGroup);

    // Outer physically refractive Optical Liquid Glass Sphere
    const outerGeom = new THREE.SphereGeometry(1.18, 96, 96);
    const outerMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#ffffff"),
      transmission: 1.0,
      ior: 1.48,
      thickness: 1.6,
      roughness: 0.04,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.35,
      specularIntensity: 1.0,
      attenuationColor: new THREE.Color("#ecfdf5"),
      attenuationDistance: 3.1,
      transparent: true,
      opacity: 1,
    });
    const outerMesh = new THREE.Mesh(outerGeom, outerMat);
    sphereGroup.add(outerMesh);

    // Subtle internal emerald caustic core suspended inside thick glass
    const coreGeom = new THREE.SphereGeometry(0.36, 48, 48);
    const coreMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#10b981"),
      emissive: new THREE.Color("#059669"),
      emissiveIntensity: 0.45,
      roughness: 0.16,
      metalness: 0.0,
      transparent: true,
      opacity: 0.42,
    });
    const coreMesh = new THREE.Mesh(coreGeom, coreMat);
    sphereGroup.add(coreMesh);

    // Delicate inner caustic halo shell
    const haloGeom = new THREE.SphereGeometry(0.56, 48, 48);
    const haloMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#a7f3d0"),
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    });
    const haloMesh = new THREE.Mesh(haloGeom, haloMat);
    sphereGroup.add(haloMesh);

    const cursor = { vx: 0, vy: 0, lastX: 0, lastY: 0, px: 0, py: 0 };
    const onMove = (e: MouseEvent) => {
      const nx = (e.clientX / (window.innerWidth || 1)) * 2 - 1;
      const ny = -(e.clientY / (window.innerHeight || 1)) * 2 + 1;
      cursor.vx += (nx - cursor.lastX) * 0.45;
      cursor.vy += (ny - cursor.lastY) * 0.45;
      cursor.lastX = nx;
      cursor.lastY = ny;
      cursor.px = nx;
      cursor.py = ny;
    };
    window.addEventListener("mousemove", onMove, { passive: true });

    const onResize = () => {
      const nw = window.innerWidth || 1280;
      const nh = window.innerHeight || 800;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener("resize", onResize);

    const cur: SphereTargetState = { ...targetRef.current };
    const clock = new THREE.Clock();
    let rafId = 0;

    const tick = () => {
      const t = clock.getElapsedTime();
      const target = targetRef.current;

      cur.x += (target.x - cur.x) * 0.085;
      cur.y += (target.y - cur.y) * 0.085;
      cur.z += (target.z - cur.z) * 0.085;
      cur.scale += (target.scale - cur.scale) * 0.085;
      cur.rollX += (target.rollX - cur.rollX) * 0.09;
      cur.rollZ += (target.rollZ - cur.rollZ) * 0.09;
      cur.opacity += (target.opacity - cur.opacity) * 0.1;

      cursor.vx *= 0.92;
      cursor.vy *= 0.92;

      const responsiveScale = window.innerWidth < 768 ? 0.68 : 1;
      sphereGroup.position.set(
        cur.x + cursor.px * 0.14,
        cur.y + cursor.py * 0.1 + Math.sin(t * 0.9) * 0.06,
        cur.z
      );
      sphereGroup.scale.setScalar(cur.scale * responsiveScale);
      sphereGroup.rotation.set(
        cur.rollX + cursor.vy * 0.4,
        t * 0.16 + cursor.vx * 0.5,
        cur.rollZ - cur.x * 0.35
      );

      coreMesh.position.set(
        Math.sin(t * 0.7) * 0.06 + cursor.vx * 0.08,
        Math.cos(t * 0.6) * 0.05 + cursor.vy * 0.08,
        0.04
      );
      haloMesh.scale.setScalar(1 + Math.sin(t * 1.1) * 0.05);
      outerMat.opacity = cur.opacity;
      coreMat.opacity = 0.42 * cur.opacity;
      haloMat.opacity = 0.18 * cur.opacity;

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("resize", onResize);
      outerGeom.dispose();
      outerMat.dispose();
      coreGeom.dispose();
      coreMat.dispose();
      haloGeom.dispose();
      haloMat.dispose();
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    };
  }, [targetRef]);

  if (fallback) {
    return (
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none z-0 overflow-hidden"
      >
        <div
          className="absolute right-[10%] top-[24%] w-72 h-72 rounded-full opacity-70"
          style={{
            background:
              "radial-gradient(circle at 32% 30%, rgba(255,255,255,0.92), rgba(167,243,208,0.36) 45%, rgba(186,230,253,0.4) 78%)",
            border: "1px solid rgba(255,255,255,0.9)",
            boxShadow: "0 30px 70px -20px rgba(15,23,42,0.16)",
          }}
        />
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-0"
    />
  );
}
