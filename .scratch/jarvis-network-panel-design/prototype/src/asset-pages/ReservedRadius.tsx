/**
 * A preview-only helper for an asset that exposes a reserved radius (`group.userData.reservedRadius`,
 * L3.4 galaxy-centre): a dashed outline of that radius on the plane, a cross at the mount point and a
 * caption, drawn as an SVG over the canvas. It is page DOM, never part of the asset's group, so it
 * adds no draw call and nothing for the asset to dispose.
 */
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

const NS = 'http://www.w3.org/2000/svg';
const STEPS = 96;

export function ReservedRadius({ group }: { group: THREE.Group }) {
  const { gl, camera } = useThree();
  const svg = useMemo(() => {
    const root = document.createElementNS(NS, 'svg');
    root.setAttribute('class', 'reserved-radius');
    root.setAttribute('aria-hidden', 'true');
    root.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible';
    const ring = document.createElementNS(NS, 'polygon');
    ring.setAttribute('style', 'fill:none;stroke:var(--centre-boundary);stroke-width:1.2;stroke-dasharray:5 4;opacity:0.9');
    const cross = document.createElementNS(NS, 'path');
    cross.setAttribute('style', 'fill:none;stroke:var(--centre-boundary);stroke-width:1.2');
    const caption = document.createElementNS(NS, 'text');
    caption.setAttribute('style', 'fill:var(--centre-boundary);font:12px ui-monospace,monospace;letter-spacing:0.04em');
    root.append(ring, cross, caption);
    return { root, ring, cross, caption };
  }, []);

  useEffect(() => {
    const host = gl.domElement.parentElement;
    host?.appendChild(svg.root);
    return () => svg.root.remove();
  }, [gl, svg]);

  useFrame(() => {
    const r = Number(group.userData.reservedRadius) || 0;
    const rect = gl.domElement.getBoundingClientRect();
    const v = new THREE.Vector3();
    const toScreen = (x: number, y: number, z: number) => {
      v.set(x, y, z).applyMatrix4(group.matrixWorld).project(camera);
      return [((v.x + 1) / 2) * rect.width, ((1 - v.y) / 2) * rect.height] as const;
    };
    const ring: string[] = [];
    for (let i = 0; i < STEPS; i++) {
      const a = (i / STEPS) * Math.PI * 2;
      const [x, y] = toScreen(r * Math.sin(a), 0, -r * Math.cos(a));
      ring.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    svg.ring.setAttribute('points', ring.join(' '));
    const [cx, cy] = toScreen(0, 0, 0);
    svg.cross.setAttribute('d', `M${cx - 7},${cy}H${cx + 7}M${cx},${cy - 7}V${cy + 7}`);
    const [, top] = toScreen(0, 0, -r);
    svg.caption.setAttribute('x', `${cx + 10}`);
    svg.caption.setAttribute('y', `${Math.min(cy, top) - 8}`);
    svg.caption.textContent = `${group.name} · reserved radius ${r.toFixed(2)} (preview helper)`;
  });
  return null;
}
