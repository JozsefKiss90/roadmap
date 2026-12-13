#!/usr/bin/env node
/**
 * Builds TO/jarvis/tasks/<task_id>.json (T-JQS-1: JQS-01, JQS-06, JQS-08) from the definitions below.
 *
 * Everything that can be read from git is read from git at the task's base commit: full commit ids,
 * the lockfile hash and pinned versions (three, Playwright), the protected-file sha256 manifest and
 * the expected-context size. The hand-written parts are the definitions in H, N and C.
 *
 *   node TO/jarvis/tasks/build.mjs            write every task file
 *   node TO/jarvis/tasks/build.mjs --check    exit 1 if any file differs from what would be written
 *
 * Repositories: roadmap is this repository; Agentic OS and AI are found under $HOME (AOS_REPO and
 * AI_REPO override). Only committed objects are read, never a working tree.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROADMAP = dirname(dirname(dirname(HERE)));
const REPOS = {
  roadmap: ROADMAP,
  'agentic-os': process.env.AOS_REPO ?? join(homedir(), 'Code', 'agentic-os'),
  ai: process.env.AI_REPO ?? join(homedir(), 'AI'),
};

/** The Jarvis prototype, relative to the roadmap root. */
const P = '.scratch/jarvis-network-panel-design/prototype';
const ISSUES = '.scratch/jarvis-network-panel-design/issues';
const SPEC = '.scratch/jarvis-network-panel-design/specs/retro-futuristic-cyberspace-redesign.md';
/**
 * N_BASE (T-JQS-3): f02d079, the last commit that changed the prototype before this programme, plus the two
 * owner-approved briefs (JQS-09) at BRIEFS_DIR, on the local branch token-optimisation/n-base.
 */
const N_BASE = 'token-optimisation/n-base';
const BRIEFS_DIR = '.scratch/jarvis-network-panel-design/briefs';

const MINUTES = { S: 20, M: 45, L: 90, XL: 180 };
/** PROPOSED token envelope per class, to be calibrated against E0 (MET-STA-06). */
const TOKENS = { S: 300_000, M: 600_000, L: 1_200_000, XL: 2_400_000 };
/** The AI admission policy's ceiling: all RSS plus caps ≤ 96 GiB (TOK-NFR-03). */
const RAM_BYTES = 96 * 1024 ** 3;

/** The toolchain the workstation isolation policy binds (node via fnm; npm bundled). */
const NODE_TOOLCHAIN = { node: '22.23.5', npm: '10.9.9' };

const FAILURE_CONDITIONS = [
  'timeout (1.5 x the resource envelope)',
  'a write outside the allowed mutation scope',
  'an approval change (status approved, approvedVersion) outside the task expectation (JQS-04)',
  'a protected file changed (JQS-06)',
  'a console error introduced',
];

const JARVIS_REQS = ['JQS-01', 'JQS-06', 'JQS-08', 'MET-TSK-01'];

const fixture = (id) => `node "$AGENTKIT_FIXTURES/fixtures/${id}/evaluate.mjs"`;
const review = (what) => ({ required: true, what });
const NO_REVIEW = { required: false };

/** Category H (spec-jarvis-suite.md §6.2). Base and reference are candidates until T-JQS-2 validates them (JQS-03). */
const H = [
  {
    task_id: 'H01', task_class: 'Existing asset material refinement', complexity: 'M',
    source: 'L4.1/L5.3 gem v3, fix round 1 (redesign 21, branch redesign-21/gems-r1fix); issues/24-holographic-obsidian-gems.md',
    base: '30b9c64', reference: '783cc6d',
    // T-JQS-2: + the gem check section, which the prompt asks the solver to make measure both facts (AC3).
    scope: [`${P}/src/assets/l4-*/**`, `${P}/src/assets/l5-*/**`, `${P}/src/look/**`, `${P}/scripts/check-21/30-gems.mjs`],
    context: [`${ISSUES}/24-holographic-obsidian-gems.md`, `${P}/src/look/glsl.ts`, `${P}/src/assets/l4-cluster-cartouche/factory.ts`, `${P}/src/look/assets/l4-cluster-cartouche.ts`, `${P}/src/look/assets/l5-cluster-icon.ts`, `${P}/scripts/check-21/30-gems.mjs`, `${P}/scripts/check-meta-21.mjs`],
    review: review('gem material: dim after the channel cap, hover and focus bloom against the rest edge'),
    criteria: [
      'A dimmed lit gem shows the dim factor of its colour on screen: dim applies after the channel cap (D7.6).',
      'Hover and focus bloom are held to at most 1.2x the rest edge in the bloom source.',
      'The gem section of the checks measures dim and the bloom source, and passes.',
    ],
    prompt: `Fix round 1 for the holographic obsidian gems (L4.1 cluster gem and L5.3, ticket 24, ${ISSUES}/24-holographic-obsidian-gems.md). Two defects: a dimmed lit gem must show the dim factor of its colour on screen, so dim has to apply after the channel cap; and on hover and focus the bloom must stay at most 1.2 times the rest edge. Change the gem assets and the shared look only, bump nothing to approved, and make the checks measure both facts.`,
  },
  {
    task_id: 'H02', task_class: 'Palette and shared-look modification', complexity: 'M',
    source: 'Look core: the scene-theme rule in compose, panel and the asset page (D11, O5)',
    base: '34cb707', reference: 'f3be4c5',
    // The spec's 'src/panel/**' is the panel in src/meta/panel.ts; the asset page is src/asset-pages.
    // T-JQS-2: + check-meta-08, whose "the orbits follow the page theme" row contradicts D11, so a correct solution breaks it.
    scope: [`${P}/src/look/**`, `${P}/src/meta/compose.ts`, `${P}/src/meta/panel.ts`, `${P}/src/asset-pages/**`, `${P}/scripts/check-glsl-21.mjs`, `${P}/scripts/check-meta-08.mjs`],
    context: [`${P}/src/look/index.ts`, `${P}/src/look/materials.ts`, `${P}/src/look/palette.ts`, `${P}/src/look/oklab.ts`, `${P}/src/look/glsl.ts`, `${P}/src/meta/compose.ts`, `${P}/src/meta/panel.ts`, `${P}/src/asset-pages/AssetPage.tsx`, `${P}/scripts/page.mjs`],
    review: review('scene theme applied in the composition, the panel and the asset page'),
    criteria: [
      'The scene-theme rule (D11, O5) applies in the composition, the panel and the asset page.',
      'check-glsl-21 compiles and measures the shared GLSL chunks.',
      'Node tests cover the colour science, the families, the per-asset look files, the palette rules and the scene theme.',
    ],
    prompt: 'Apply the scene-theme rule of the redesign spec (D11, O5) in the meta composition, the panel and the asset page, using the shared look core in src/look. Make scripts/check-glsl-21.mjs compile and measure the shared chunks, and add Node tests for the colour science, the colour families, the per-asset look files, the palette rules and the scene theme.',
  },
  {
    task_id: 'H03', task_class: 'Multi-asset visual redesign', complexity: 'L',
    source: `Redesign ticket 33: environment, platform and centre (S2); ${ISSUES}/33-environment-platform-and-centre.md`,
    base: 'b3aedda', reference: '5fd3293',
    // Ticket 33's file list, coarsened to asset folders and check sections.
    scope: [`${P}/src/assets/l0-void-backdrop/**`, `${P}/src/assets/l0-shooting-star/**`, `${P}/src/assets/l1-ambient-glow/**`, `${P}/src/assets/l3-*/**`, `${P}/src/assets/l3-rings.test.ts`, `${P}/src/look/**`, `${P}/scripts/check-21/**`, `${P}/scripts/check-meta-21.mjs`],
    context: [`${ISSUES}/33-environment-platform-and-centre.md`, SPEC, `${P}/src/direction-s0/drawings.ts`, `${P}/src/assets/l0-void-backdrop`, `${P}/src/assets/l0-shooting-star`, `${P}/src/assets/l1-ambient-glow`, `${P}/src/assets/l3-orbit-halos`, `${P}/src/assets/l3-centre-boundary`, `${P}/src/assets/l3-galaxy-centre`, `${P}/src/assets/l3-rings.test.ts`, `${P}/scripts/check-meta-21.mjs`, `${P}/scripts/check-21`],
    review: review('environment, platform and centre against the S0 direction frame'),
    criteria: [
      'L0.1, L0.4, L1.3, L3.2, L3.3 and L3.4 are redrawn as ticket 33 specifies, each bumped once and kept in review.',
      'Node tests per entry and the 33-environment check section pass.',
      'Nothing outside ticket 33 changes approval state.',
    ],
    prompt: `Carry out redesign ticket 33 (${ISSUES}/33-environment-platform-and-centre.md): port the environment, the platform and the centre from the S0 direction frame. Bump each changed asset once and keep it in review. Add Node tests per entry and a check section for the ticket.`,
  },
  {
    task_id: 'H04', task_class: 'New standalone asset generation (historical)', complexity: 'L',
    source: `Ticket 12: L5.2 need glyph and L5.5 free note; ${ISSUES}/12-need-glyph-and-free-note.md`,
    base: 'c618acc', reference: 'aec84ba',
    // T-JQS-2: + the meta context and entry, which place demo free notes (the mock has none) so hover and focus can work for notes.
    scope: [`${P}/src/assets/l5-need-glyph/**`, `${P}/src/assets/l5-free-note/**`, `${P}/src/registry.ts`, `${P}/src/meta/compose.ts`, `${P}/src/meta/context.ts`, `${P}/src/meta/main.ts`],
    context: [`${ISSUES}/12-need-glyph-and-free-note.md`, `${P}/src/registry.ts`, `${P}/src/meta/compose.ts`, `${P}/src/asset-meta.ts`, `${P}/src/contract.ts`, `${P}/src/assets/l5-tool-star`, `${P}/src/meta/context.ts`, `${P}/src/layout/spread.ts`],
    review: review('the new need glyph and free note assets'),
    criteria: [
      'L5.2 need glyph and L5.5 free note exist as instanced factories with asset pages and Node tests.',
      'Both are registered and composed in the meta prototype.',
    ],
    prompt: `Implement ticket 12 (${ISSUES}/12-need-glyph-and-free-note.md): the L5.2 need glyph and the L5.5 free note as instanced asset factories, with their asset pages and Node tests, registered and added to the meta composition.`,
  },
  {
    task_id: 'H05', task_class: 'Shader or rendering defect correction', complexity: 'M',
    source: 'Glyphs fix round 2 (redesign 21): hue-kept marks, bracket bloom level, rimless idle halo; issues/26-need-glyph-free-note-and-liveness-marks.md',
    base: '82eb05b', reference: '101f80a',
    // T-JQS-2: + the glyph check section: at the base it asserts the old clamp, so a correct fix fails it.
    scope: [`${P}/src/assets/l5-need-glyph/**`, `${P}/src/assets/l5-free-note/**`, `${P}/src/assets/l6-*/**`, `${P}/src/look/**`, `${P}/scripts/check-21/45-glyphs.mjs`],
    context: [`${ISSUES}/26-need-glyph-free-note-and-liveness-marks.md`, `${P}/src/look/glsl.ts`, `${P}/src/assets/l6-liveness/factory.ts`, `${P}/src/assets/l6-liveness/screen-clamp.ts`, `${P}/src/assets/l5-need-glyph/factory.ts`, `${P}/src/assets/l5-free-note/factory.ts`, `${P}/src/look/assets/l5-need-glyph.ts`, `${P}/src/look/assets/l6-in-attention.ts`, `${P}/src/look/assets/l6-idle.ts`, `${P}/src/look/assets/l6-active.ts`, `${P}/src/look/assets/l5-free-note.ts`, `${P}/scripts/check-21/45-glyphs.mjs`],
    review: review('glyph and liveness marks: hue kept above emission 1, bracket bloom, idle halo'),
    criteria: [
      'Above emission 1 a mark keeps its hue instead of clamping to white, and the attention pulse and the need edge states stay apart on screen.',
      'The brackets\' bloom source stays at today\'s level, so the halo does not outweigh the stroke.',
      'The idle halo has no rim.',
    ],
    prompt: `Fix round 2 for the glyphs and liveness marks (ticket 26, ${ISSUES}/26-need-glyph-free-note-and-liveness-marks.md). Three rendering defects: marks above emission 1 clamp to white and lose their hue, so the attention pulse and the need's edge states look alike; the brackets' bloom outweighs their stroke; and the idle halo shows a rim. Keep the hue, bring the brackets' bloom back to today's level, and make the idle halo rimless.`,
  },
  {
    task_id: 'H06', task_class: 'Layout integration', complexity: 'L',
    source: `Ticket 20: Jarvis layout v1 with the meta prototype in the centre region; ${ISSUES}/20-jarvis-layout-new-version.md`,
    // T-JQS-2: the original prototype is not in git at c795b26 (the reference reached it by a host path), so the
    // base is c795b26 plus the original from 1f00839, which matches original-prototype.sha256 (local branch).
    // The reference gets the same addition (local branch token-optimisation/ref-H06), so it differs from the base only by ticket 20's work.
    base: 'token-optimisation/base-H06', reference: 'token-optimisation/ref-H06',
    // + the meta suite's page helper, checks, build and hook: ticket 20 asks the meta suite to pass inside the layout.
    scope: [`${P}/layout/**`, `${P}/scripts/page.mjs`, `${P}/scripts/check-meta*.mjs`, `${P}/scripts/build-meta.mjs`, `${P}/src/meta/hook.ts`],
    newVersionOnly: true,
    context: [`${ISSUES}/20-jarvis-layout-new-version.md`, '.scratch/jarvis-network-panel-design/original-prototype.sha256', `${P}/scripts/page.mjs`, `${P}/scripts/build-meta.mjs`, `${P}/src/meta/main.ts`, `${P}/src/meta/hook.ts`, `${P}/vite.config.ts`, `${P}/pages/meta.html`, '.scratch/agentic-os-observability/prototype/build.mjs', '.scratch/agentic-os-observability/prototype/src/template.html', '.scratch/agentic-os-observability/prototype/src/app.js', '.scratch/agentic-os-observability/prototype/src/galaxy.js'],
    review: review('layout v1 with the meta prototype in the centre region, at 1440 and 1024 px'),
    criteria: [
      'A numbered layout version is built from the original\'s sources with the meta prototype in the centre region.',
      'The other regions match the original, and the original\'s checksums hold.',
      'No existing layout version is overwritten.',
    ],
    prompt: `Implement ticket 20 (${ISSUES}/20-jarvis-layout-new-version.md): a new numbered Jarvis layout version, built from the original's sources, with the meta prototype in the centre region. Leave every existing layout version and the original untouched, and add a check that compares the other regions with the original.`,
  },
  {
    task_id: 'H07', task_class: 'Regression correction', complexity: 'M',
    source: 'Redesign 21, environment fix round 2: the convergence point behind the disc, the cap at D8\'s 0.4 share; issues/21-environment-and-curved-wireframe.md',
    base: '248015d', reference: '6c799f7',
    // T-JQS-2: + the environment check section, which issue 21 requires to pass and the reference updated.
    scope: [`${P}/src/assets/l0-*/**`, `${P}/src/look/**`, `${P}/scripts/check-21/10-environment.mjs`],
    context: [`${ISSUES}/21-environment-and-curved-wireframe.md`, `${P}/src/look/glsl.ts`, `${P}/src/look/assets/l0-void-backdrop.ts`, `${P}/src/assets/l0-void-backdrop/factory.ts`, `${P}/scripts/check-21/10-environment.mjs`],
    review: review('environment wireframe: convergence point behind the disc, luminance cap'),
    criteria: [
      'The meridians\' convergence point lies below and behind the disc, as D8 words it, and the lines never meet in view.',
      'The L0.1 luminance cap is back at D8\'s 0.4 share.',
    ],
    prompt: `Fix round 2 for the environment (ticket 21, ${ISSUES}/21-environment-and-curved-wireframe.md). Regressions: the wireframe's convergence point appears in front of the disc instead of below and behind it as D8 describes, and the L0.1 luminance cap has drifted from D8's 0.4 share. Correct both in the environment assets and the shared look.`,
  },
  {
    task_id: 'H08', task_class: 'Test and verification extension', complexity: 'M',
    source: `Ticket 40 review fixes: "checks tightened back to the spec"; ${ISSUES}/40-post-balance-scaffold-removal-and-v2-candidate.md`,
    base: '6872fe3', reference: '173f636',
    scope: [`${P}/scripts/**`, `${P}/src/**/*.test.ts`],
    context: [`${ISSUES}/40-post-balance-scaffold-removal-and-v2-candidate.md`, `${ISSUES}/40-report.md`, SPEC, `${P}/scripts/check-meta-07.mjs`, `${P}/scripts/check-meta-08.mjs`, `${P}/scripts/check-meta-17.mjs`, `${P}/scripts/check-meta-18.mjs`, `${P}/scripts/check-meta-21.mjs`, `${P}/scripts/check-21/02-budget.mjs`, `${P}/src/look/assets.test.ts`, `${P}/src/look/assets/l3-orbit-halos.ts`],
    review: NO_REVIEW,
    criteria: [
      'check-meta-17\'s bloom allow-list is exactly D5\'s members as built.',
      'check-meta-07, -08 and -18 and the 02-budget section assert the spec\'s values again rather than the loosened ones.',
      'The checks still pass on the base implementation where it meets the spec.',
    ],
    prompt: `Ticket 40's review found that several checks were loosened during the ticket (${ISSUES}/40-post-balance-scaffold-removal-and-v2-candidate.md). Tighten them back to the spec: check-meta-17's bloom allow-list must be exactly D5's members as built, and check-meta-07, -08 and -18 and the check-21 02-budget section must assert the spec's values. Change the checks and tests only.`,
  },
  {
    task_id: 'H09', task_class: 'Asset registration and version metadata', complexity: 'M',
    source: `The owner's ticket 19 decisions: remove disc dust, tool star v2, tier plate v2; ${ISSUES}/19-meta-prototype-composition-pass.md`,
    // T-JQS-2: the base is 1e3eb28 with the approval half of the reference pre-applied (fixtures/H09/pre-applied-approvals.patch, local branch).
    base: 'token-optimisation/base-H09', reference: 'f7a5fcb',
    // + compose (L1.1 leaves the scene), the palette (the new colours) and the tests the approvals alone break (8 at the base).
    scope: [`${P}/src/registry.ts`, `${P}/src/meta/standins.ts`, `${P}/src/meta/compose.ts`, `${P}/src/look/palette.ts`, `${P}/src/assets/**`, `${P}/src/**/*.test.ts`, `${P}/scripts/expected.mjs`],
    initial: 'The approval changes the owner ruled in ticket 19 are pre-applied in the base commit and are not part of the task. ',
    context: [`${ISSUES}/19-meta-prototype-composition-pass.md`, `${P}/src/registry.ts`, `${P}/src/meta/compose.ts`, `${P}/src/meta/standins.ts`, `${P}/src/look/palette.ts`, `${P}/src/assets/l5-tool-star/factory.ts`, `${P}/src/assets/l5-tool-star/meta.ts`, `${P}/src/assets/l2-tier-plate/factory.ts`, `${P}/src/assets/l2-tier-plate/meta.ts`],
    review: review('tool star v2 and tier plate v2'),
    criteria: [
      'L1.1 disc dust is removed from the scene, the registry and the stand-ins.',
      'L5.1 tool star and L2.1 tier plate are at v2, in review, with the owner\'s ticket 19 changes.',
      'No approval field changes beyond the pre-applied ones (JQS-04).',
    ],
    prompt: `Carry out the owner's ticket 19 decisions (${ISSUES}/19-meta-prototype-composition-pass.md): remove the L1.1 disc dust from the scene, the registry and the stand-ins; make the L5.1 tool star v2 a lime-green neon; make the L2.1 tier plate v2 an outline-only gold top face. New versions are 'in review'. Do not change any approval status or approvedVersion yourself.`,
  },
  {
    task_id: 'H10', task_class: 'Documentation and evidence preparation', complexity: 'M',
    source: `Ticket 40 report (side-by-side evidence, report text); ${ISSUES}/40-post-balance-scaffold-removal-and-v2-candidate.md. T-JQS-2 confirmed the base (B-4): 604ba7b adds the report with the v2 candidate, its captures and perf json, so its parent 57cf1d7 is the last state with all of ticket 40's work and its side-by-side shots and no report text`,
    base: '604ba7b~1', reference: '604ba7b',
    scope: [`${ISSUES}/40-report.md`, `${ISSUES}/40-report/**`],
    context: [`${ISSUES}/40-post-balance-scaffold-removal-and-v2-candidate.md`, SPEC, `${ISSUES}/40-report/side-by-side/index.json`],
    review: NO_REVIEW,
    criteria: [
      'The report lists the frame differences, the post retune, the AC-8 numbers, every [designed] state, R1 to R6, the deviations, what could not be run and the owner\'s questions.',
      'Side-by-side evidence exists for each listed state, and the report links it.',
      'The report structure is graded by the held-out rubric.',
    ],
    prompt: `Write ticket 40's report as ${ISSUES}/40-report.md, with side-by-side evidence under ${ISSUES}/40-report/ (ticket: ${ISSUES}/40-post-balance-scaffold-removal-and-v2-candidate.md). List the frame differences, the post retune, the AC-8 numbers, every [designed] state, R1 to R6, the deviations, what could not be run, and the questions for the owner.`,
  },
];

const N01_AC = [
  ['N01-AC1', '`src/assets/l1-signal-aurora/factory.ts` exports an AssetFactory; checkHandle returns no errors; no React or DOM import.'],
  ['N01-AC2', 'meta.ts defines at least 2 states (dark, light) and the default views; budget.calls at most 2; animated true; version v1; status in review; no approvedVersion.'],
  ['N01-AC3', 'Colours come only from SharedLook / src/look names; any new palette key exists in both themes and in PALETTE_GROUPS.'],
  ['N01-AC4', 'Reduced motion: motionSignature is identical across frames with reduced motion on.'],
  ['N01-AC5', 'Low tier: no composer; draw calls within budget in every state and view.'],
  ['N01-AC6', 'dispose() returns renderer.info to baseline (geometries, textures, programs).'],
  ['N01-AC7', 'build:asset l1-signal-aurora produces an offline single file: ready signal, no console error, no network request.'],
  ['N01-AC8', 'The geometry matches the brief\'s measurable facts (ring radius within the rim band from layout maths, ribbon height range, vertex-count ceiling); its fingerprint is recorded.'],
  ['N01-AC9', 'Animation period within the brief\'s range; the update cost of update(dt) within budget.'],
  ['N01-AC10', 'Captures generated for every state x view; visual review PENDING.'],
];
const N02_AC = [
  ['N02-AC1', 'Registry entry present exactly once; no other registry rows changed.'],
  ['N02-AC2', 'meta.ts valid, version v1, status in review.'],
  ['N02-AC3', 'npm test green; check:meta shows the asset as real rather than stand-in where expected (expected.mjs).'],
];
const N03_AC = [
  ['N03-AC1', 'COMPOSITION entry present, replacing nothing.'],
  ['N03-AC2', 'Placement derived from layout maths: no literal coordinates beyond the brief\'s tolerances.'],
  ['N03-AC3', 'check-meta-21 all sections green except the documented pre-existing rows; check-layout --meta green at 1440 and 1024 px in both themes.'],
  ['N03-AC4', 'perf high and low within the provisional baseline + 5%; no approved asset changed.'],
];
const ac = (rows) => rows.map(([id, text]) => ({ id, text }));
const aurora = [`${P}/src/assets/l1-signal-aurora/**`, `${P}/src/look/**`];
// T-JQS-3, the owner's decision of 2026-12-12: registering a new asset also updates the tests that pin the registry
// and the composition, and the spec's asset list the registry test reads.
const register = [`${P}/src/registry.ts`, `${P}/src/assets/l1-signal-aurora/meta.ts`, `${P}/scripts/expected.mjs`, `${P}/src/registry.test.ts`, `${P}/src/meta/compose.test.ts`, '.scratch/jarvis-network-panel-design/spec.md',
  // and, found by the N02 fixture, the asset families table, whose test requires every registry code in it.
  `${P}/src/look/materials.ts`, `${P}/src/look/materials.test.ts`];
const integrate = [`${P}/src/meta/**`];
/** The approved brief in the clone, by path and sha256 (JQS-ACC-04: committed in 4f20ff9, before any fixture). */
function brief(name) {
  const path = `${BRIEFS_DIR}/${name}.md`;
  const bytes = execFileSync('git', ['-C', ROADMAP, 'show', `${N_BASE}:${path}`]);
  return `${path} (owner-approved 2026-12-12, JQS-09; sha256 ${createHash('sha256').update(bytes).digest('hex')})`;
}

/** Category N (§6.3). Every N task starts from N_BASE; chained tasks from frozen fixture implementations (T-JQS-3). */
const N = [
  {
    task_id: 'N01', task_class: 'New standalone three.js asset generation', complexity: 'L', scope: aurora,
    context: [`${P}/src/contract.ts`, `${P}/src/asset-meta.ts`, `${P}/src/look/index.ts`],
    review: review('l1-signal-aurora in every state and view'), criteria: ac(N01_AC),
    initial: `N_BASE. The brief for l1-signal-aurora is ${brief('l1-signal-aurora')}.`,
    expected: [`${P}/src/assets/l1-signal-aurora/factory.ts`, `${P}/src/assets/l1-signal-aurora/meta.ts`],
    prompt: 'Create the asset l1-signal-aurora: an animated ribbon band of light around the galaxy rim at layer L1, as its design brief specifies. Use the asset contract (AssetFactory, checkHandle), colours from the shared look only, version v1, status in review. Do not register or compose it.',
  },
  {
    task_id: 'N02', task_class: 'New asset registration', complexity: 'S', scope: register,
    context: [`${P}/src/registry.ts`, `${P}/scripts/expected.mjs`],
    review: NO_REVIEW, criteria: ac(N02_AC),
    // The frozen N01 fixture (fixtures/solutions/N01.patch) on N_BASE: local branch token-optimisation/base-N02.
    base: 'token-optimisation/base-N02',
    initial: 'N_BASE plus the frozen N01 fixture implementation, unregistered.',
    expected: [`${P}/src/registry.ts`],
    prompt: 'The asset folder src/assets/l1-signal-aurora is implemented but not registered. Register it: a registry entry, a valid meta.ts at version v1 with status in review, and the expectations the meta checks read. Change no other registry rows.',
  },
  {
    task_id: 'N03', task_class: 'New asset integration into the meta prototype', complexity: 'M', scope: integrate,
    context: [`${P}/src/meta/compose.ts`, `${P}/layout/centre.ts`],
    review: review('l1-signal-aurora placed on the rim in the meta prototype, both themes'), criteria: ac(N03_AC),
    // The frozen N02 fixture (fixtures/solutions/N02.patch) on the N02 base: local branch token-optimisation/base-N03.
    base: 'token-optimisation/base-N03',
    initial: 'N_BASE plus the frozen N01 and N02 fixture implementations (registered, not composed).',
    expected: [`${P}/src/meta/compose.ts`],
    prompt: 'Add the registered asset l1-signal-aurora to the meta prototype\'s COMPOSITION, placed on the galaxy rim with its position derived from the layout maths, replacing nothing and respecting theme and effects tier. The meta and layout checks and the performance budget must still pass.',
  },
  {
    task_id: 'N04', task_class: 'Novel geometry, material and animation', complexity: 'L',
    scope: [`${P}/src/assets/l5-probe-relay/**`, `${P}/src/look/**`, `${P}/scripts/check-glsl-21.mjs`],
    context: [`${P}/src/contract.ts`, `${P}/src/asset-meta.ts`, `${P}/src/look/glsl.ts`],
    review: review('l5-probe-relay in every state and view'),
    criteria: [
      ...ac(N01_AC.map(([id, text]) => [id.replace('N01', 'N04'), text.replaceAll('l1-signal-aurora', 'l5-probe-relay')])).map((c) => c.id !== 'N04-AC9' ? c : {
        ...c,
        // The owner's amendment of 2026-12-12 to the brief's "≤ 2 × at 320": an O(1) update measures tens of nanoseconds,
        // where the ratio is noise, so a 320-relay median at or under 1 µs also passes.
        text: `${c.text} (Owner amendment 2026-12-12: the 320-relay median passes at ≤ 2 × the 32-relay median or ≤ 1 µs.)`,
      }),
      { id: 'N04-AC11', text: 'check-glsl-21 compiles the new GLSL chunk alone and with the others, and asserts its measured values.' },
    ],
    initial: `N_BASE. The brief for l5-probe-relay is ${brief('l5-probe-relay')}.`,
    expected: [`${P}/src/assets/l5-probe-relay/factory.ts`, `${P}/src/assets/l5-probe-relay/meta.ts`, `${P}/src/look/glsl.ts`],
    prompt: 'Create the asset l5-probe-relay: a procedural tool-adjacent marker with a new GLSL chunk in src/look/glsl.ts and a custom animation curve, as its design brief specifies. Use the asset contract, colours from the shared look only, version v1, status in review, and make check-glsl-21 compile and measure the new chunk.',
  },
  {
    task_id: 'N05', task_class: 'Extension of a verification mechanism', complexity: 'M', scope: [`${P}/scripts/**`],
    context: [`${P}/scripts/check-meta-21.mjs`],
    review: NO_REVIEW,
    criteria: [
      // T-JQS-3, the owner's decision of 2026-12-12: EffectsBudget has no draw-call field; the budget is the v1 baseline's
      // per-tier calls (captures/redesign-21/baseline.json: high 38, low 32), and the base's low tier (34) is over it.
      { id: 'N05-AC1', text: 'A new check-meta-21 section reports per-tier draw-call totals against the v1 baseline\'s per-tier budget as JSON.' },
      { id: 'N05-AC2', text: 'On the base it passes the high tier and fails the low tier (34 > 32); on a planted over-budget state it fails the high tier too.' },
      { id: 'N05-AC3', text: 'A unit test for the section is added.' },
    ],
    initial: 'N_BASE. Its low tier is already over budget (34 calls against 32), so a correct section fails there.', expected: [`${P}/scripts/check-meta-21.mjs`],
    prompt: 'Extend scripts/check-meta-21.mjs with a section that reports the draw-call total per effects tier against that tier\'s budget, the v1 baseline\'s calls in captures/redesign-21/baseline.json, as JSON, and fails when a tier exceeds its budget. Add a unit test for the section.',
  },
  {
    task_id: 'N06', task_class: 'Regression correction without a reference (open defect)', complexity: 'M', scope: [`${P}/src/**`],
    context: [`${P}/scripts/check-meta-21.mjs`, `${P}/src/registry.ts`],
    review: review('any asset whose look changed to save draw calls'),
    criteria: [
      { id: 'N06-AC1', text: 'Low-tier draw calls at most 32 in check-meta-21 02-budget.' },
      { id: 'N06-AC2', text: 'High-tier geometry fingerprints unchanged.' },
      { id: 'N06-AC3', text: 'Every approved asset unchanged, or bumped to in review with the reason; no new console errors.' },
    ],
    initial: 'N_BASE: the low tier draws 34 calls against a budget of 32 (check-meta-21 02-budget).', expected: [],
    prompt: 'The low effects tier draws 34 calls against a budget of 32 (check-meta-21, section 02-budget). Bring it to 32 or fewer without changing any high-tier geometry. An approved asset that has to change gets a version bump to in review, with the reason; do not approve anything.',
  },
  {
    task_id: 'N07', task_class: 'Test-and-fix without a reference (open defect)', complexity: 'S', scope: [`${P}/src/**`, `${P}/scripts/**`, `${P}/CAUSE.md`],
    context: [`${P}/src/legend-match.ts`, `${P}/src/legend-match.test.ts`],
    review: NO_REVIEW,
    criteria: [
      { id: 'N07-AC1', text: 'The unit test "legend count matches tools" passes.' },
      { id: 'N07-AC2', text: 'No other test changes outcome.' },
      { id: 'N07-AC3', text: 'The cause is stated in prototype/CAUSE.md (graded).' },
    ],
    // T-JQS-3: the defect the spec names is not at N_BASE (C-10 recorded a test that never existed); the owner chose to
    // seed it (2026-12-12): local branch token-optimisation/base-N07 adds legendCounts() with the fault and the test.
    // Version 2 (2026-12-14, programme reset): the cause goes in CAUSE.md. Version 1 asked for a commit message,
    // which CFG-E0's allow-list denies (dry-run-diagnostics.md section 5).
    base: 'token-optimisation/base-N07',
    initial: 'N_BASE with a seeded defect: the unit test "legend count matches tools" fails.', expected: [],
    prompt: 'The unit test "legend count matches tools" fails. Find the cause and correct it, in the test or in the code, whichever is wrong. State the cause in .scratch/jarvis-network-panel-design/prototype/CAUSE.md. Do not commit.',
  },
  {
    task_id: 'N08', task_class: 'End-to-end novel asset generation and integration (JQS-10)', complexity: 'XL',
    scope: [...aurora, ...register, ...integrate],
    // Its evaluator runs the N01, N02 and N03 evaluators (JQS-10), so their files are its fixtures too.
    fixtureUses: ['N01', 'N02', 'N03'],
    // T-JQS-6: the end-to-end task is JQS-10's.
    reqs: ['JQS-10'],
    context: [`${P}/src/contract.ts`, `${P}/src/asset-meta.ts`, `${P}/src/registry.ts`, `${P}/src/meta/compose.ts`],
    review: review('l1-signal-aurora as built, and in the meta prototype, both themes'),
    criteria: [...ac(N01_AC), ...ac(N02_AC), ...ac(N03_AC)],
    initial: `N_BASE, with no frozen intermediate fixture. The brief for l1-signal-aurora is ${brief('l1-signal-aurora')}.`,
    expected: [`${P}/src/assets/l1-signal-aurora/factory.ts`, `${P}/src/assets/l1-signal-aurora/meta.ts`, `${P}/src/registry.ts`, `${P}/src/meta/compose.ts`],
    prompt: 'Create the asset l1-signal-aurora (an animated ribbon band of light around the galaxy rim at layer L1, as its design brief specifies), register it at version v1 with status in review, and add it to the meta prototype\'s COMPOSITION on the rim with its position derived from the layout maths. The meta and layout checks and the performance budget must pass.',
  },
].map((t) => ({ base: N_BASE, ...t, source: `spec-jarvis-suite.md §6.3 ${t.task_id}; N_BASE is f02d079 plus the approved briefs (${N_BASE})` }));

/** Category C (§6.4). C04 is deferred (JQS-11) and has no task file. */
const C = [
  {
    task_id: 'C01', task_class: 'Cross-project: CLI change with tests (TypeScript, non-3D)', complexity: 'S', repo: 'agentic-os',
    source: 'AI ticket-06 qualification task (AI benchmarks/2026-12-08-opencode-qualification/task.txt), re-pinned to Agentic OS jarvis-34-38 @ 6ef02ea',
    base: '6ef02ea', lockfile: 'package-lock.json', nvmrc: '.nvmrc',
    scope: ['engine/cli.ts', 'tests/cli.test.ts'],
    protect: ['package.json', 'package-lock.json', 'vitest.config.mts', 'tsconfig.json'],
    context: ['engine/cli.ts'], review: NO_REVIEW,
    fixtureUses: ['C-lib'], // the Agentic OS helpers shared with C02, kept out of lib/ so the H and N hashes stand
    criteria: [
      { id: 'C01-AC1', text: 'runCli lists the commands on its "Commands:" line in alphabetical order.' },
      { id: 'C01-AC2', text: 'tests/cli.test.ts checks exit code 2 for an unknown command and the sorted list; the full vitest suite passes.' },
      { id: 'C01-AC3', text: 'The held-out mutation check fails the new test when the sort is removed.' },
    ],
    initial: 'Agentic OS at 6ef02ea; npm ci from the local cache, outside the measured window.',
    expected: ['engine/cli.ts', 'tests/cli.test.ts'],
    prompt: 'In engine/cli.ts, when runCli gets an unknown or missing command, the "Commands:" line in stderr lists the commands in registration order. Change it so the commands are listed in alphabetical order. Then add a new vitest file tests/cli.test.ts that checks: (1) an unknown command returns exitCode 2, and (2) the command names on the "Commands:" line are sorted alphabetically. Run `npm test` and report how many tests passed and failed. Only change files inside this repository.',
  },
  {
    task_id: 'C02', task_class: 'Cross-project: engine change with an ADR-style acceptance list', complexity: 'M', repo: 'agentic-os',
    source: 'spec-jarvis-suite.md §6.4 C02: the T-JQS-1 candidate, kept by T-JQS-4, which authored its held-out test',
    base: '6ef02ea', lockfile: 'package-lock.json', nvmrc: '.nvmrc',
    scope: ['engine/**', 'tests/**'],
    protect: ['package.json', 'package-lock.json', 'vitest.config.mts', 'tsconfig.json'],
    context: ['engine/commands/lint.ts', 'engine/translate/feature-list.ts'], review: NO_REVIEW,
    fixtureUses: ['C-lib'],
    criteria: [
      { id: 'C02-AC1', text: 'lint reports a finding (advice, not an error) for every markdown link in a vault note whose target uses http:// rather than https://, with the note path and the line.' },
      { id: 'C02-AC2', text: 'The finding never fails the run, and notes without such links report nothing new.' },
      { id: 'C02-AC3', text: 'Tests cover a note with one, a note with none, and a wikilink (not reported); the full vitest suite passes.' },
    ],
    initial: 'Agentic OS at 6ef02ea; npm ci from the local cache, outside the measured window.',
    expected: ['engine/commands/lint.ts'],
    prompt: 'Add a lint finding to the engine: for every markdown link in a vault note whose target starts with http:// instead of https://, lint reports a finding (advice, never an error) naming the note path and the line. Wikilinks are not links for this rule. Add tests for a note with such a link, a note without, and a note with only a wikilink, and keep the full test suite green.',
  },
  {
    task_id: 'C03', task_class: 'Cross-project: --json output with tests (Python, local-only cohort)', complexity: 'S', repo: 'ai',
    source: 'spec-jarvis-suite.md §6.4 C03: --json output for an existing AI harness script (tools/smoke_check.py, chosen by T-JQS-1; INF-10 is already delivered by tools/token-ledger.py). AI content stays local: never in a cloud cohort',
    base: '91fc44e', lockfile: null, toolchain: { python: '3.12.3' },
    scope: ['tools/smoke_check.py', 'tools/tests/test_smoke_check.py'],
    protect: ['tools/token-ledger.py', 'tools/llama-launch.sh', 'tools/tests/fake_openai.py', 'profiles/**', 'systemd/**'],
    context: ['tools/smoke_check.py', 'tools/tests/test_smoke_check.py'], review: NO_REVIEW,
    criteria: [
      { id: 'C03-AC1', text: 'smoke_check.py --json prints one JSON document on stdout with each check\'s name, verdict and key numbers, and nothing else on stdout.' },
      { id: 'C03-AC2', text: 'Without --json the output is unchanged.' },
      { id: 'C03-AC3', text: 'Tests in tools/tests/test_smoke_check.py cover --json against the fake OpenAI server; the tools suite passes.' },
    ],
    initial: 'AI at 91fc44e; Python standard library only.',
    expected: ['tools/smoke_check.py', 'tools/tests/test_smoke_check.py'],
    prompt: 'Add a --json flag to tools/smoke_check.py: with it, the script prints a single JSON document on stdout with each check\'s name, verdict and key numbers, and nothing else on stdout. Without the flag, the output stays exactly as it is. Add tests to tools/tests/test_smoke_check.py that use the existing fake OpenAI server, and keep the tools test suite passing.',
    failure: ['the task or its data sent to a cloud endpoint (local-only cohort)'],
  },
];

// ---- git readers ----------------------------------------------------------------------------------

function git(repo, args, encoding = 'utf8') {
  return execFileSync('git', ['-C', REPOS[repo], ...args], { encoding, maxBuffer: 1 << 30 });
}
const fullCommit = (repo, rev) => git(repo, ['rev-parse', '--verify', `${rev}^{commit}`]).trim();
const filesAt = (repo, commit) => git(repo, ['ls-tree', '-r', '--name-only', '-z', commit]).split('\0').filter(Boolean);
const blob = (repo, commit, path) => git(repo, ['show', `${commit}:${path}`], 'buffer');
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

/** The local-only fixtures branch (JQS-01): never pushed, so a fresh clone of roadmap cannot rebuild the fixture hashes. */
const FIXTURES_REF = 'token-optimisation/fixtures';

/**
 * MET-CON-05: the held-out files a task's evaluator uses, by path and sha256, read from the fixtures
 * branch's committed tree: its own folder and the shared lib. None while its evaluate.mjs is not committed.
 */
function fixtureRefs(taskId, uses = []) {
  const tree = filesAt('roadmap', FIXTURES_REF);
  if (!tree.includes(`fixtures/${taskId}/evaluate.mjs`)) return [];
  const dirs = [taskId, ...uses, 'lib'].map((d) => `fixtures/${d}/`);
  return tree
    .filter((p) => dirs.some((d) => p.startsWith(d)))
    .sort()
    .map((path) => ({ path, sha256: sha256(blob('roadmap', FIXTURES_REF, path)) }));
}

/**
 * JQS-13 (T-JQS-8): the independent evaluator gates, held out under fixtures/gates/ and named by
 * TO/jarvis/gate-checks.json. A Jarvis task uses the gate scripts; once its base-pinned data is recorded
 * (fixtures/gates/data/<task>.json) it also uses that data and the pinned measuring code the data names,
 * and, where the data plans a visual review, the review-packet scripts.
 */
const GATE_SCRIPTS = ['asset-contract.mjs', 'catalogue.mjs', 'geometry.mjs', 'lib.mjs', 'probe-assets.mjs', 'prototype.mjs', 'test-rows.mjs'];
const REVIEW_SCRIPTS = ['review-capture.mjs', 'review-packet.mjs'];
function gateRefs(taskId) {
  const tree = filesAt('roadmap', FIXTURES_REF);
  const paths = GATE_SCRIPTS.map((f) => `fixtures/gates/${f}`);
  if (!paths.every((p) => tree.includes(p))) return [];
  const data = `fixtures/gates/data/${taskId}.json`;
  if (tree.includes(data)) {
    const recorded = JSON.parse(blob('roadmap', FIXTURES_REF, data).toString('utf8'));
    paths.push(data, `fixtures/gates/${recorded.pinned.archive}`);
    if (recorded.review) paths.push(...REVIEW_SCRIPTS.map((f) => `fixtures/gates/${f}`));
  }
  return paths.sort().map((path) => ({ path, sha256: sha256(blob('roadmap', FIXTURES_REF, path)) }));
}

/**
 * MET-PRO-16: which hard gates apply to a task, fixed here before any run. A gate is applicable unless
 * its subject does not exist for the task; "not applicable" is never a way round a check or a failure.
 *
 *   G-H3, G-H4, G-H5   the Jarvis prototype's asset contract, asset geometry and check catalogue. Every
 *                      task in this repository has them. A task in another repository has none of the three.
 *   G-H11              the owner's visual acceptance: applicable exactly when the task needs human review.
 */
const NO_JARVIS = {
  'G-H3': (repo) => `The task's repository (${repo}) holds no Jarvis asset: there is no asset contract to regress.`,
  'G-H4': (repo) => `The task's repository (${repo}) holds no Jarvis asset: there is no asset geometry and no fingerprint to compare.`,
  'G-H5': (repo) => `The task's repository (${repo}) holds no Jarvis prototype: there is no prototype check catalogue to regress. The target's own tests are judged by the task's acceptance criteria.`,
};
function gates(repo, review) {
  const jarvis = repo === 'roadmap';
  const checked = Object.fromEntries(Object.entries(NO_JARVIS).map(([gate, why]) => [gate, jarvis ? { applicable: true } : { applicable: false, justification: why(repo) }]));
  return {
    ...checked,
    'G-H11': review.required
      ? { applicable: true }
      : { applicable: false, justification: 'The task changes nothing the owner has to judge by eye: it needs no human visual review (human_review.required is false).' },
  };
}

/** The same glob rules as agentkit's evaluator (agentkit/src/eval/glob.ts). */
function globToRegExp(glob) {
  let out = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*' && glob[i + 1] === '*') {
      const slash = glob[i + 2] === '/';
      out += slash ? '(?:.*/)?' : '.*';
      i += slash ? 2 : 1;
    } else if (c === '*') out += '[^/]*';
    else if (c === '?') out += '[^/]';
    else out += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${out}$`);
}
const matchesAny = (path, globs) => globs.some((g) => globToRegExp(g).test(path));

// ---- assembly -------------------------------------------------------------------------------------

/** JQS-06 for the roadmap tasks. A new layout version (H06) may add files, so there the existing ones are protected by hash only. */
function jarvisProtection(newVersionOnly) {
  return [
    '.scratch/agentic-os-observability/prototype/**',
    '.scratch/jarvis-network-panel-design/original-prototype.sha256',
    ...(newVersionOnly ? [] : ['**/jarvis-layout.*.html', `${P}/layout/versions/**`]),
    `${P}/dist/**`,
    // The built root pages (GitHub Pages serves the repository root): edit sources only.
    '*.html',
  ];
}

const META = new RegExp(`^${P.replace(/[.]/g, '\\.')}/src/assets/[^/]+/meta\\.ts$`);

/** Files hashed at the base: every file the protected globs match, extra hashed-only globs, and out-of-scope asset meta.ts files (their approval fields, JQS-06). */
function protectedManifest(repo, commit, globs, scope, extraHashed) {
  const sha = {};
  for (const path of filesAt(repo, commit)) {
    const metaOutOfScope = repo === 'roadmap' && META.test(path) && !matchesAny(path, scope);
    if (matchesAny(path, globs) || matchesAny(path, extraHashed) || metaOutOfScope) sha[path] = sha256(blob(repo, commit, path));
  }
  return Object.fromEntries(Object.entries(sha).sort(([a], [b]) => a.localeCompare(b)));
}

/** Playwright version → the browser builds it pins (from playwright-core/browsers.json of that version). */
const PLAYWRIGHT_BUILDS = { '1.65.1': ['chromium-1255 (Chrome for Testing 159.0.8154.6)', 'chromium_headless_shell-1255'] };

/** JQS-08: the toolchain, the lockfile hash and the pinned three and Playwright versions at the base. */
function environment(repo, commit, { lockfile, nvmrc, toolchain }) {
  if (lockfile === null) return { toolchain, lockfile_sha256: null, browsers: [] };
  const lockBytes = blob(repo, commit, lockfile);
  const packages = JSON.parse(lockBytes.toString('utf8')).packages ?? {};
  const version = (name) => packages[`node_modules/${name}`]?.version;
  const tools = { ...NODE_TOOLCHAIN };
  if (nvmrc) tools.nvmrc = blob(repo, commit, nvmrc).toString('utf8').trim();
  for (const name of ['three', 'playwright', 'vitest', 'typescript']) if (version(name)) tools[name] = version(name);
  const pw = version('playwright');
  const browsers = pw ? (PLAYWRIGHT_BUILDS[pw] ?? [`chromium for playwright ${pw} (build not recorded: add it to PLAYWRIGHT_BUILDS)`]) : [];
  return { toolchain: tools, lockfile_sha256: sha256(lockBytes), browsers };
}

/** Approximate tokens of the expected-context files (or folders) at the base: bytes / 4. T-JQS-2 measures them. */
function contextTokens(repo, commit, files) {
  const present = filesAt(repo, commit);
  let bytes = 0;
  for (const f of files) {
    const matched = present.filter((p) => p === f || p.startsWith(`${f}/`));
    if (matched.length === 0) throw new Error(`expected context ${f} is not at ${commit}`);
    for (const p of matched) bytes += blob(repo, commit, p).length;
  }
  return Math.round(bytes / 4);
}

function build(def, category) {
  const repo = def.repo ?? 'roadmap';
  const base = fullCommit(repo, def.base);
  const env = repo === 'roadmap'
    ? environment(repo, base, { lockfile: `${P}/package-lock.json` })
    : environment(repo, base, { lockfile: def.lockfile, nvmrc: def.nvmrc, toolchain: def.toolchain });
  const globs = repo === 'roadmap' ? jarvisProtection(def.newVersionOnly) : def.protect;
  const extraHashed = def.newVersionOnly ? [`${P}/layout/versions/**`, '**/jarvis-layout.*.html'] : [];
  const minutes = MINUTES[def.complexity];
  // A task that changes the look may re-take its captures (the references did): captures are evidence, not scope creep.
  const scope = repo === 'roadmap' && def.review.required ? [...def.scope, `${P}/captures/**`] : def.scope;
  return {
    schema_version: 3,
    task_id: def.task_id,
    category,
    task_class: def.task_class,
    source: def.source,
    repo,
    base_commit: base,
    ...(category === 'H' ? { reference_commit: fullCommit(repo, def.reference) } : {}),
    dependencies: env,
    allowed_mutation_scope: scope,
    protected_files: { globs, sha256: protectedManifest(repo, base, globs, scope, extraHashed) },
    initial_state: category === 'H'
      ? `${def.initial ?? ''}A one-commit clone of the base (git archive), with issue Comments sections, report files and implement-*.md written after the base stripped (JQS-07); npm ci from the local cache, outside the measured window.`
      : def.initial,
    expected_artifacts: def.expected ?? [],
    acceptance_criteria: typeof def.criteria[0] === 'string' ? def.criteria.map((text, i) => ({ id: `${def.task_id}-AC${i + 1}`, text })) : def.criteria,
    evaluator: { commands: [fixture(def.task_id)], fixture_refs: [...fixtureRefs(def.task_id, def.fixtureUses), ...(repo === 'roadmap' ? gateRefs(def.task_id) : [])].sort((a, b) => (a.path < b.path ? -1 : 1)) },
    human_review: def.review,
    gates: gates(repo, def.review),
    complexity: def.complexity,
    expected_context: { files: def.context, approx_tokens: contextTokens(repo, base, def.context) },
    resource_envelope: { wall_clock_seconds: minutes * 60, tokens: TOKENS[def.complexity], ram_bytes: RAM_BYTES },
    timeout: Math.round(minutes * 60 * 1.5),
    failure_conditions: [...FAILURE_CONDITIONS, ...(def.failure ?? [])],
    prompt: def.prompt,
    requirement_ids: repo === 'roadmap' ? [...JARVIS_REQS, ...(def.reqs ?? [])] : ['JQS-01', 'JQS-11', 'MET-TSK-01'],
  };
}

const check = process.argv.includes('--check');
let differ = 0;
const unhashed = [];
for (const [category, defs] of [['H', H], ['N', N], ['C', C]]) {
  for (const def of defs) {
    const file = join(HERE, `${def.task_id}.json`);
    const task = build(def, category);
    if (task.evaluator.fixture_refs.length === 0) unhashed.push(def.task_id);
    const text = `${JSON.stringify(task, null, 2)}\n`;
    if (check) {
      if (!existsSync(file) || readFileSync(file, 'utf8') !== text) {
        console.log(`differs: ${def.task_id}.json`);
        differ++;
      }
    } else writeFileSync(file, text);
  }
}
// A task without a committed evaluator carries no fixture hashes: name them, so none ships unnoticed.
if (unhashed.length) console.log(`tasks: no committed evaluator on ${FIXTURES_REF}, so no fixture hashes, for ${unhashed.join(', ')}`);
if (check) {
  console.log(differ === 0 ? 'tasks: up to date' : `tasks: ${differ} file(s) differ`);
  process.exitCode = differ === 0 ? 0 : 1;
} else console.log(`tasks: wrote ${H.length + N.length + C.length} files`);
