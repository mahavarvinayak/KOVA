import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

interface Props {
  mode: "landing" | "radar";
  stageCounts?: Record<string, number>;
  selectedStage?: string | null;
  onSelectStage?: (stage: string | null) => void;
  activeLayerIndex?: number;
  className?: string;
}

const RADAR_STAGES = ["SIGNAL", "ENRICHED", "VERIFIED", "DRAFT_READY", "APPROVED", "SENT", "REPLIED"];
const LAYER_LABELS = ["py313 · Core & MCP", "py314 · Isolated OSINT", "bin/ · Verifiers", "data/kova.db · WAL"];

function createRoundedPlateGeometry(w: number, h: number, depth: number, radius: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  shape.moveTo(x + radius, y);
  shape.lineTo(x + w - radius, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + radius);
  shape.lineTo(x + w, y + h - radius);
  shape.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  shape.lineTo(x + radius, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - radius);
  shape.lineTo(x, y + radius);
  shape.quadraticCurveTo(x, y, x + radius, y);
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 3,
  });
  geom.center();
  return geom;
}

export function KovaCanvas3D({
  mode,
  stageCounts = {},
  selectedStage = null,
  onSelectStage,
  activeLayerIndex = 0,
  className = "",
}: Props) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const selectedRef = useRef(selectedStage);
  const layerRef = useRef(activeLayerIndex);
  const stageKey = JSON.stringify(stageCounts);
  selectedRef.current = selectedStage;
  layerRef.current = activeLayerIndex;

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = el.clientWidth || 640;
    const height = el.clientHeight || 360;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    el.innerHTML = "";
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    camera.position.set(0, mode === "landing" ? 1.85 : 1.5, mode === "landing" ? 7.2 : 8.2);
    camera.lookAt(0, 0, 0);

    // Calibrated 3-point warm champagne + cool studio rim lighting
    const amb = new THREE.AmbientLight(0xffffff, 0.55);
    const keyLight = new THREE.DirectionalLight(0xf6e2ce, 2.4);
    keyLight.position.set(5, 7, 6);
    const rimLight = new THREE.DirectionalLight(0xa1a1aa, 1.3);
    rimLight.position.set(-6, 2, -5);
    scene.add(amb, keyLight, rimLight);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    const interactive: { mesh: THREE.Mesh; baseX: number; baseY: number; stage?: string; idx: number }[] = [];

    if (mode === "landing") {
      // Sculptural beveled smoked-glass plates rotated into architectural stack
      const plateGeom = createRoundedPlateGeometry(3.4, 2.1, 0.08, 0.18);
      plateGeom.rotateX(Math.PI / 2);

      // Precision outer calibration ring
      const ringGeom = new THREE.RingGeometry(2.55, 2.575, 96);
      ringGeom.rotateX(Math.PI / 2);
      const ringMesh = new THREE.Mesh(
        ringGeom,
        new THREE.MeshBasicMaterial({ color: 0xe8c8a9, transparent: true, opacity: 0.28, side: THREE.DoubleSide })
      );
      ringMesh.position.y = -1.25;
      rootGroup.add(ringMesh);

      for (let i = 0; i < 4; i++) {
        const y = (1.5 - i) * 0.68;
        const mat = new THREE.MeshPhysicalMaterial({
          color: i === 0 ? 0xe8c8a9 : 0x181a1f,
          roughness: 0.22,
          metalness: 0.25,
          transparent: true,
          opacity: i === 0 ? 0.86 : 0.78,
        });
        const slab = new THREE.Mesh(plateGeom, mat);
        slab.position.set(0, y, 0);
        const edges = new THREE.LineSegments(
          new THREE.EdgesGeometry(plateGeom, 25),
          new THREE.LineBasicMaterial({
            color: i === 0 ? 0xf6e2ce : 0x52525b,
            transparent: true,
            opacity: i === 0 ? 0.7 : 0.45,
          })
        );
        slab.add(edges);
        rootGroup.add(slab);
        interactive.push({ mesh: slab, baseX: 0, baseY: y, idx: i });
      }
      rootGroup.rotation.set(0.18, -0.48, 0);
    } else {
      // Sleek vertical monolith blades in a calibration arc
      const bladeGeom = createRoundedPlateGeometry(0.66, 1.55, 0.12, 0.08);
      const radius = 3.5;
      const pts: THREE.Vector3[] = [];

      RADAR_STAGES.forEach((stage, i) => {
        const cnt = stageCounts[stage] ?? 0;
        const frac = (i / (RADAR_STAGES.length - 1)) - 0.5;
        const angle = frac * 1.15;
        const x = Math.sin(angle) * radius * 1.1;
        const z = (Math.cos(angle) - 1) * 1.6;
        const yScale = 0.65 + Math.min(cnt, 8) * 0.12;
        const isHot = cnt > 0;

        const mat = new THREE.MeshPhysicalMaterial({
          color: isHot ? 0xe8c8a9 : 0x1a1c22,
          emissive: isHot ? 0x2c1e12 : 0x050506,
          roughness: 0.25,
          metalness: 0.3,
          transparent: true,
          opacity: isHot ? 0.92 : 0.78,
        });
        const blade = new THREE.Mesh(bladeGeom, mat);
        blade.position.set(x, 0, z);
        blade.scale.set(1, yScale, 1);
        blade.rotation.y = -angle * 0.65;

        const edges = new THREE.LineSegments(
          new THREE.EdgesGeometry(bladeGeom, 25),
          new THREE.LineBasicMaterial({ color: isHot ? 0xf6e2ce : 0x3f3f46, transparent: true, opacity: 0.65 })
        );
        blade.add(edges);
        rootGroup.add(blade);
        pts.push(new THREE.Vector3(x, -0.7, z));
        interactive.push({ mesh: blade, baseX: x, baseY: 0, stage, idx: i });
      });

      const railGeom = new THREE.BufferGeometry().setFromPoints(pts);
      rootGroup.add(
        new THREE.Line(railGeom, new THREE.LineBasicMaterial({ color: 0x3f3f46, transparent: true, opacity: 0.55 }))
      );
    }

    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    const onMove = (ev: MouseEvent) => {
      const rect = el.getBoundingClientRect();
      mouse.tx = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.ty = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const raycaster = new THREE.Raycaster();
    const onClick = (ev: MouseEvent) => {
      if (mode !== "radar" || !onSelectStage) return;
      const rect = el.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((ev.clientX - rect.left) / rect.width) * 2 - 1,
        -((ev.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(interactive.map((m) => m.mesh));
      if (hits.length > 0) {
        const hitItem = interactive.find((m) => m.mesh === hits[0].object);
        if (hitItem?.stage) {
          onSelectStage(selectedRef.current === hitItem.stage ? null : hitItem.stage);
        }
      }
    };

    el.addEventListener("mousemove", onMove);
    el.addEventListener("click", onClick);

    const onResize = () => {
      if (!el) return;
      const w = el.clientWidth || 640;
      const h = el.clientHeight || 360;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    let rafId = 0;
    const clock = new THREE.Clock();
    const tick = () => {
      const t = clock.getElapsedTime();
      mouse.x += (mouse.tx - mouse.x) * 0.08;
      mouse.y += (mouse.ty - mouse.y) * 0.08;

      if (mode === "landing") {
        rootGroup.rotation.y = -0.45 + mouse.x * 0.24 + Math.sin(t * 0.35) * 0.05;
        rootGroup.rotation.x = 0.16 - mouse.y * 0.08;
        interactive.forEach(({ mesh, baseY, idx }) => {
          const active = idx === layerRef.current;
          const mat = mesh.material as THREE.MeshPhysicalMaterial;
          mat.color.setHex(active ? 0xe8c8a9 : 0x181a1f);
          mat.opacity = active ? 0.92 : 0.72;
          mesh.position.x += ((active ? 0.38 : 0) - mesh.position.x) * 0.12;
          mesh.position.y = baseY + Math.sin(t * 0.9 + idx * 0.6) * 0.025;
        });
      } else {
        rootGroup.rotation.y = mouse.x * 0.14;
        rootGroup.rotation.x = -mouse.y * 0.06;
        interactive.forEach(({ mesh, stage, idx }) => {
          const isSel = Boolean(stage && selectedRef.current === stage);
          mesh.position.y += ((isSel ? 0.26 : Math.sin(t * 1.1 + idx * 0.5) * 0.05) - mesh.position.y) * 0.12;
          const mat = mesh.material as THREE.MeshPhysicalMaterial;
          if (isSel) mat.emissive.setHex(0x523924);
        });
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      cancelAnimationFrame(rafId);
      el.removeEventListener("mousemove", onMove);
      el.removeEventListener("click", onClick);
      window.removeEventListener("resize", onResize);
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
          else mesh.material.dispose();
        }
      });
      renderer.dispose();
      renderer.forceContextLoss();
    };
  }, [mode, stageKey]);

  if (webglFailed) {
    return (
      <div className={`kova-card rounded-xl p-5 flex flex-col justify-center ${className}`}>
        <div className="font-mono-tech text-[11px] text-zinc-400 mb-2">SPATIAL MONOLITHS · FALLBACK</div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {(mode === "landing" ? LAYER_LABELS : RADAR_STAGES).map((lbl) => (
            <button
              key={lbl}
              onClick={() => mode === "radar" && onSelectStage?.(selectedStage === lbl ? null : lbl)}
              className="rounded-lg border border-white/10 bg-[#111316] px-3 py-2 text-left font-mono-tech text-xs text-zinc-200"
            >
              {lbl} {mode === "radar" ? `(${stageCounts[lbl] ?? 0})` : ""}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden ${className}`}>
      <div ref={mountRef} className="w-full h-full cursor-pointer" />
      {mode === "radar" && (
        <div className="pointer-events-none absolute bottom-2 left-3 right-3 flex flex-wrap justify-between gap-2 font-mono-tech text-[10px] text-zinc-500">
          {RADAR_STAGES.map((st) => (
            <span
              key={st}
              className={
                selectedStage === st
                  ? "text-[#E8C8A9] font-semibold"
                  : (stageCounts[st] ?? 0) > 0
                  ? "text-zinc-200"
                  : ""
              }
            >
              {st} ({stageCounts[st] ?? 0})
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
