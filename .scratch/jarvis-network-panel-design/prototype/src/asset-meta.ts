/**
 * What an asset folder tells the registry about itself (its `meta.ts`): its id, version, approval,
 * factory, and what its asset prototype page steps through. One file per asset, so an approval or a
 * new state touches only that asset's own folder.
 */
import type { AssetFactory, AssetProps, AssetState, Theme } from './contract.ts';

export const APPROVAL_STATUSES = ['not started', 'in review', 'changes requested', 'approved'] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];

/** One state the asset prototype's stepper offers, and the fragment names (`#state=<name>`). */
export interface PreviewState<P extends AssetProps = AssetProps> {
  name: string;
  /** What the HUD shows; the name if not given. */
  label?: string;
  /** A theme this state is judged in; the theme switch still overrides it. */
  theme?: Theme;
  /** The per-frame state, less reduced and tier, which the page's switches own. */
  state?: Omit<AssetState, 'reduced' | 'tier'>;
  /** Props this state builds the asset with; the handle is made anew when they change. */
  props?: Partial<P>;
}

/** A camera preset (`#view=<name>`). */
export interface CameraView {
  name: string;
  position: readonly [number, number, number];
  target: readonly [number, number, number];
  fov?: number;
}

/** The camera presets an asset gets unless it names its own: the panel's home camera, top and side. */
export const DEFAULT_VIEWS: readonly CameraView[] = [
  { name: 'panel', position: [0, 10.32, 13.0], target: [0, 0, 0] },
  { name: 'top', position: [0, 16.6, 0.01], target: [0, 0, 0] },
  { name: 'side', position: [0, 1.2, 16.6], target: [0, 0, 0] },
];

export interface AssetMeta<P extends AssetProps = AssetProps> {
  /** The folder name: `l<layer>-<spec name>`, e.g. l0-void-backdrop. */
  id: string;
  /** This asset's version, bumped on every reviewed change (v1, v2, ...). */
  version: string;
  /** Agents set at most "in review"; only the owner sets "approved". */
  status: ApprovalStatus;
  /** The version the owner approved, or null. */
  approvedVersion: string | null;
  factory: AssetFactory<P>;
  /** The props the factory is built with, before a state's own props. */
  props: P;
  /** The states the prototype steps through; the first is the default. */
  states: readonly PreviewState<P>[];
  /** Camera presets; the first is the default. DEFAULT_VIEWS if not given. */
  views?: readonly CameraView[];
  /** The budget the spec gives, checked as measured draw calls. */
  budget: { calls: number };
  /** True if the asset changes with time when motion is not reduced (the contract check then also expects change). */
  animated: boolean;
}

/** Types an asset's meta against the contract; returns it unchanged. */
export function defineAsset<P extends AssetProps>(meta: AssetMeta<P>): AssetMeta<P> {
  return meta;
}
