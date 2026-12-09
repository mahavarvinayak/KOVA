"""Generate a standalone offline-safe Cel-Shaded 3D Atomic-Orbital viewer for graphify-out/graph.json."""

from __future__ import annotations

import json
from pathlib import Path

PALETTE = [
    "#E8C8A9",  # Warm Champagne
    "#60A5FA",  # Cobalt Blue
    "#34D399",  # Emerald
    "#F59E0B",  # Amber
    "#F472B6",  # Rose
    "#A78BFA",  # Soft Violet
    "#38BDF8",  # Sky
    "#FB7185",  # Coral
    "#2DD4BF",  # Teal
    "#FBBF24",  # Gold
    "#818CF8",  # Indigo
    "#4ADE80",  # Mint
    "#FB923C",  # Copper
    "#C084FC",  # Lavender
    "#22D3EE",  # Cyan
    "#A3E635",  # Lime
    "#E2E8F0",  # Silver
]

HTML_TEMPLATE = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>KOVA · Atomic Codebase Graph (Cel-Shaded 3D)</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  :root {
    --bg: #08090C;
    --panel: rgba(16, 18, 23, 0.88);
    --border: rgba(255, 255, 255, 0.11);
    --text: #F4F4F5;
    --muted: #8E929B;
    --accent: #E8C8A9;
  }
  body {
    background: radial-gradient(circle at 42% 45%, #13161E 0%, #08090C 72%);
    color: var(--text);
    font-family: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    height: 100vh;
    overflow: hidden;
    display: flex;
    user-select: none;
  }
  #stage-wrap {
    position: relative;
    flex: 1;
    overflow: hidden;
  }
  canvas {
    display: block;
    width: 100%;
    height: 100%;
    cursor: grab;
  }
  canvas:active { cursor: grabbing; }
  .hud-top {
    position: absolute;
    top: 14px;
    left: 16px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    pointer-events: none;
  }
  .hud-pill {
    pointer-events: auto;
    background: var(--panel);
    border: 1px solid var(--border);
    backdrop-filter: blur(14px);
    border-radius: 999px;
    padding: 6px 13px;
    font-size: 12px;
    color: var(--text);
    display: inline-flex;
    align-items: center;
    gap: 8px;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5);
  }
  .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--accent);
    box-shadow: 0 0 8px var(--accent);
  }
  button.hud-btn {
    pointer-events: auto;
    background: var(--panel);
    border: 1px solid var(--border);
    color: var(--text);
    border-radius: 999px;
    padding: 6px 12px;
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;
    transition: border-color 0.15s, background 0.15s;
  }
  button.hud-btn:hover { border-color: var(--accent); }
  button.hud-btn.active {
    background: var(--accent);
    color: #08090C;
    border-color: var(--accent);
  }
  .hud-hint {
    position: absolute;
    left: 16px;
    bottom: 14px;
    font-size: 11px;
    color: var(--muted);
    background: rgba(8, 9, 12, 0.72);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 6px 10px;
    pointer-events: none;
  }
  #sidebar {
    width: 310px;
    background: rgba(12, 14, 18, 0.94);
    border-left: 1px solid var(--border);
    display: flex;
    flex-direction: column;
    overflow: hidden;
    z-index: 5;
  }
  .sec { padding: 12px 14px; border-bottom: 1px solid var(--border); }
  .sec h3 {
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 0.09em;
    color: var(--muted);
    margin-bottom: 8px;
  }
  #search {
    width: 100%;
    background: #08090C;
    border: 1px solid var(--border);
    color: var(--text);
    padding: 7px 10px;
    border-radius: 8px;
    font-size: 12px;
    outline: none;
  }
  #search:focus { border-color: var(--accent); }
  #search-results {
    margin-top: 6px;
    max-height: 130px;
    overflow-y: auto;
    display: none;
  }
  .search-hit {
    padding: 5px 7px;
    font-size: 12px;
    border-radius: 6px;
    cursor: pointer;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .search-hit:hover { background: rgba(232, 200, 169, 0.14); color: var(--accent); }
  #inspector {
    min-height: 175px;
    max-height: 280px;
    overflow-y: auto;
    font-size: 12px;
    line-height: 1.5;
  }
  .meta-line { color: var(--muted); font-size: 11px; word-break: break-all; margin-top: 3px; }
  .meta-line b { color: var(--text); }
  .neighbor-chip {
    display: flex;
    justify-content: space-between;
    gap: 6px;
    padding: 4px 7px;
    margin-top: 4px;
    border-radius: 6px;
    background: rgba(255, 255, 255, 0.03);
    border-left: 3px solid var(--accent);
    cursor: pointer;
    font-size: 11px;
  }
  .neighbor-chip:hover { background: rgba(232, 200, 169, 0.12); }
  #legend {
    flex: 1;
    overflow-y: auto;
    padding: 12px 14px;
  }
  .comm-row {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 5px 6px;
    border-radius: 6px;
    cursor: pointer;
    font-size: 12px;
  }
  .comm-row:hover { background: rgba(255, 255, 255, 0.05); }
  .comm-row.dim { opacity: 0.35; }
  .comm-swatch {
    width: 11px;
    height: 11px;
    border-radius: 50%;
    border: 2px solid #050608;
    box-shadow: 0 0 0 1px rgba(255,255,255,0.2);
    flex-shrink: 0;
  }
  .comm-name { flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .comm-cnt { font-size: 11px; color: var(--muted); font-variant-numeric: tabular-nums; }
</style>
</head>
<body>
<div id="stage-wrap">
  <canvas id="canvas"></canvas>
  <div class="hud-top">
    <div class="hud-pill"><span class="dot"></span><b>KOVA · ATOMIC GRAPHIFY</b> <span id="stat-pill" style="color:#8E929B"></span></div>
    <button id="btn-orbit" class="hud-btn active">Atoms Orbit: ON</button>
    <button id="btn-rings" class="hud-btn active">Orbital Rings: ON</button>
    <button id="btn-reset" class="hud-btn">Reset View</button>
  </div>
  <div class="hud-hint">Drag: 3D Rotate · Wheel: Zoom · Click Atom: Inspect &amp; Highlight Bonds · Double-Click: Isolate Cluster</div>
</div>

<aside id="sidebar">
  <div class="sec">
    <h3>Search Code Atoms</h3>
    <input id="search" type="text" placeholder="Type function, class, or file..." autocomplete="off" />
    <div id="search-results"></div>
  </div>
  <div class="sec" id="inspector">
    <h3>Atom Inspector</h3>
    <div id="inspector-body" class="meta-line">Click any orbiting cel-shaded atom to inspect its nucleus, source path, and molecular bonds.</div>
  </div>
  <div id="legend">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
      <h3 style="margin:0;font-size:10px;text-transform:uppercase;letter-spacing:0.09em;color:var(--muted);">Atomic Clusters</h3>
      <button id="btn-all-comm" class="hud-btn" style="padding:3px 9px;font-size:10px;">Show All</button>
    </div>
    <div id="comm-list"></div>
  </div>
</aside>

<script>
const GRAPH_DATA = __GRAPH_JSON__;
const PALETTE = __PALETTE_JSON__;

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

let width = 0, height = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
function resize() {
  const rect = canvas.parentElement.getBoundingClientRect();
  width = rect.width;
  height = rect.height;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
}
window.addEventListener("resize", resize);
resize();

// Build node & adjacency maps
const nodes = GRAPH_DATA.nodes.map((n, idx) => ({ ...n, idx, degree: 0, x: 0, y: 0, z: 0 }));
const nodeById = new Map(nodes.map(n => [n.id, n]));
const edges = [];
const adj = new Map(nodes.map(n => [n.id, []]));

for (const link of GRAPH_DATA.links) {
  const s = typeof link.source === "object" ? link.source.id : link.source;
  const t = typeof link.target === "object" ? link.target.id : link.target;
  const sn = nodeById.get(s), tn = nodeById.get(t);
  if (!sn || !tn) continue;
  sn.degree++;
  tn.degree++;
  edges.push({ s: sn, t: tn, relation: link.relation || "relates" });
  adj.get(s).push({ node: tn, relation: link.relation || "relates" });
  adj.get(t).push({ node: sn, relation: link.relation || "relates" });
}

// Group into communities (atomic systems)
const commMap = new Map();
for (const n of nodes) {
  const c = n.community ?? 0;
  if (!commMap.has(c)) commMap.set(c, []);
  commMap.get(c).push(n);
}
const commIds = [...commMap.keys()].sort((a, b) => commMap.get(b).length - commMap.get(a).length);

// Place each atomic nucleus on a 3D Fibonacci sphere macro-lattice
const MACRO_RADIUS = 380;
const nuclei = new Map();
commIds.forEach((cid, i) => {
  const members = commMap.get(cid);
  members.sort((a, b) => b.degree - a.degree);
  const phi = Math.acos(1 - (2 * (i + 0.5)) / Math.max(1, commIds.length));
  const theta = Math.PI * (1 + Math.sqrt(5)) * i;
  const dist = commIds.length === 1 ? 0 : MACRO_RADIUS * (0.72 + (i % 3) * 0.14);
  const cx = dist * Math.sin(phi) * Math.cos(theta);
  const cy = dist * Math.cos(phi) * 0.85;
  const cz = dist * Math.sin(phi) * Math.sin(theta);
  const color = PALETTE[cid % PALETTE.length];

  const god = members[0];
  god.isNucleus = true;
  god.basePos = { x: cx, y: cy, z: cz };
  god.color = color;

  // Assign electron shell orbits to remaining community members
  const shells = 3;
  members.slice(1).forEach((m, k) => {
    const shell = k % shells;
    const orbitR = 54 + shell * 36 + (members.length > 24 ? (k % 5) * 6 : 0);
    const speed = (0.35 - shell * 0.08) * (k % 2 === 0 ? 1 : -1);
    const tiltX = ((k * 1.17 + cid * 0.7) % Math.PI) - Math.PI / 2;
    const tiltZ = ((k * 0.83 + cid * 1.3) % Math.PI) - Math.PI / 2;
    const phase = (k / Math.max(1, members.length - 1)) * Math.PI * 2;
    m.isNucleus = false;
    m.color = color;
    m.orbit = { cx, cy, cz, r: orbitR, speed, tiltX, tiltZ, phase };
  });

  nuclei.set(cid, {
    cid,
    name: god.community_name || `Cluster ${cid}`,
    color,
    cx, cy, cz,
    count: members.length,
    godLabel: god.label,
    maxOrbit: 54 + 2 * 36,
  });
});

document.getElementById("stat-pill").textContent = `${nodes.length} atoms · ${edges.length} bonds · ${commIds.length} nuclei`;

// Interactive state
let rotY = 0.4, rotX = 0.25, zoom = 0.92;
let targetRotY = rotY, targetRotX = rotX, targetZoom = zoom;
let autoOrbit = true, showRings = true;
let selectedNode = null, hoveredNode = null;
const hiddenComms = new Set();

function updatePositions(timeSec) {
  for (const n of nodes) {
    if (n.isNucleus) {
      n.x = n.basePos.x;
      n.y = n.basePos.y;
      n.z = n.basePos.z;
    } else {
      const o = n.orbit;
      const a = o.phase + timeSec * o.speed;
      let lx = Math.cos(a) * o.r;
      let ly = 0;
      let lz = Math.sin(a) * o.r;
      // Rotate local orbit plane by tiltX then tiltZ
      const cosX = Math.cos(o.tiltX), sinX = Math.sin(o.tiltX);
      const y1 = ly * cosX - lz * sinX;
      const z1 = ly * sinX + lz * cosX;
      const cosZ = Math.cos(o.tiltZ), sinZ = Math.sin(o.tiltZ);
      const x2 = lx * cosZ - y1 * sinZ;
      const y2 = lx * sinZ + y1 * cosZ;
      n.x = o.cx + x2;
      n.y = o.cy + y2;
      n.z = o.cz + z1;
    }
  }
}

function project(x, y, z) {
  const cosY = Math.cos(rotY), sinY = Math.sin(rotY);
  const x1 = x * cosY - z * sinY;
  const z1 = x * sinY + z * cosY;
  const cosX = Math.cos(rotX), sinX = Math.sin(rotX);
  const y2 = y * cosX - z1 * sinX;
  const z2 = y * sinX + z1 * cosX;
  const fov = 1150 * zoom;
  const depth = 1250 + z2;
  if (depth < 80) return null;
  const scale = fov / depth;
  return {
    sx: width / 2 + x1 * scale,
    sy: height / 2 + y2 * scale,
    scale,
    z: z2,
  };
}

function shadeHex(hex, factor) {
  const num = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((num >> 16) & 255) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((num >> 8) & 255) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((num & 255) * factor)));
  return `rgb(${r},${g},${b})`;
}

// Stepped cel-shaded stylized 3D atom sphere
function drawCelAtom(p, radius, color, isNucleus, isHighlighted, isDimmed, label) {
  const r = Math.max(2.6, radius);
  ctx.save();
  ctx.globalAlpha = isDimmed ? 0.14 : 1;

  // Outer halo for nucleus or selected atom
  if ((isNucleus || isHighlighted) && !isDimmed) {
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, r + 5, 0, Math.PI * 2);
    ctx.strokeStyle = isHighlighted ? "#FFFFFF" : color;
    ctx.lineWidth = isHighlighted ? 2 : 1.1;
    ctx.globalAlpha = isHighlighted ? 0.9 : 0.45;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // 1. Dark stepped cel shadow base
  ctx.beginPath();
  ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2);
  ctx.fillStyle = shadeHex(color, 0.52);
  ctx.fill();

  // 2. Stepped cel lit crescent + specular pill clipped strictly inside the atom sphere
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2);
  ctx.clip();

  ctx.beginPath();
  ctx.arc(p.sx - r * 0.24, p.sy - r * 0.24, r * 0.96, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();

  // 3. Crisp specular toon pill highlight
  if (r > 4.2) {
    ctx.beginPath();
    ctx.ellipse(p.sx - r * 0.34, p.sy - r * 0.36, r * 0.26, r * 0.14, -Math.PI / 4, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
    ctx.fill();
  }
  ctx.restore();

  // 4. Bold cel ink contour outline
  ctx.beginPath();
  ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2);
  ctx.lineWidth = isHighlighted ? 2.8 : isNucleus ? 2.4 : 1.7;
  ctx.strokeStyle = isHighlighted ? "#FFFFFF" : "#050608";
  ctx.stroke();

  // Crisp label for nuclei, hovered, or selected atoms
  if (!isDimmed && (isNucleus || isHighlighted || r > 12)) {
    ctx.font = `${isNucleus || isHighlighted ? "600 11px" : "500 10px"} ui-sans-serif, -apple-system, sans-serif`;
    ctx.textAlign = "center";
    const text = label.length > 26 ? label.slice(0, 24) + "…" : label;
    const ty = p.sy + r + 13;
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(8, 9, 12, 0.9)";
    ctx.strokeText(text, p.sx, ty);
    ctx.fillStyle = isHighlighted ? "#FFFFFF" : "#E4E4E7";
    ctx.fillText(text, p.sx, ty);
  }
  ctx.restore();
}

function drawOrbitalRings(timeSec) {
  if (!showRings) return;
  for (const [cid, nuc] of nuclei.entries()) {
    if (hiddenComms.has(cid)) continue;
    const cProj = project(nuc.cx, nuc.cy, nuc.cz);
    if (!cProj) continue;
    ctx.save();
    ctx.strokeStyle = nuc.color;
    ctx.globalAlpha = selectedNode && selectedNode.community !== cid ? 0.05 : 0.16;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 5]);
    for (let s = 0; s < 3; s++) {
      const rPx = (54 + s * 36) * cProj.scale;
      if (rPx < 8) continue;
      ctx.beginPath();
      ctx.ellipse(
        cProj.sx,
        cProj.sy,
        rPx,
        rPx * (0.42 + 0.14 * Math.sin(s + cid)),
        rotY * 0.5 + s * 0.9 + timeSec * 0.05 * (s % 2 === 0 ? 1 : -1),
        0,
        Math.PI * 2
      );
      ctx.stroke();
    }
    ctx.restore();
  }
}

let lastProjected = [];
let animTime = 0;
let lastFrame = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (autoOrbit) {
    animTime += dt;
    targetRotY += dt * 0.08;
  }

  rotX += (targetRotX - rotX) * 0.14;
  rotY += (targetRotY - rotY) * 0.14;
  zoom += (targetZoom - zoom) * 0.16;

  updatePositions(animTime);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  // Subtle background electron rings
  drawOrbitalRings(animTime);

  const activeFocus = hoveredNode || selectedNode;
  const activeNeighborIds = activeFocus ? new Set([activeFocus.id, ...adj.get(activeFocus.id).map(x => x.node.id)]) : null;

  // Project visible nodes
  const projectedMap = new Map();
  const drawList = [];
  for (const n of nodes) {
    if (hiddenComms.has(n.community)) continue;
    const p = project(n.x, n.y, n.z);
    if (!p) continue;
    projectedMap.set(n.id, p);
    const baseR = n.isNucleus ? 13 : 4.2 + Math.min(8, Math.sqrt(n.degree) * 1.4);
    const screenR = baseR * Math.min(1.85, Math.max(0.55, p.scale));
    drawList.push({ node: n, p, screenR });
  }

  // Draw molecular bonds
  for (const e of edges) {
    const ps = projectedMap.get(e.s.id);
    const pt = projectedMap.get(e.t.id);
    if (!ps || !pt) continue;
    const isConnected = activeFocus && (e.s.id === activeFocus.id || e.t.id === activeFocus.id);
    if (activeFocus && !isConnected) continue;

    ctx.beginPath();
    ctx.moveTo(ps.sx, ps.sy);
    ctx.lineTo(pt.sx, pt.sy);
    ctx.strokeStyle = isConnected ? "#E8C8A9" : e.s.color;
    ctx.globalAlpha = isConnected ? 0.72 : 0.09;
    ctx.lineWidth = isConnected ? 1.5 : 0.7;
    ctx.stroke();

    // Animated electron pulse along highlighted bonds
    if (isConnected) {
      const pulse = (now * 0.0008) % 1;
      const px = ps.sx + (pt.sx - ps.sx) * pulse;
      const py = ps.sy + (pt.sy - ps.sy) * pulse;
      ctx.beginPath();
      ctx.arc(px, py, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = "#FFFFFF";
      ctx.globalAlpha = 0.95;
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // Z-sort back to front and draw cel-shaded atoms
  drawList.sort((a, b) => b.p.z - a.p.z);
  lastProjected = drawList;
  for (const item of drawList) {
    const { node, p, screenR } = item;
    const isHi = activeFocus && activeFocus.id === node.id;
    const isDim = activeNeighborIds ? !activeNeighborIds.has(node.id) : false;
    drawCelAtom(p, screenR, node.color, node.isNucleus, isHi, isDim, node.label || node.id);
  }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Mouse & Wheel Controls
let dragging = false, dragDist = 0, lx = 0, ly = 0;
function hitTest(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const mx = clientX - rect.left, my = clientY - rect.top;
  for (let i = lastProjected.length - 1; i >= 0; i--) {
    const { node, p, screenR } = lastProjected[i];
    const dx = mx - p.sx, dy = my - p.sy;
    if (dx * dx + dy * dy <= Math.max(10, screenR + 4) ** 2) return node;
  }
  return null;
}

canvas.addEventListener("mousedown", (e) => {
  dragging = true;
  dragDist = 0;
  lx = e.clientX;
  ly = e.clientY;
});

window.addEventListener("mousemove", (e) => {
  if (dragging) {
    const dx = e.clientX - lx, dy = e.clientY - ly;
    dragDist += Math.abs(dx) + Math.abs(dy);
    targetRotY += dx * 0.0065;
    targetRotX = Math.max(-1.45, Math.min(1.45, targetRotX + dy * 0.0065));
    lx = e.clientX;
    ly = e.clientY;
  } else {
    hoveredNode = hitTest(e.clientX, e.clientY);
    canvas.style.cursor = hoveredNode ? "pointer" : "grab";
  }
});

window.addEventListener("mouseup", (e) => {
  if (!dragging) return;
  dragging = false;
  if (dragDist < 5) {
    const hit = hitTest(e.clientX, e.clientY);
    selectAtom(hit);
  }
});

canvas.addEventListener("dblclick", (e) => {
  const hit = hitTest(e.clientX, e.clientY);
  if (hit) {
    hiddenComms.clear();
    for (const cid of commIds) if (cid !== hit.community) hiddenComms.add(cid);
    renderLegend();
    selectAtom(hit);
  }
});

canvas.addEventListener("wheel", (e) => {
  e.preventDefault();
  targetZoom = Math.max(0.32, Math.min(4.2, targetZoom * (e.deltaY > 0 ? 0.91 : 1.1)));
}, { passive: false });

function selectAtom(node) {
  selectedNode = node;
  const body = document.getElementById("inspector-body");
  if (!node) {
    body.innerHTML = `<div class="meta-line">Click any orbiting cel-shaded atom to inspect its nucleus, source path, and molecular bonds.</div>`;
    return;
  }
  const neighbors = adj.get(node.id) || [];
  const chips = neighbors.slice(0, 20).map(nb => `
    <div class="neighbor-chip" data-id="${nb.node.id}" style="border-left-color:${nb.node.color}">
      <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${nb.node.label}</span>
      <span style="color:#8E929B;flex-shrink:0">${nb.relation}</span>
    </div>
  `).join("");
  body.innerHTML = `
    <div style="font-weight:700;font-size:14px;color:${node.color};margin-bottom:4px">${node.label}</div>
    <div class="meta-line"><b>Cluster:</b> ${node.community_name || "Cluster " + node.community}</div>
    <div class="meta-line"><b>Source:</b> ${node.source_file || "—"} ${node.source_location ? "(" + node.source_location + ")" : ""}</div>
    <div class="meta-line"><b>Bonds:</b> ${neighbors.length}</div>
    <div style="margin-top:8px">${chips}</div>
  `;
  body.querySelectorAll(".neighbor-chip").forEach(el => {
    el.addEventListener("click", () => selectAtom(nodeById.get(el.dataset.id)));
  });
}

// Search & Community Legend
const searchInput = document.getElementById("search");
const searchResults = document.getElementById("search-results");
searchInput.addEventListener("input", () => {
  const q = searchInput.value.trim().toLowerCase();
  if (!q) { searchResults.style.display = "none"; return; }
  const hits = nodes.filter(n => (n.label + " " + (n.source_file || "")).toLowerCase().includes(q)).slice(0, 24);
  searchResults.innerHTML = hits.map(n => `<div class="search-hit" data-id="${n.id}">${n.label} <span style="color:#8E929B">· ${n.source_file || ""}</span></div>`).join("");
  searchResults.style.display = hits.length ? "block" : "none";
  searchResults.querySelectorAll(".search-hit").forEach(el => {
    el.addEventListener("click", () => {
      const target = nodeById.get(el.dataset.id);
      if (target) {
        hiddenComms.delete(target.community);
        renderLegend();
        selectAtom(target);
        targetZoom = Math.max(targetZoom, 1.35);
      }
      searchResults.style.display = "none";
    });
  });
});

function renderLegend() {
  const list = document.getElementById("comm-list");
  list.innerHTML = commIds.map(cid => {
    const nuc = nuclei.get(cid);
    const dim = hiddenComms.has(cid) ? "dim" : "";
    return `
      <div class="comm-row ${dim}" data-cid="${cid}">
        <span class="comm-swatch" style="background:${nuc.color}"></span>
        <span class="comm-name">${nuc.godLabel}</span>
        <span class="comm-cnt">${nuc.count}</span>
      </div>
    `;
  }).join("");
  list.querySelectorAll(".comm-row").forEach(el => {
    el.addEventListener("click", () => {
      const cid = Number(el.dataset.cid);
      if (hiddenComms.has(cid)) hiddenComms.delete(cid);
      else hiddenComms.add(cid);
      renderLegend();
    });
  });
}
renderLegend();

document.getElementById("btn-orbit").addEventListener("click", (e) => {
  autoOrbit = !autoOrbit;
  e.target.textContent = `Atoms Orbit: ${autoOrbit ? "ON" : "OFF"}`;
  e.target.classList.toggle("active", autoOrbit);
});
document.getElementById("btn-rings").addEventListener("click", (e) => {
  showRings = !showRings;
  e.target.textContent = `Orbital Rings: ${showRings ? "ON" : "OFF"}`;
  e.target.classList.toggle("active", showRings);
});
document.getElementById("btn-reset").addEventListener("click", () => {
  hiddenComms.clear();
  selectedNode = null;
  targetRotY = 0.4;
  targetRotX = 0.25;
  targetZoom = 0.92;
  selectAtom(null);
  renderLegend();
});
document.getElementById("btn-all-comm").addEventListener("click", () => {
  hiddenComms.clear();
  renderLegend();
});
</script>
</body>
</html>
"""


def render_atomic_html(graph_json_path: Path, out_html_path: Path) -> dict[str, int]:
    data = json.loads(graph_json_path.read_text(encoding="utf-8"))
    html = HTML_TEMPLATE.replace("__GRAPH_JSON__", json.dumps(data, ensure_ascii=False)).replace(
        "__PALETTE_JSON__", json.dumps(PALETTE)
    )
    out_html_path.write_text(html, encoding="utf-8")
    return {"nodes": len(data.get("nodes", [])), "links": len(data.get("links", []))}


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1]
    res = render_atomic_html(root / "graphify-out" / "graph.json", root / "graphify-out" / "graph.html")
    print(f"Atomic Cel-Shaded graph.html generated: {res['nodes']} atoms, {res['links']} bonds")
