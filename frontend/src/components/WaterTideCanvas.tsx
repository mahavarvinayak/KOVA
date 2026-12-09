import { useEffect, useRef } from "react";
import * as THREE from "three";

interface WaterTideCanvasProps {
  mode?: "marketing" | "app";
  className?: string;
}

const VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position, 1.0);
  }
`;

// Flowing calm water-caustic shader: zero mouse/cursor tracking, driven solely by continuous time & scroll depth
const FRAGMENT_SHADER = `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime;
  uniform float uScroll;
  uniform float uAppMode;
  uniform vec2 uResolution;

  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }

  float snoise(vec2 v) {
    const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
    vec2 i = floor(v + dot(v, C.yy));
    vec2 x0 = v - i + dot(i, C.xx);
    vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    vec4 x12 = x0.xyxy + C.xxzz;
    x12.xy -= i1;
    i = mod289(i);
    vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
    vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
    m = m * m;
    m = m * m;
    vec3 x = 2.0 * fract(p * C.www) - 1.0;
    vec3 h = abs(x) - 0.5;
    vec3 ox = floor(x + 0.5);
    vec3 a0 = x - ox;
    m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
    vec3 g;
    g.x = a0.x * x0.x + h.x * x0.y;
    g.yz = a0.yz * x12.xz + h.yz * x12.yw;
    return 130.0 * dot(m, g);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += a * snoise(p);
      p = rot * p * 2.02;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 uv = vUv;
    vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);

    float speed = mix(0.075, 0.045, uAppMode);
    float t = uTime * speed + uScroll * 0.45;

    // Domain-warped flowing current mimicking quiet water surface ripples
    vec2 q = vec2(
      fbm(p * 1.45 + vec2(t * 0.65, -t * 0.35)),
      fbm(p * 1.45 + vec2(-t * 0.42 + 4.1, t * 0.55 + 1.8))
    );

    vec2 r = vec2(
      fbm(p * 1.8 + 1.7 * q + vec2(t * 0.28, 9.2)),
      fbm(p * 1.8 + 1.7 * q + vec2(-t * 0.22, 2.8))
    );

    float flow = fbm(p * 1.65 + r);
    float caustic = smoothstep(0.08, 0.72, abs(q.x - r.y) * 0.85 + flow * 0.42);

    // Restrained mineral water palette (alabaster paper -> cool glacier -> pale seafoam -> soft celadon)
    vec3 paper = vec3(0.961, 0.969, 0.965);
    vec3 mist = vec3(0.894, 0.937, 0.932);
    vec3 seafoam = vec3(0.816, 0.902, 0.886);
    vec3 deepTide = vec3(0.755, 0.865, 0.860);

    vec3 col = mix(paper, mist, smoothstep(-0.35, 0.48, flow));
    col = mix(col, seafoam, caustic * mix(0.62, 0.38, uAppMode));
    col = mix(col, deepTide, smoothstep(0.45, 0.92, flow + q.y * 0.3) * mix(0.48, 0.22, uAppMode));

    // Subtle sunlit water shimmer crest
    float crest = pow(clamp(1.0 - abs(flow - 0.22) * 3.2, 0.0, 1.0), 3.0);
    col += vec3(0.032, 0.042, 0.038) * crest * mix(0.9, 0.45, uAppMode);

    gl_FragColor = vec4(col, 1.0);
  }
`;

export function WaterTideCanvas({ mode = "marketing", className = "" }: WaterTideCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReduced =
      typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer | null = null;
    let rafId = 0;

    try {
      renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: "low-power" });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      renderer.domElement.style.display = "block";
      container.innerHTML = "";
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

      const uniforms = {
        uTime: { value: 0 },
        uScroll: { value: 0 },
        uAppMode: { value: mode === "app" ? 1.0 : 0.0 },
        uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
      };

      const geometry = new THREE.PlaneGeometry(2, 2);
      const material = new THREE.ShaderMaterial({
        vertexShader: VERTEX_SHADER,
        fragmentShader: FRAGMENT_SHADER,
        uniforms,
        depthWrite: false,
        depthTest: false,
      });

      const mesh = new THREE.Mesh(geometry, material);
      scene.add(mesh);

      const onResize = () => {
        if (!renderer) return;
        renderer.setSize(window.innerWidth, window.innerHeight);
        uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
      };

      const onScroll = () => {
        const docH = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
        uniforms.uScroll.value = window.scrollY / docH;
      };

      window.addEventListener("resize", onResize, { passive: true });
      window.addEventListener("scroll", onScroll, { passive: true });

      const start = performance.now();
      const renderFrame = (now: number) => {
        uniforms.uTime.value = prefersReduced ? 1.2 : (now - start) / 1000;
        renderer?.render(scene, camera);
        if (!prefersReduced) {
          rafId = requestAnimationFrame(renderFrame);
        }
      };

      renderFrame(start);

      return () => {
        cancelAnimationFrame(rafId);
        window.removeEventListener("resize", onResize);
        window.removeEventListener("scroll", onScroll);
        geometry.dispose();
        material.dispose();
        renderer?.dispose();
        if (renderer?.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      };
    } catch {
      return undefined;
    }
  }, [mode]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`fixed inset-0 -z-10 pointer-events-none tide-canvas-fallback ${className}`}
    />
  );
}
