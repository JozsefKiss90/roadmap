/**
 * L1.3 ambient-glow: the calm light of the panel. A hemisphere light (violet sky, near-black
 * ground), a low soft-violet key from the front left, a cool rim from behind, and an emissive floor:
 * a dark annulus under the plates, from the reserved centre radius out past the rim, that glows
 * faintly. All of it breathes together over 12 seconds; under reduced motion it holds still.
 *
 * The lights cost no draw call; the floor costs one. The asset prototype adds a specimen (`specimen:
 * true`), one instanced mesh of eight small facetted stones on the mid-disc, so the light has
 * something to model; the meta prototype builds it with `specimen: false`.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import { CENTRE_RADIUS, polar, S } from '../../layout/index.ts';

export interface AmbientGlowProps extends AssetProps {
  /** Preview only: eight lit stones on the mid-disc. */
  specimen?: boolean;
}

export const AMBIENT_BREATH_PERIOD_S = 12;
const BREATH_DEPTH = 0.12;
/** The floor: under the plates (whose underside is about 0.16 below the plane), out past the rim. */
const FLOOR_Y = -0.24;
const FLOOR_OUTER = 5.1;

const LEVELS: Record<Theme, { sky: number; key: number; rim: number; floor: number }> = {
  dark: { sky: 0.85, key: 1.3, rim: 1.0, floor: 0.035 },
  light: { sky: 1.1, key: 1.2, rim: 0.85, floor: 0.03 },
};

export const createAmbientGlow: AssetFactory<AmbientGlowProps> = (props, look) => {
  const group = new THREE.Group();
  group.name = 'l1-ambient-glow';

  // Colours are set from the look by setTheme below.
  const sky = new THREE.HemisphereLight();
  sky.name = 'ambient-glow:hemisphere';
  const key = new THREE.DirectionalLight();
  key.name = 'ambient-glow:key';
  key.position.set(-6, 3.2, 5);
  const rim = new THREE.DirectionalLight();
  rim.name = 'ambient-glow:rim';
  rim.position.set(4.5, 2.4, -7);
  group.add(sky, key, rim);

  const floorGeometry = new THREE.RingGeometry(CENTRE_RADIUS * S, FLOOR_OUTER, 128, 1);
  floorGeometry.rotateX(-Math.PI / 2);
  const floorMaterial = new THREE.MeshLambertMaterial({ name: 'ambient-glow:floor' });
  const floor = new THREE.Mesh(floorGeometry, floorMaterial);
  floor.name = 'ambient-glow:floor';
  floor.position.y = FLOOR_Y;
  group.add(floor);

  const owned: { dispose(): void }[] = [floorGeometry, floorMaterial];
  let specimenMaterial: THREE.MeshPhongMaterial | null = null;
  if (props.specimen) {
    const geometry = new THREE.IcosahedronGeometry(0.22, 0);
    specimenMaterial = new THREE.MeshPhongMaterial({ name: 'ambient-glow:specimen', shininess: 60, flatShading: true });
    const stones = new THREE.InstancedMesh(geometry, specimenMaterial, 8);
    stones.name = 'ambient-glow:specimen';
    const m = new THREE.Matrix4();
    for (let i = 0; i < 8; i += 1) {
      const [x, , z] = polar((i / 8) * Math.PI * 2 + 0.3, 260, 0);
      stones.setMatrixAt(i, m.makeRotationY(i * 0.7).setPosition(x, 0.24, z));
    }
    group.add(stones);
    owned.push(geometry, specimenMaterial, stones);
  }

  let levels = LEVELS[props.theme];
  // The floor breathes through its emissive colour (the glow colour scaled), which a motion
  // signature sees; light intensities are not material state.
  const glow = new THREE.Color();
  const apply = (b: number) => {
    sky.intensity = levels.sky * b;
    key.intensity = levels.key * b;
    rim.intensity = levels.rim * b;
    floorMaterial.emissive.copy(glow).multiplyScalar(levels.floor * b);
  };
  const setTheme = (theme: Theme) => {
    levels = LEVELS[theme];
    sky.color.copy(look.colour(theme, 'lightSky'));
    sky.groundColor.copy(look.colour(theme, 'lightGround'));
    key.color.copy(look.colour(theme, 'lightKey'));
    rim.color.copy(look.colour(theme, 'lightRim'));
    floorMaterial.color.copy(look.colour(theme, 'lightGround'));
    glow.copy(look.colour(theme, 'lightKey'));
    specimenMaterial?.color.copy(look.colour(theme, 'lightSky'));
    apply(1);
  };
  setTheme(props.theme);

  /** The breath now, for a test to read. */
  let breath = 1;
  group.userData.probe = () => ({ breath, lights: { hemisphere: sky.intensity, key: key.intensity, rim: rim.intensity }, floorEmissive: floorMaterial.emissive.getHSL({ h: 0, s: 0, l: 0 }).l });

  let clock = 0;
  return {
    group,
    update(dt: number, state: AssetState) {
      if (state.reduced) breath = 1;
      else {
        clock = (clock + dt) % (AMBIENT_BREATH_PERIOD_S * 100);
        breath = 1 + BREATH_DEPTH * Math.sin((clock / AMBIENT_BREATH_PERIOD_S) * Math.PI * 2);
      }
      apply(breath);
    },
    setTheme,
    dispose() {
      group.clear();
      owned.forEach((each) => each.dispose());
    },
  };
};
