# Technical Specification: Bioluminescent Volumetric Particle Sphere (Rez Infinite Area X Replica)

## 1. Objective & Visual Target
Build a faithful, authentic React Three Fiber (`@react-three/fiber`) and Three.js replica of the luminous cyan volumetric particle sphere from *Rez Infinite (Area X)*. Reference image is at 'screenshots/jarvis/UI/sphere.jpeg' 

**Scope Constraint:** Implement the **sphere assembly only** (particle shell, inner ambient core, orbital structural debris blocks, foreground HUD reticle, and post-processing bloom). **Explicitly exclude** the outward-extending radial data streams/tethers.

---

## 2. Tech Stack & Dependencies
* **Core:** `three`, `@types/three`, `@react-three/fiber`
* **Helpers & Post-Processing:** `@react-three/drei`, `@react-three/postprocessing`, `postprocessing`
* **Shader Approach:** Custom GLSL `ShaderMaterial` for particle rendering to achieve authentic Fresnel edge clustering, additive color shifting, and GPU-driven curl/simplex noise turbulence.

---

## 3. Component & Scene Architecture

```text
<Canvas gl={{ antialias: false, toneMapping: THREE.ACESFilmicToneMapping }}>
  <color attach="background" args={['#000000']} />
  <LuminousParticleSphere />
  <EffectComposer multisampling={0}>
    <Bloom mipmapBlur luminanceThreshold={0.2} intensity={1.4} radius={0.75} />
  </EffectComposer>
</Canvas>
```

### Component Hierarchy (`<LuminousParticleSphere />`)
1. **Inner Volumetric Core (`<mesh>`):** Subtle radial-gradient / Fresnel-faded sphere (`radius: 1.92`) providing soft internal cyan-teal atmospheric fill without hard edges.
2. **Primary Particle Shell (`<points>`):** High-density shell (`radius: 2.0`, `18,000–25,000` particles) with Gaussian radial jitter (`±0.08`) and Fresnel-weighted opacity/size.
3. **Outer Stray Particle Halo (`<points>`):** Low-density drifting dust (`radius: 2.05–2.45`, `2,500` particles) displaced by 3D Simplex/Perlin noise for organic dispersion.
4. **Orbital Structural Blocks (`<instancedMesh>`):** `45–65` low-opacity, chamfered/rectangular debris plates orbiting along 2–3 tilted equatorial/latitude bands (`radius: 2.15–2.35`).
5. **Foreground HUD Reticle (`<group>`):** Billboarded (camera-facing) crisp geometric targeting overlay positioned slightly forward on the Z-axis (`z: 2.5`) or offset over the upper-right/center quadrant.

---

## 4. Visual & Shader Specifications

### 4.1 Color Palette & Blending
* **Background:** Pure Void Black (`#000000`)
* **Primary Bioluminescent Cyan-Teal:** `#1CE8B5` (`vec3(0.11, 0.91, 0.71)`)
* **Secondary Electric Aqua:** `#00F0FF` (`vec3(0.0, 0.94, 1.0)`)
* **High-Density Core Hotspots:** Pure White (`#FFFFFF`) driven by additive overlap (`THREE.AdditiveBlending`)
* **Depth Write:** `depthWrite: false` on all particle and transparent materials to prevent Z-fighting and preserve additive accumulation.

### 4.2 Custom Particle Shader (`ShaderMaterial`)
* **Vertex Shader:**
  * Compute view-space normal or radial outward normal `vNormal = normalize(normalMatrix * normalize(position))`.
  * Compute view direction `vViewDir = normalize(-mvPosition.xyz)`.
  * Apply subtle time-based 3D Simplex noise displacement along the normal (`uTime * 0.35`, amplitude `0.03` for shell, `0.15` for outer halo).
  * Calculate perspective-attenuated `gl_PointSize` modulated by per-particle random seed attribute `aScale` (`1.5px` to `4.5px` base) and audio/pulse uniform `uPulse`.
* **Fragment Shader:**
  * Render soft circular/Gaussian falloff per point sprite (`dist = length(gl_PointCoord - vec2(0.5))`, discard if `dist > 0.5`).
  * **Fresnel Edge Density:** Calculate `fresnel = pow(1.0 - abs(dot(vNormal, vViewDir)), 1.8)`.
  * Boost alpha and brightness along the silhouette (`alpha = mix(0.12, 0.95, fresnel) * radialFalloff`), creating the signature hollow, glowing holographic rim while keeping the center semi-transparent.
  * Mix color between `#1CE8B5` and `#00F0FF` based on particle noise/seed, shifting toward `#FFFFFF` as `fresnel` and local intensity peak.

### 4.3 Orbital Structural Blocks (`InstancedMesh`)
* **Geometry:** Thin rectangular boxes (`BoxGeometry(0.14, 0.04, 0.08)` with slight random scale variation per instance).
* **Material:** `MeshBasicMaterial` or custom Fresnel edge-lit material (`color: '#1CE8B5'`, `transparent: true`, `opacity: 0.22`, `blending: THREE.AdditiveBlending`, `depthWrite: false`).
* **Distribution:** Distributed in broken, non-uniform arcs along tilted orbital planes (`tiltX: 18deg`, `tiltZ: -12deg`) just outside the particle shell (`r = 2.18` to `2.38`).

### 4.4 Foreground HUD Reticle Overlay
* **Shape:** Chamfered octagonal frame (`width: 0.72`, `height: 0.72`, corner bevel `0.12`) rendered via crisp `LineSegments` or custom SDF shader plane so it remains razor-sharp against the bloomed background.
* **Center Cross-Tick:** Tiny diagonal `×` (`size: 0.06`) centered inside the octagonal frame.
* **Styling:** Pure White (`#FFFFFF`), `opacity: 0.85`, `toneMapped: false` (or kept just below bloom threshold if crispness is desired, or lightly bloomed at `intensity: 0.3`).
* **Behavior:** Faces camera (`useFrame` billboard or `<Billboard>` from `@react-three/drei`) with subtle micro-lag/damping on camera orbit.

---

## 5. Post-Processing & Bloom Pipeline
Use `@react-three/postprocessing` with `<EffectComposer>` and `<Bloom>` (`mipmapBlur` enabled for multi-stage wide glow):
* **Stage 1 (Tight Rim Glow):** Handled naturally by `mipmapBlur` lower mip levels + high Fresnel rim intensity (`> 1.0` HDR values).
* **Stage 2 (Wide Atmospheric Aura):** Configure `<Bloom mipmapBlur luminanceThreshold={0.15} luminanceSmoothing={0.6} intensity={1.35} radius={0.82} />` to produce the soft `40px–60px` cyan halo bleeding into the `#000000` background.

---

## 6. Animation, State & Props Interface

### Component Props (`LuminousParticleSphereProps`)
```ts
export interface LuminousParticleSphereProps {
  radius?: number;           // Default: 2.0
  particleCount?: number;    // Default: 22000
  primaryColor?: string;     // Default: '#1CE8B5'
  secondaryColor?: string;   // Default: '#00F0FF'
  pulseIntensity?: number;   // Default: 0.0 (0.0 to 1.0 reactive beat/hover driver)
  rotationSpeed?: number;    // Default: 0.12 (rad/s)
  showReticle?: boolean;     // Default: true
  showOrbitalBlocks?: boolean; // Default: true
}
```

### `useFrame` Animation Loop
1. **Primary Shell Rotation:** Slow continuous Y-axis rotation (`rotation.y += delta * rotationSpeed`) with minor X-axis precession (`Math.sin(elapsed * 0.2) * 0.05`).
2. **Outer Halo Drift:** Independent slower rotation (`rotationSpeed * 0.4`) + continuous shader `uTime` uniform increment for organic particle shimmer.
3. **Orbital Debris:** Rotate orbital ring groups along their tilted axes at varying speeds (`0.18 rad/s` and `-0.14 rad/s`).
4. **Reactive Pulse (`pulseIntensity`):** Smoothly damp (`THREE.MathUtils.lerp`) shader uniform `uPulse` to scale particle size (`1.0x -> 1.08x`), rim brightness, and bloom intensity on beat triggers or pointer hover.

---

## 7. File Structure Recommendation for Implementation
* `src/components/LuminousParticleSphere/LuminousParticleSphere.tsx` — Main R3F assembly, `useFrame` loop, and state management.
* `src/components/LuminousParticleSphere/shaders/particleShell.glsl.ts` — Vertex & fragment shaders with 3D Simplex noise and Fresnel rim weighting.
* `src/components/LuminousParticleSphere/OrbitalBlocks.tsx` — `InstancedMesh` debris rings.
* `src/components/LuminousParticleSphere/HudReticle.tsx` — Chamfered octagonal targeting reticle + center tick.
* `src/components/LuminousParticleSphere/index.ts` — Clean barrel export.

---

## 8. Acceptance Criteria
* [ ] Sphere exhibits a distinct bright, dense bioluminescent cyan-white rim and a translucent, hollow-feeling interior (Fresnel edge distribution).
* [ ] Overlapping particles accumulate additively into pure white hotspots without square point-sprite clipping artifacts.
* [ ] Two-tier atmospheric bloom is visible against a pure `#000000` background without washing out the foreground HUD reticle.
* [ ] Tilted, broken rings of translucent cyan rectangular blocks orbit the sphere smoothly.
* [ ] Zero radial data streams or outward particle trails are present.
* [ ] Runs at a locked 60 FPS with `20,000+` particles (negotiable for performance) using a single draw call per particle layer and `InstancedMesh` for orbital blocks.

## 9. Notes
* This is a preliminary design sketch — you can change anything! The goal is to create an authentic replica of the reference image (without radial data streams). Adapt it to the current design workflow and assets, ensuring it is cost-efficient. Strike a balance between appearance and performance.