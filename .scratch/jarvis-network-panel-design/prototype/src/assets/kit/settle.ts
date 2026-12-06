/**
 * The kit's settle watch: whether any of an asset's eased lights (the tier light of L1.4 and L2.3) is
 * still approaching its target. An asset with no motion of its own hands `busy` to its handle
 * (AssetHandle.busy), so the panel keeps drawing frames while the light settles: a panel with no other
 * animated asset stops drawing at rest, which froze the light mid-ease (ticket 40). Pure, no three.js.
 */
export interface SettleWatch {
  /** True while a light tracked in the last frame had not reached its target. */
  busy(): boolean;
  /** Starts a frame: forget the last frame's lights. */
  begin(): void;
  /** Tracks one light's next value against its target, and returns the value. */
  track(next: number, target: number): number;
}

export function settleWatch(): SettleWatch {
  let settling = false;
  return {
    busy: () => settling,
    begin() { settling = false; },
    track(next, target) {
      if (next !== target) settling = true;
      return next;
    },
  };
}
