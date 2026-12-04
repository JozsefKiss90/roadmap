# 18: L9 motion: extended reveal, camera flights, idle drift

**What to build:** The panel's motion:

- **L9.3 reveal-sequence:** on first load the void fades in, the plates settle and the stars ignite from the centre outward, over 1.5 to 2.5 seconds.
- **L9.4 camera-flight:** the existing spherical orbit-tween flights, kept with an ease-out.
- **L9.5 idle-drift:** after 20 seconds untouched the disc turns about 0.5 degrees a second, and stops on any input.

Reduced motion makes the reveal instant, the flights jump cuts and the drift off.

**Blocked by:** 07, 10

**Status:** resolved

- [x] The reveal plays once on load in the described order and ends at rest, with the ready signal after rest
- [x] Focus changes fly the camera along an orbit with ease-out, as in the current prototype
- [x] Idle drift starts after 20 seconds without input and stops on pointer, wheel or key input
- [x] Reduced motion: instant reveal, jump-cut flights, no drift, and no running animation

## Comments

**2026-12-04, orchestrator (merged into `jarvis-panel-11-20` at `64acf53`, worktree commits `36f44d3` and `20b7c80`).**

### What was built

- **`src/effects/l9-reveal-sequence/timeline.ts`:** pure functions that every asset uses to read the reveal: `voidFade`, `plateSettle` and `ignition`.
  - **Extended reveal (L9.3), 2 s:**
    - the void fades in over 0 to 0.3 of the reveal;
    - the plates settle in turn over 0.12 to 0.71;
    - the stars ignite by radius, from the centre outward, over 0.42 to 1.0.
  - **Carried-over reveal:** the original 1.5 s sweep by angle.
- **`src/meta/motion.ts`** (Node-tested):
  - `flightProgress`: galaxy.js's exponential ease-out over 700 ms;
  - `orbitAt`: the spherical orbit tween, taking the short way round;
  - `createDrift`: starts after 20 s, turns 0.5°/s, and stops on `touch()`.
- **Approval:** L9.3 and L9.5 switch on only when approved, or named in `--approve`. Until then the carried-over reveal plays and there is no drift. L9.4 keeps the existing flights either way.
- **Ready signal:** `html[data-ready]` is set only once the reveal has come to rest, through `panel.whenAtRest()`.
- **Drift:** pointer, wheel and key input anywhere on the page stop it. Flights and picking account for the drifted disc.
- **Reduced motion:** the reveal is instant, flights are jump cuts, there is no drift, and the render loop idles.

### Commands

Run from the prototype folder:
- `node scripts/check-meta-18.mjs`, 35 checks. `--quick` skips the 21 s real-time drift test, and `--capture` writes captures to `captures/motion-18/`. It measures:
  - the reveal takes 2.0 s, ending at rest before the ready signal;
  - the order: void, then plates, then stars;
  - star ignition time against radius: r = 0.993;
  - a tier flight is monotone ease-out at a constant orbit radius;
  - the drift turns 0.500°/s, starts 20.0 s after rest in real time, and is stopped by pointer, wheel and key input;
  - under reduced motion, no frames are drawn at rest.
- A test build reads `#idle-ms=<ms>` to shorten the drift delay. The shipped page never does.

### Shared-file edits

- `src/meta/panel.ts`: reveal, flights and drift, plus `motion()` and `whenAtRest`. The merge conflicted with ticket 16's legend code; both were kept.
- `src/meta/hook.ts`: a `motion()` member under `// ticket 18`, and `effectNote` covers L9.3 to L9.5.
- `src/meta/main.ts`: the ready signal waits for rest. It conflicted with ticket 16's hook option; both were kept.
- `src/registry.ts`: L9.3 to L9.5 added to `EFFECTS`.
- `src/meta/standins.ts`: the stand-ins use the timeline. It conflicted with ticket 16's legend reads; both were kept.
- Asset factories: L5.1, L5.2, L5.5 and the L6 liveness overlays now use `ignition`, L2.1 uses `plateSettle`, and L0.1 gets a `uReveal` uniform. Without L9.3 approved they behave as before.
- `scripts/check-meta-07.mjs`: reads the plate settle mid-reveal.
- `scripts/check-meta.mjs` (edited by the orchestrator, because the old check asserted the old behaviour): "the reveal plays once on load" now reads `metaPanel.motion().reveal` (started, then came to rest), not a reveal value below 1 at the ready signal.

### Waiting on the owner

L9.3, L9.4 and L9.5 are `in review` at v1. Captures are in `captures/motion-18/`.

### For the owner to rule on

- **Long frames:** any single long frame counts for at most 100 ms on the reveal clock, so the shader-compile frames don't skip the start of the reveal.
- **Flights and drift:** flights account for the drift's turn.
- **Effect records:** L9.3 to L9.5 have records, so they go through approval like the other effects.
