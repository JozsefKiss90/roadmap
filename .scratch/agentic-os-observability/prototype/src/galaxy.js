// The galaxy, in three.js. The catalogue as a disc of obsidian: one plate per
// tier (its wedge), the cluster cells on its outer rim, every tool a star at
// its fixed place and every need a diamond. Implemented stars stand above the
// stone on a short stem; catalogued ones lie on it, faint. Status marks are
// those of docs/design/jarvis-direction.md (Agentic OS repo), drawn in screen
// pixels by one point shader. Nothing moves at rest: the page renders only
// while the camera, a tween or the pointer is moving.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const S = 0.01; // layout units (0..470) to world units
// Ultraviolet obsidian: the disc is violet-black stone in both page themes; only the
// orbit rings outside it follow the page (HALO).
const C = {
  plate: '#1A1730', plateLit: '#2E2858', side: '#0E0C1C', floor: '#13112A',
  rim: '#4A4472', rimLit: '#8C84BC', ink: '#ECE9F8', muted: '#9C97B8', accent: '#AB9EFF',
  tier: '#7A5CFF', cluster: '#D78AF5', need: '#6E8DFF', tool: '#F4F1FF', note: '#F2B3C6', flare: '#FF8A3D',
};
const HALO = { light: ['#4A2CF0', 0.55], dark: ['#9D8CFF', 0.6] };
const col = (hex) => new THREE.Color(hex);
const mix = (a, b, t) => col(a).lerp(col(b), t);
const easeOut = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const polar = (a, r, y = 0) => new THREE.Vector3(r * S * Math.sin(a), y, -r * S * Math.cos(a));

const PLATE = 0.16;   // plate thickness
const LIFT = 0.26;    // height of an implemented star
const NEED_Y = 0.1;

// ---------- the point shader: stars, needs, cluster squares ----------
// kind: 0 tool, 1 need, 2 cluster. status: tool 0 catalogued, 1 implemented, 2 retired;
// need/cluster 0 hollow, 1 filled. live: 0 none, 1 active, 2 idle, 3 attention.
const pointVert = /* glsl */`
  attribute float aKind; attribute float aStatus; attribute float aLive; attribute float aSweep; attribute float aFade;
  uniform float uDpr; uniform float uReveal; uniform float uZoom;
  varying float vKind; varying float vStatus; varying float vLive; varying float vSize; varying float vAlpha;
  void main() {
    vKind = aKind; vStatus = aStatus; vLive = aLive;
    float big = (aKind == 0.0 && aStatus == 0.0) ? 8.0 : 24.0;
    vSize = big * uZoom;
    vAlpha = clamp((uReveal * 1.35 - aSweep) / 0.18, 0.0, 1.0) * aFade;
    gl_PointSize = vSize * uDpr;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const pointFrag = /* glsl */`
  uniform vec3 cTool; uniform vec3 cNeed; uniform vec3 cCluster; uniform vec3 cInk; uniform vec3 cMuted; uniform vec3 cFlare; uniform float uZoom;
  varying float vKind; varying float vStatus; varying float vLive; varying float vSize; varying float vAlpha;
  float fill(float d) { return clamp(0.5 - d, 0.0, 1.0); }            // d: signed distance in px
  float stroke(float d, float w) { return clamp(0.5 - (abs(d) - w * 0.5), 0.0, 1.0); }
  float sdTri(vec2 p, float r) { const float k = 1.7320508; p.x = abs(p.x) - r; p.y = p.y + r / k;
    if (p.x + k * p.y > 0.0) p = vec2(p.x - k * p.y, -k * p.x - p.y) / 2.0; p.x -= clamp(p.x, -2.0 * r, 0.0); return -length(p) * sign(p.y); }
  float sdSeg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
  void main() {
    vec2 p = (gl_PointCoord - 0.5) * vSize; p.y = -p.y;   // px, y up
    vec3 c = vec3(0.0); float a = 0.0;
    float z = uZoom;
    if (vKind == 0.0) {
      if (vStatus == 0.0) {                 // catalogued: a faint star (0.4, the direction's faint)
        a = fill(length(p) - 1.8 * z) * 0.4; c = cTool;
      } else if (vStatus == 1.0) {          // implemented: full star, ink ring 2.6px out, 1.4px wide
        float rs = 3.2 * z;
        float star = fill(length(p) - rs);
        float ring = stroke(length(p) - (rs + 2.6 * z), 1.4);
        c = mix(cInk, cTool, star); a = max(star, ring);
      } else {                              // retired: faint star under a muted cross
        float rs = 2.4 * z, arm = (rs + 2.6 * z) * 0.7071;
        float star = fill(length(p) - rs) * 0.4;
        float cr = min(sdSeg(p, vec2(-arm), vec2(arm)), sdSeg(p, vec2(-arm, arm), vec2(arm, -arm)));
        float cross = stroke(cr, 1.4);
        c = mix(cTool, cMuted, cross); a = max(star, cross);
      }
      if (vLive == 3.0) {                   // attention: Flare triangle, upper right
        float t = fill(sdTri(p - vec2(7.6, 7.6) * z, 2.8 * z));
        c = mix(c, cFlare, t); a = max(a, t);
      } else if (vLive == 1.0) {            // active: ink dot, upper left
        float d = fill(length(p - vec2(-7.6, 7.6) * z) - 2.2 * z);
        c = mix(c, cInk, d); a = max(a, d);
      } else if (vLive == 2.0) {            // idle: hollow muted dot, upper left
        float d = stroke(length(p - vec2(-7.6, 7.6) * z) - 2.0 * z, 1.2);
        c = mix(c, cMuted, d); a = max(a, d);
      }
    } else if (vKind == 1.0) {              // need: diamond, hollow when uncovered
      float d = (abs(p.x) + abs(p.y)) * 0.7071 - 4.2 * z;
      a = vStatus == 1.0 ? fill(d) : stroke(d, 1.5); c = cNeed;
    } else {                                // cluster: square at the rim
      float d = max(abs(p.x), abs(p.y)) - 3.2 * z;
      a = vStatus == 1.0 ? fill(d) : stroke(d, 1.4); c = cCluster;
    }
    a *= vAlpha;
    if (a < 0.01) discard;
    gl_FragColor = vec4(c, a);
    #include <colorspace_fragment>
  }`;

// the hover and focus rings, in the accent violet
const ringVert = /* glsl */`
  attribute float aR; attribute float aW; attribute float aOn; uniform float uDpr;
  varying float vR; varying float vW; varying float vOn; varying float vSize;
  void main() { vR = aR; vW = aW; vOn = aOn; vSize = (aR + aW) * 2.0 + 4.0; gl_PointSize = vSize * uDpr;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const ringFrag = /* glsl */`
  uniform vec3 cAccent; varying float vR; varying float vW; varying float vOn; varying float vSize;
  void main() { vec2 p = (gl_PointCoord - 0.5) * vSize; float d = length(p) - vR;
    float a = clamp(0.5 - (abs(d) - vW * 0.5), 0.0, 1.0) * vOn; if (a < 0.01) discard;
    gl_FragColor = vec4(cAccent, a);
    #include <colorspace_fragment>
  }`;

function annulus(r0, r1, a0, a1) {
  const s = new THREE.Shape(), n = Math.max(6, Math.ceil((a1 - a0) / 0.03));
  const pt = (r, a) => [r * S * Math.sin(a), r * S * Math.cos(a)];
  s.moveTo(...pt(r1, a0));
  for (let i = 1; i <= n; i++) s.lineTo(...pt(r1, a0 + (a1 - a0) * i / n));
  for (let i = n; i >= 0; i--) s.lineTo(...pt(r0, a0 + (a1 - a0) * i / n));
  s.closePath();
  return s;
}
function outline(r0, r1, a0, a1, y) {
  const pts = [], n = Math.max(6, Math.ceil((a1 - a0) / 0.03));
  for (let i = 0; i <= n; i++) pts.push(polar(a0 + (a1 - a0) * i / n, r1, y));
  for (let i = n; i >= 0; i--) pts.push(polar(a0 + (a1 - a0) * i / n, r0, y));
  pts.push(pts[0].clone());
  return new THREE.BufferGeometry().setFromPoints(pts);
}

export function create(host, data, cb) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  } catch { return null; }
  if (!renderer.getContext()) return null;

  const dpr = Math.min(devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x000000, 0); // the page shows through: its glow and scan lines
  renderer.toneMapping = THREE.NoToneMapping;
  host.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('aria-hidden', 'true');

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  const HOME = { dist: 16.6, polar: 0.9 };
  camera.position.setFromSphericalCoords(HOME.dist, HOME.polar, 0);
  const controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.09, rotateSpeed: 0.55, zoomSpeed: 0.7, enablePan: false,
    minDistance: 6, maxDistance: 21, minPolarAngle: 0.18, maxPolarAngle: 1.2 });

  // One cool-neutral light from the upper left, a low fill, and the room for the rim's gloss.
  scene.add(new THREE.HemisphereLight(0xc9d2e0, 0x08090b, 0.35));
  const key = new THREE.DirectionalLight(0xe9eef7, 0.75);
  key.position.set(-6, 9, -4);
  scene.add(key);

  const world = new THREE.Group();
  scene.add(world);

  // ---------- plates: one per tier wedge, and the notes wedge ----------
  const plates = [];
  const sideMat = new THREE.MeshStandardMaterial({ color: col(C.side), roughness: 0.3, metalness: 0.0, envMapIntensity: 0.6 });
  data.wedges.forEach((w, i) => {
    const geo = new THREE.ExtrudeGeometry(annulus(70, 440, w.a0, w.a1), {
      depth: PLATE, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.018, bevelSegments: 1, curveSegments: 1 });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, -PLATE - 0.018, 0);
    const base = w.notes ? mix(C.plate, C.note, 0.06) : mix(C.plate, C.tier, i % 2 ? 0.08 : 0.03);
    const top = new THREE.MeshStandardMaterial({ color: base.clone(), roughness: 0.6, metalness: 0.0, envMapIntensity: 0.03 });
    const mesh = new THREE.Mesh(geo, [top, sideMat]);
    mesh.userData = { id: w.id };
    const edge = new THREE.Line(outline(70, 440, w.a0, w.a1, 0.003),
      new THREE.LineBasicMaterial({ color: col(C.accent), transparent: true, opacity: 0 }));
    const group = new THREE.Group();
    group.add(mesh, edge);
    world.add(group);
    plates.push({ id: w.id, group, mesh, top, edge, base, i, mid: (w.a0 + w.a1) / 2 });
  });

  // cluster cells along the rim: recessed floors
  const cellGeo = data.arcs.map((c) => {
    const g = new THREE.ShapeGeometry(annulus(400, 426, c.a0 + 0.004, c.a1 - 0.004), 1);
    g.rotateX(-Math.PI / 2); g.translate(0, 0.002, 0); return g;
  });
  world.add(new THREE.Mesh(mergeGeos(cellGeo), new THREE.MeshStandardMaterial({ color: col(C.floor), roughness: 0.8, envMapIntensity: 0.2 })));

  // the hub, recessed, and three engraved guide rings (authority falls off outward)
  world.add(new THREE.Mesh(new THREE.CircleGeometry(0.73, 64).rotateX(-Math.PI / 2).translate(0, 0.001, 0),
    new THREE.MeshStandardMaterial({ color: col(C.floor), roughness: 0.6, envMapIntensity: 0.3 })));
  [160, 280, 360].forEach((r) => {
    const pts = []; for (let i = 0; i <= 160; i++) pts.push(polar(i / 160 * Math.PI * 2, r, 0.002));
    world.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: col(C.rim), transparent: true, opacity: 0.35 })));
  });

  // two dotted orbits round the disc, like a projector's base rings
  const haloPts = [];
  [[492, 360, 0.0], [540, 150, -0.06]].forEach(([r, n, y]) => { for (let i = 0; i < n; i++) haloPts.push(polar(i / n * Math.PI * 2, r, y)); });
  const haloMat = new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, transparent: true, depthWrite: false });
  const halo = new THREE.Points(new THREE.BufferGeometry().setFromPoints(haloPts), haloMat);
  world.add(halo);
  function setTheme(t) { const [hex, o] = HALO[t] || HALO.light; haloMat.color.set(hex); haloMat.opacity = o; invalidate(); }

  // ---------- points ----------
  const nodes = data.nodes;                      // [{id, kind:'tool'|'need'|'cluster', a, r}]
  const N = nodes.length;
  const index = new Map(nodes.map((n, i) => [n.id, i]));
  const pos = new Float32Array(N * 3), aKind = new Float32Array(N), aStatus = new Float32Array(N), aLive = new Float32Array(N),
    aSweep = new Float32Array(N), aFade = new Float32Array(N).fill(1);
  nodes.forEach((n, i) => {
    aKind[i] = n.kind === 'tool' ? 0 : n.kind === 'need' ? 1 : 2;
    aSweep[i] = ((n.a % (Math.PI * 2)) / (Math.PI * 2)) * 0.9 + (n.kind === 'tool' ? 0.1 : 0.16);
  });
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  pGeo.setAttribute('aKind', new THREE.BufferAttribute(aKind, 1));
  pGeo.setAttribute('aStatus', new THREE.BufferAttribute(aStatus, 1));
  pGeo.setAttribute('aLive', new THREE.BufferAttribute(aLive, 1));
  pGeo.setAttribute('aSweep', new THREE.BufferAttribute(aSweep, 1));
  pGeo.setAttribute('aFade', new THREE.BufferAttribute(aFade, 1));
  const uniforms = { uDpr: { value: dpr }, uReveal: { value: 0 }, uZoom: { value: 1 },
    cTool: { value: col(C.tool) }, cNeed: { value: col(C.need) }, cCluster: { value: col(C.cluster) },
    cInk: { value: col(C.ink) }, cMuted: { value: col(C.muted) }, cFlare: { value: col(C.flare) } };
  const points = new THREE.Points(pGeo, new THREE.ShaderMaterial({ uniforms, vertexShader: pointVert, fragmentShader: pointFrag,
    transparent: true, depthWrite: false }));
  points.frustumCulled = false;
  points.renderOrder = 5;
  world.add(points);

  // stems under implemented stars
  const stems = new THREE.LineSegments(new THREE.BufferGeometry(),
    new THREE.LineBasicMaterial({ color: col(C.rimLit), transparent: true, opacity: 0.5, depthWrite: false }));
  world.add(stems);

  // edges: arcs that rise over the stone
  const lineMat = (hex, opacity) => new THREE.LineBasicMaterial({ color: col(hex), transparent: true, opacity, depthWrite: false });
  const baseEdges = new THREE.LineSegments(new THREE.BufferGeometry(), lineMat(C.ink, 0.13));
  const nearEdges = new THREE.LineSegments(new THREE.BufferGeometry(), lineMat(C.ink, 0.2));
  const focusEdges = new THREE.LineSegments(new THREE.BufferGeometry(), lineMat(C.accent, 0.85));
  world.add(baseEdges, nearEdges, focusEdges);

  // hover and focus rings
  const rGeo = new THREE.BufferGeometry();
  const rPos = new Float32Array(6), rOn = new Float32Array(2);
  rGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
  rGeo.setAttribute('aR', new THREE.BufferAttribute(new Float32Array([10, 13]), 1));
  rGeo.setAttribute('aW', new THREE.BufferAttribute(new Float32Array([1.4, 2]), 1));
  rGeo.setAttribute('aOn', new THREE.BufferAttribute(rOn, 1));
  const rings = new THREE.Points(rGeo, new THREE.ShaderMaterial({ uniforms: { uDpr: { value: dpr }, cAccent: { value: col(C.accent) } },
    vertexShader: ringVert, fragmentShader: ringFrag, transparent: true, depthTest: false, depthWrite: false }));
  rings.frustumCulled = false; rings.renderOrder = 10;
  world.add(rings);

  // ---------- HTML overlay: tier labels, focus label, hover card ----------
  const overlay = document.createElement('div'); overlay.className = 'g-labels';
  host.appendChild(overlay);
  const labels = data.wedges.map((w) => {
    const b = document.createElement('button');
    b.className = 'g-label g-late'; b.type = 'button';
    b.innerHTML = w.html;
    if (w.notes) { b.disabled = true; b.style.cursor = 'default'; } else b.dataset.focus = w.id;
    b.addEventListener('pointerenter', () => setTierHover(w.id));
    b.addEventListener('pointerleave', () => setTierHover(null));
    overlay.appendChild(b);
    return { el: b, p: polar((w.a0 + w.a1) / 2, w.notes ? 545 : 482, 0), id: w.id };
  });
  const focusLabel = document.createElement('div'); focusLabel.className = 'g-focus'; overlay.appendChild(focusLabel);
  const hoverCard = document.createElement('div'); hoverCard.className = 'g-hover hud'; hoverCard.setAttribute('role', 'tooltip'); host.appendChild(hoverCard);

  // ---------- state ----------
  let state = null, hoverId = null, tierHover = null, focusId = '';
  let frame = 0, revealT0 = -1, tween = null;
  const lean = { x: 0, y: 0, tx: 0, ty: 0 };
  const proj = new THREE.Vector3();
  const screen = new Float32Array(N * 2);
  let screenDirty = true;

  const invalidate = () => { if (!frame) frame = requestAnimationFrame(tick); };

  function nodeY(i) {
    if (aKind[i] === 1) return NEED_Y;
    if (aKind[i] === 2) return 0.01;
    return aStatus[i] === 1 ? LIFT : 0.012;
  }
  function worldPos(id) {
    const i = index.get(id);
    if (i !== undefined) return new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
    const p = plates.find((x) => x.id === id);
    return p ? polar(p.mid, 260, 0) : null;
  }
  function arc(a, b, out) {
    const pa = worldPos(a), pb = worldPos(b); if (!pa || !pb) return;
    const d = pa.distanceTo(pb), mid = pa.clone().add(pb).multiplyScalar(0.5); mid.y += 0.12 + d * 0.22;
    const pts = new THREE.QuadraticBezierCurve3(pa, mid, pb).getPoints(14);
    for (let i = 0; i < pts.length - 1; i++) out.push(pts[i].x, pts[i].y, pts[i].z, pts[i + 1].x, pts[i + 1].y, pts[i + 1].z);
  }
  const setLines = (obj, arr) => { obj.geometry.dispose(); obj.geometry = new THREE.BufferGeometry();
    obj.geometry.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); };

  function update(next) {
    const first = !state;
    state = next;
    nodes.forEach((n, i) => {
      const s = next.nodes[n.id] || {};
      aStatus[i] = s.status || 0; aLive[i] = s.live || 0; aFade[i] = s.hidden ? 0 : 1;
      const p = polar(n.a, n.r, nodeY(i));
      pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
    });
    ['position', 'aStatus', 'aLive', 'aFade'].forEach((k) => (pGeo.attributes[k].needsUpdate = true));
    const st = [];
    nodes.forEach((n, i) => { if (aKind[i] === 0 && aStatus[i] === 1 && aFade[i]) st.push(pos[i * 3], 0.004, pos[i * 3 + 2], pos[i * 3], pos[i * 3 + 1] - 0.03, pos[i * 3 + 2]); });
    setLines(stems, st);
    const be = []; next.edges.forEach(([a, b]) => arc(a, b, be)); setLines(baseEdges, be);
    const ne = []; (next.near || []).forEach(([a, b]) => arc(a, b, ne)); setLines(nearEdges, ne);
    const fe = []; (next.one || []).forEach(([a, b]) => arc(a, b, fe)); setLines(focusEdges, fe);
    baseEdges.material.opacity = next.focus ? 0.05 : 0.13;

    // plates: the focused tier lifts to plate-top-lit and takes a violet edge
    plates.forEach((p) => {
      const on = next.focusTier === p.id;
      p.top.color.copy(on ? col(C.plateLit) : p.base);
      p.edge.material.opacity = on ? 0.9 : 0;
    });
    labels.forEach((l) => l.el.classList.toggle('on', next.focusTier === l.id));

    if (next.focus !== focusId || first) {
      focusId = next.focus;
      flyTo(focusId, first);
    }
    placeRings();
    screenDirty = true;
    if (first) startReveal();
    invalidate();
  }

  function placeRings() {
    const set = (k, id, on) => {
      const p = id && index.has(id) ? worldPos(id) : null;
      rOn[k] = p && on ? 1 : 0;
      if (p) { rPos[k * 3] = p.x; rPos[k * 3 + 1] = p.y; rPos[k * 3 + 2] = p.z; }
    };
    set(0, hoverId, hoverId && hoverId !== focusId);
    set(1, focusId, !!focusId);
    rGeo.attributes.position.needsUpdate = true; rGeo.attributes.aOn.needsUpdate = true;
  }

  // Flights tween the camera's orbit (radius, polar, azimuth) about a moving target, so the
  // camera swings round the disc instead of cutting through it. A tool, need or cluster is
  // approached; a tier turns the dial until its wedge faces the camera.
  function flyTo(id, instant) {
    const plate = plates.find((x) => x.id === id);
    const p = id && !plate ? worldPos(id) : null;
    const off = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    let target = new THREE.Vector3(), to = new THREE.Spherical(HOME.dist, HOME.polar, off.theta);
    if (plate) to.theta = Math.atan2(Math.sin(plate.mid), -Math.cos(plate.mid));
    else if (p) { target = new THREE.Vector3(p.x * 0.75, 0, p.z * 0.75); to = new THREE.Spherical(Math.min(off.radius, 13), Math.min(off.phi, 0.95), off.theta); }
    let dTheta = to.theta - off.theta; dTheta = Math.atan2(Math.sin(dTheta), Math.cos(dTheta));
    const apply = (k) => {
      const s = new THREE.Spherical(off.radius + (to.radius - off.radius) * k, off.phi + (to.phi - off.phi) * k, off.theta + dTheta * k);
      controls.target.lerpVectors(fromT, target, k);
      camera.position.setFromSpherical(s).add(controls.target);
    };
    const fromT = controls.target.clone();
    if (instant || reduced()) { apply(1); controls.update(); return; }
    tween = { t0: performance.now(), dur: 700, apply };
  }

  function startReveal() {
    if (reduced()) { uniforms.uReveal.value = 1; return; }
    revealT0 = performance.now();
    plates.forEach((p) => (p.group.position.y = -0.5));
  }

  function setTierHover(id) {
    tierHover = id;
    plates.forEach((p) => { if (state?.focusTier !== p.id) p.top.color.copy(p.id === id ? mix(C.plate, C.plateLit, 0.6) : p.base); });
    invalidate();
  }

  // ---------- frame ----------
  function tick(now) {
    frame = 0;
    let busy = controls.update();
    if (revealT0 >= 0) {
      const t = (now - revealT0) / 1500;
      uniforms.uReveal.value = easeOut(Math.min(1, t));
      plates.forEach((p) => { const k = easeOut(Math.max(0, Math.min(1, (t * 1.5 - p.i * 0.06) / 0.7))); p.group.position.y = -0.5 * (1 - k); });
      if (t >= 1) { revealT0 = -1; uniforms.uReveal.value = 1; plates.forEach((p) => (p.group.position.y = 0)); } else busy = true;
    }
    if (tween) {
      const k = easeOut(Math.min(1, (now - tween.t0) / tween.dur));
      tween.apply(k);
      if (k >= 1) tween = null; busy = true;
    }
    if (!reduced()) {
      lean.x += (lean.tx - lean.x) * 0.08; lean.y += (lean.ty - lean.y) * 0.08;
      world.rotation.x = lean.y * 0.03; world.rotation.z = -lean.x * 0.03;
      if (Math.abs(lean.tx - lean.x) + Math.abs(lean.ty - lean.y) > 0.0005) busy = true;
    }
    const d = camera.position.distanceTo(controls.target);
    uniforms.uZoom.value = THREE.MathUtils.clamp(1 + (HOME.dist - d) * 0.045, 0.85, 1.35);
    renderer.render(scene, camera);
    placeOverlay();
    screenDirty = true;
    if (busy) invalidate();
  }

  function toScreen(v) {
    proj.copy(v).applyMatrix4(world.matrixWorld).project(camera);
    const w = renderer.domElement.clientWidth, h = renderer.domElement.clientHeight;
    return [(proj.x + 1) / 2 * w, (1 - proj.y) / 2 * h, proj.z];
  }
  function placeOverlay() {
    // tier labels stay whole inside the panel: clamp each to the edges
    const W = renderer.domElement.clientWidth;
    labels.forEach((l) => {
      const [x, y] = toScreen(l.p), half = (l.w ||= l.el.offsetWidth) / 2;
      const cx = Math.max(half + 6, Math.min(W - half - 6, x));
      l.el.style.transform = `translate(${(cx - half).toFixed(1)}px, ${(y - 10).toFixed(1)}px)`;
    });
    const fp = focusId && index.has(focusId) ? worldPos(focusId) : null;
    if (fp) {
      const [x, y] = toScreen(fp);
      focusLabel.textContent = cb.labelOf(focusId);
      focusLabel.style.transform = `translate(${(x + 18).toFixed(1)}px, ${(y - 12).toFixed(1)}px)`;
      focusLabel.classList.add('show');
    } else focusLabel.classList.remove('show');
  }

  // ---------- picking ----------
  function project() {
    if (!screenDirty) return;
    world.updateMatrixWorld();
    const v = new THREE.Vector3();
    for (let i = 0; i < N; i++) {
      v.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
      const [x, y] = toScreen(v); screen[i * 2] = x; screen[i * 2 + 1] = y;
    }
    screenDirty = false;
  }
  function pick(cx, cy) {
    project();
    let best = -1, bd = 12 * 12;
    for (let i = 0; i < N; i++) {
      if (!aFade[i]) continue;
      const dx = screen[i * 2] - cx, dy = screen[i * 2 + 1] - cy;
      const faint = aKind[i] === 0 && aStatus[i] === 0;
      const dd = (dx * dx + dy * dy) * (faint ? 1.8 : 1); // drawn marks win over faint stars
      if (dd < bd) { bd = dd; best = i; }
    }
    if (best >= 0) return nodes[best].id;
    const el = renderer.domElement, ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(cx / el.clientWidth * 2 - 1, -(cy / el.clientHeight * 2 - 1)), camera);
    const hit = ray.intersectObjects(plates.map((p) => p.mesh), false)[0];
    const w = hit && data.wedges.find((x) => x.id === hit.object.userData.id);
    return w && !w.notes ? w.id : null;
  }

  const el = renderer.domElement;
  let down = null;
  el.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; el.classList.add('dragging'); hideHover(); });
  window.addEventListener('pointerup', (e) => {
    el.classList.remove('dragging');
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4; down = null;
    if (moved || e.target !== el) return;
    const r = el.getBoundingClientRect();
    cb.onFocus(pick(e.clientX - r.left, e.clientY - r.top) || '');
  });
  el.addEventListener('pointermove', (e) => {
    const r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    lean.tx = (x / r.width) * 2 - 1; lean.ty = (y / r.height) * 2 - 1; invalidate();
    if (down) return;
    const id = pick(x, y), isPoint = !!id && index.has(id);
    el.classList.toggle('pointing', !!id);
    const nextHover = isPoint ? id : null;
    if (nextHover !== hoverId) { hoverId = nextHover; placeRings(); }
    if (!isPoint) { if (tierHover !== id) setTierHover(id); } else if (tierHover) setTierHover(null);
    if (isPoint) {
      hoverCard.innerHTML = cb.hoverHtml(id);
      const hw = hoverCard.offsetWidth, hh = hoverCard.offsetHeight;
      const hx = x + 18 + hw > r.width ? x - 18 - hw : x + 18, hy = Math.max(8, Math.min(r.height - hh - 8, y - hh / 2));
      hoverCard.style.transform = `translate(${hx}px, ${hy}px)`;
      hoverCard.classList.add('show');
    } else hideHover();
    invalidate();
  });
  el.addEventListener('pointerleave', () => { hideHover(); hoverId = null; placeRings(); setTierHover(null); lean.tx = 0; lean.ty = 0; invalidate(); });
  function hideHover() { hoverCard.classList.remove('show'); }
  controls.addEventListener('change', () => { screenDirty = true; invalidate(); });

  const ro = new ResizeObserver(() => {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    // fit the disc: a narrow panel widens the field of view rather than cropping the rim
    camera.fov = w / h < 1.15 ? 30 * Math.pow(1.15 / (w / h), 0.75) : 30;
    labels.forEach((l) => (l.w = 0));
    camera.updateProjectionMatrix(); screenDirty = true; invalidate();
  });
  ro.observe(host);

  setTheme(cb.theme || 'light');
  return {
    update,
    setTheme,
    reset() { flyTo('', false); invalidate(); },
    attach(newHost) {
      if (el.parentNode !== newHost) { newHost.append(el, overlay, hoverCard); ro.disconnect(); ro.observe(newHost); host = newHost; }
      invalidate();
    },
  };
}

function mergeGeos(list) {
  let count = 0; list.forEach((g) => (count += g.attributes.position.count));
  const out = new THREE.BufferGeometry(), p = new Float32Array(count * 3), n = new Float32Array(count * 3), idx = [];
  let o = 0;
  list.forEach((g) => {
    p.set(g.attributes.position.array, o * 3); n.set(g.attributes.normal.array, o * 3);
    const gi = g.index ? g.index.array : [...Array(g.attributes.position.count).keys()];
    for (const i of gi) idx.push(i + o);
    o += g.attributes.position.count;
  });
  out.setAttribute('position', new THREE.BufferAttribute(p, 3)); out.setAttribute('normal', new THREE.BufferAttribute(n, 3)); out.setIndex(idx);
  return out;
}

window.JarvisGalaxy = { create };
