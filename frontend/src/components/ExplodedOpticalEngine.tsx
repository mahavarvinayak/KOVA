import { useEffect, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

interface ExplodedOpticalEngineProps {
  /** Scroll progress in [0, 1] controlling Z-axis explosion and iris rotation. */
  progress: number;
  className?: string;
}

const PART_OFFSETS: Record<string, { z: number; rot: number }> = {
  front_bezel: { z: 1.65, rot: 0.45 },
  emerald_lens: { z: 1.05, rot: -0.35 },
  iris_ring: { z: 0.45, rot: 0.9 },
  brass_gear: { z: -0.15, rot: -1.1 },
  focus_barrel: { z: -0.75, rot: 0.25 },
  rear_mount: { z: -1.35, rot: -0.2 },
};

function buildProceduralOpticalAssembly(): THREE.Group {
  const group = new THREE.Group();

  const aluMat = new THREE.MeshStandardMaterial({ color: 0xd4d7dc, metalness: 0.9, roughness: 0.22 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x10b981,
    metalness: 0.05,
    roughness: 0.08,
    transmission: 0.78,
    thickness: 0.6,
    transparent: true,
    opacity: 0.88,
  });
  const graphiteMat = new THREE.MeshStandardMaterial({ color: 0x1c1e22, metalness: 0.82, roughness: 0.34 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc9a86a, metalness: 0.92, roughness: 0.24 });
  const obsidianMat = new THREE.MeshStandardMaterial({ color: 0x111215, metalness: 0.68, roughness: 0.42 });
  const titaniumMat = new THREE.MeshStandardMaterial({ color: 0xa6abb3, metalness: 0.94, roughness: 0.2 });

  const specs: Array<[string, THREE.BufferGeometry, THREE.Material, number]> = [
    ["front_bezel", new THREE.TorusGeometry(1.18, 0.16, 28, 64), aluMat, 0.95],
    ["emerald_lens", new THREE.CylinderGeometry(0.95, 0.95, 0.14, 56), glassMat, 0.55],
    ["iris_ring", new THREE.TorusGeometry(1.02, 0.12, 20, 48), graphiteMat, 0.15],
    ["brass_gear", new THREE.TorusGeometry(0.96, 0.1, 16, 36), brassMat, -0.25],
    ["focus_barrel", new THREE.CylinderGeometry(1.12, 1.12, 0.42, 56, 1, true), obsidianMat, -0.68],
    ["rear_mount", new THREE.TorusGeometry(0.92, 0.14, 24, 56), titaniumMat, -1.08],
  ];

  for (const [name, geo, mat, baseZ] of specs) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    if (name === "emerald_lens" || name === "focus_barrel") {
      mesh.rotation.x = Math.PI / 2;
    }
    mesh.position.z = baseZ;
    mesh.userData.baseZ = baseZ;
    group.add(mesh);
  }
  return group;
}

export function ExplodedOpticalEngine({ progress, className = "" }: ExplodedOpticalEngineProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef(progress);
  progressRef.current = progress;

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      34,
      Math.max(container.clientWidth, 1) / Math.max(container.clientHeight, 1),
      0.1,
      100
    );
    camera.position.set(2.9, 1.65, 4.4);
    camera.lookAt(0, 0, 0);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    container.appendChild(renderer.domElement);

    // Studio daylight gallery lighting
    scene.add(new THREE.AmbientLight(0xffffff, 1.4));
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(5, 7, 6);
    scene.add(keyLight);

    const rimEmerald = new THREE.PointLight(0x10b981, 3.2, 12);
    rimEmerald.position.set(-2.5, 1.5, 2.5);
    scene.add(rimEmerald);

    const fillWarm = new THREE.DirectionalLight(0xfef3c7, 0.9);
    fillWarm.position.set(-4, -3, -2);
    scene.add(fillWarm);

    const rootPivot = new THREE.Group();
    rootPivot.rotation.set(-0.22, -0.58, 0.14);
    scene.add(rootPivot);

    let parts: THREE.Object3D[] = [];
    const fallbackGroup = buildProceduralOpticalAssembly();
    rootPivot.add(fallbackGroup);
    parts = fallbackGroup.children;

    // Attempt to load the Sculta-generated watertight 6-part .glb asset
    const loader = new GLTFLoader();
    loader.load(
      "/models/kova-optical-engine.glb",
      (gltf) => {
        rootPivot.remove(fallbackGroup);
        const model = gltf.scene;
        model.scale.setScalar(0.032);
        const loadedParts: THREE.Object3D[] = [];
        model.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh && obj.name in PART_OFFSETS) {
            obj.userData.baseZ = obj.position.z;
            loadedParts.push(obj);
          }
        });
        rootPivot.add(model);
        if (loadedParts.length > 0) {
          parts = loadedParts;
        }
      },
      undefined,
      () => {
        // Keep seamless procedural 6-part fallback if .glb isn't served
      }
    );

    let pointerX = 0;
    let pointerY = 0;
    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      pointerX = ((e.clientX - rect.left) / Math.max(rect.width, 1) - 0.5) * 0.25;
      pointerY = ((e.clientY - rect.top) / Math.max(rect.height, 1) - 0.5) * 0.18;
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    const onResize = () => {
      if (!container) return;
      camera.aspect = Math.max(container.clientWidth, 1) / Math.max(container.clientHeight, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener("resize", onResize);

    let raf = 0;
    let smoothProgress = progressRef.current;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      smoothProgress += (progressRef.current - smoothProgress) * 0.08;

      rootPivot.rotation.y += (-0.58 + smoothProgress * 0.65 + pointerX - rootPivot.rotation.y) * 0.08;
      rootPivot.rotation.x += (-0.22 + smoothProgress * 0.18 + pointerY - rootPivot.rotation.x) * 0.08;

      for (const part of parts) {
        const cfg = PART_OFFSETS[part.name];
        if (!cfg) continue;
        const baseZ = Number(part.userData.baseZ ?? 0);
        const scaleFactor = part.parent?.scale?.x && part.parent.scale.x < 0.1 ? 30 : 1;
        part.position.z = baseZ + cfg.z * smoothProgress * scaleFactor;
        part.rotation.z = cfg.rot * smoothProgress;
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", onResize);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div ref={hostRef} className={`w-full h-full ${className}`} />;
}
