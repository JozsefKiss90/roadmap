# 08: L3 reference rings and the empty Galaxy Centre

**What to build:** The rings on the fixed plane, and the empty centre:

- **L3.1 authority-rings:** engraved, with astrolabe ticks, fading under focus.
- **L3.2 orbit-halos:** dotted orbits that follow the theme, with dots creeping slowly along them.
- **L3.3 centre-boundary:** one hairline ring at the reserved radius.
- **L3.4 galaxy-centre:** a named, empty group as the mount point, with the reserved radius exposed. It has no geometry and no pick target.

The old recessed hub disc is gone.

**Blocked by:** 02, 03, 04

**Status:** resolved

- [x] Each of L3.1 to L3.3 has a factory, an asset prototype, captures and passing contract checks; L3.4 is registered and has a prototype showing its empty mount point and the reserved radius
- [x] All rings sit at y = 0
- [x] Nothing renders, labels or picks inside the reserved centre radius, and the mount point is reachable through the test hook
- [x] The three guide rings and the two dotted orbits from the current prototype are all present
- [x] Reduced motion: the orbit dots stand still
- [x] All are "in review" in the registry

## Comments

**2026-12-04, orchestrator (merged into `jarvis-panel-01-10` at `9871ce0`).**

### What was built

- **L3.1 `l3-authority-rings`:** three engraved rings at 160, 280 and 360, with astrolabe ticks, drawn in one call. Focus fades them to 30%.
- **L3.2 `l3-orbit-halos`:** the original two dotted orbits, at 492 and 540, both now at y = 0, drawn in one call. They follow the theme, and their dots creep along the orbit. The dots stand still under reduced motion.
- **L3.3 `l3-centre-boundary`:** one hairline at exactly `CENTRE_RADIUS`.
- **L3.4 `l3-galaxy-centre`:** the factory returns the mount point itself: `galaxy-centre-mount`, with `userData.reservedRadius`, no geometry and no pick target. The meta stand-in mounts the same group. The asset page draws a preview-only SVG of the reserved radius.

The old hub disc is gone. A whole-world `centreScan()` finds nothing inside the centre.

### Commands

From the prototype folder:

- **Open an asset:** `npm run build:asset <id>`, then open `dist/<id>.html`.
- **Check and capture:** `npm run check <id>` and `npm run capture <id>`.
- **Meta check:** `node scripts/check-meta-08.mjs`, 22 checks.

### Shared-file edits

- Registry lines.
- The L3.4 stand-in now uses the asset's `createMountPoint()`.
- `context.ts` re-exports `MOUNT_NAME`.
- Hook members `drawn(code)` and `centreScan()`.
- `AssetPage.tsx` renders `ReservedRadius` when an asset exposes one.

### Open points

- The light-theme captures of L3.2 and L3.3 look washed out on the asset page. At the high tier, the page's full-scene bloom whites out the light stage. This is a shared asset-page issue: the orchestrator fixes it after wave 3 and recaptures.
- The rings sit at y = 0.002 so they don't z-fight the plates. This is within the 0.005 plane tolerance.

### Waiting on the owner

L3.1 to L3.4 are `in review` at v1. Captures are in `captures/l3-*/`.
