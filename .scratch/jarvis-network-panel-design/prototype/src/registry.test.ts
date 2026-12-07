import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { APPROVAL_STATUSES, REGISTRY, REMOVED, resolveAsset } from './registry.ts';

/** Every asset table row of the spec ("| L<layer>.<n> <name> |"), and whether the owner removed it. */
function specRows(): { code: string; name: string; removed: boolean }[] {
  const spec = readFileSync(new URL('../../spec.md', import.meta.url), 'utf8');
  return [...spec.matchAll(/^\| (L\d\.\d) ([a-z-]+) \|.*$/gm)].map((match) => ({ code: match[1]!, name: match[2]!, removed: /Removed by the owner/.test(match[0]) }));
}

/** The asset list as the spec writes it, less the rows the owner removed. */
function specAssets(): { code: string; name: string }[] {
  return specRows().filter((row) => !row.removed);
}

test('the spec lists 50 assets, L0.1 to L9.7 (L9.6 and L9.7 the owner\'s requests of 2026-12-07); the owner removed six (L1.1; L0.2, L0.3, L1.2 and L7.3 in spec revision 3, D2; L3.3 on 2026-12-07), leaving 44', () => {
  const rows = specRows();
  assert.equal(rows.length, 50);
  assert.equal(rows[0]!.code, 'L0.1');
  assert.equal(rows.at(-1)!.code, 'L9.7');
  assert.deepEqual(rows.filter((row) => row.removed).map((row) => row.code), ['L0.2', 'L0.3', 'L1.1', 'L1.2', 'L3.3', 'L7.3']);
  assert.equal(specAssets().length, 44);
  assert.equal(REGISTRY.length, 44);
});

test('a removed asset does not resolve, and REMOVED lists exactly the rows the spec marks removed', () => {
  for (const row of specRows().filter((r) => r.removed)) assert.throws(() => resolveAsset(row.code), /no asset/i, row.code);
  assert.deepEqual(REMOVED.map((r) => r.code), specRows().filter((r) => r.removed).map((r) => r.code));
  for (const row of specRows().filter((r) => r.removed)) assert.equal(REMOVED.find((r) => r.code === row.code)!.id, `l${row.code[1]}-${row.name}`);
});

test('every asset in the spec resolves through the registry, by code and by id', () => {
  for (const { code, name } of specAssets()) {
    const id = `l${code[1]}-${name}`;
    assert.equal(resolveAsset(code).id, id, code);
    assert.equal(resolveAsset(id).code, code, id);
  }
  assert.equal(REGISTRY.length, specAssets().length, 'no asset the spec does not list');
});

test('an unknown asset id does not resolve', () => {
  assert.throws(() => resolveAsset('l0-no-such-asset'), /no asset/i);
});

/**
 * The owner approved the whole redesign as it stands (spec revision 3, tickets 32 to 40) on 2026-12-07
 * and promoted it to layout v2: every entry is approved at the version below. (The earlier approvals of
 * 2026-12-04, at v1 and the ticket 19 adjustments, are in the git history.)
 */
const APPROVED_2026_12_07: Record<string, string> = {
  'L0.1': 'v3', 'L0.4': 'v3', 'L1.3': 'v3', 'L1.4': 'v5', 'L2.1': 'v5', 'L2.2': 'v3', 'L2.3': 'v4', 'L2.4': 'v3', 'L2.5': 'v2',
  'L3.1': 'v3', 'L3.2': 'v3', 'L3.4': 'v2', // L3.3 (v3) removed by the owner, 2026-12-07
  'L4.1': 'v4', 'L4.2': 'v2', 'L5.1': 'v4', 'L5.2': 'v3', 'L5.3': 'v4',
  'L5.4': 'v5', 'L5.5': 'v3', 'L6.1': 'v4', 'L6.2': 'v4', 'L6.3': 'v4', 'L6.4': 'v4', 'L6.5': 'v3', 'L6.6': 'v3', 'L6.7': 'v3',
  'L6.8': 'v3', 'L7.1': 'v2', 'L7.2': 'v2', 'L8.1': 'v2', 'L8.2': 'v2', 'L8.3': 'v3', 'L8.4': 'v3', 'L8.5': 'v3', 'L8.6': 'v3',
  'L8.7': 'v3', 'L8.8': 'v2', 'L9.1': 'v3', 'L9.2': 'v3',
};

test('the void backdrop is built and approved by the owner', () => {
  const record = resolveAsset('L0.1');
  assert.equal(record.id, 'l0-void-backdrop');
  assert.equal(record.layer, 0);
  assert.equal(record.status, 'approved');
  assert.equal(typeof record.factory, 'function');
});

/**
 * The owner's recolour requests of 2026-12-07. The first: spokes, dial, brackets and needs, and what
 * quotes them (the tier icon and the legend's and hover card's need swatch). The second (recolour 2):
 * fewer brackets in #C455FF and a glowing unlit dial (L4.2 and L2.3, already in review, stay at the one
 * version up: a version is what the owner reviews, and neither has been reviewed since), and the unlit
 * crystal (L4.1, and L5.3, which draws through it). Each entry is one version up, in review, its approval
 * still at the 2026-12-07 version until the owner approves the new one.
 */
/**
 * The owner's recolours of 2026-12-07 (spokes, dial, brackets, needs; fewer violet brackets, the unlit
 * dial's glow, vivid unlit crystals; no white dots on the lit crystals), approved by the owner the same
 * day: each of these entries is approved one version above its layout v2 version.
 */
const RECOLOUR_APPROVED: Record<string, string> = {
  'L2.2': 'v4', 'L2.3': 'v5', 'L4.2': 'v3', 'L5.2': 'v4', 'L5.4': 'v6', 'L8.3': 'v4', 'L8.4': 'v4',
  'L4.1': 'v5', 'L5.3': 'v5',
};

/**
 * The owner's request of 2026-12-07 for the gems ("sharp edges, shiny surfaces and a slight glow ...
 * one master asset, then replace them all"): L4.1 and L5.3 (which draws through it) restyled one
 * version above their approved recolour, and approved by the owner the same day ("excellent, approved").
 */
const GEM_MASTER_APPROVED: Record<string, string> = { 'L4.1': 'v6', 'L5.3': 'v6' };

/**
 * The owner's request of 2026-12-07, approved in advance ("The catalogued faint tool cubes are very dim
 * ... as bright as they are when selected in the legend and, when selected, ... even brighter. Also do the
 * same for the inactive cluster obsidians."): L6.4 faint and L5.1, which draws it; L4.1 and L5.3.
 */
const BRIGHTER_REST_APPROVED: Record<string, string> = { 'L4.1': 'v7', 'L5.3': 'v7', 'L5.1': 'v5', 'L6.4': 'v5' };

/**
 * The owner's requests of 2026-12-07 after the recolours: L3.4 as a luminous particle sphere (brief
 * rez-luminous-sphere-r3f-spec.md); glass-like, slightly transparent authority-ring blocks and spokes with
 * a slight glow (L3.1, L2.2); Dim and Hide as one toggle, the Catalogued label gone, a Titles toggle
 * (L8.5); the galaxy caption reading "tools implemented" (L8.6). Each one version above the one before,
 * approved by the owner the same day with the whole panel ("I approve of the Galaxy Network panel that we
 * have worked on so far"), and released as layout v3.
 */
const LAYOUT_V3_APPROVED: Record<string, string> = { 'L3.4': 'v3', 'L3.1': 'v4', 'L2.2': 'v5', 'L8.5': 'v4', 'L8.6': 'v4' };

/** The owner's request of 2026-12-07, the HUD keys styled as on the Jarvis page before the panel, approved with layout v4. */
const LAYOUT_V4_APPROVED: Record<string, string> = { 'L8.5': 'v5' };

/** In review, not yet approved: none since layout v4. */
const IN_REVIEW: Record<string, string> = {};

test('the owner approved the redesign as layout v2, then the recolours (2026-12-07): each entry approved at its version', () => {
  for (const [code, version] of Object.entries(APPROVED_2026_12_07)) {
    const record = resolveAsset(code);
    const next = RECOLOUR_APPROVED[code];
    if (next) assert.equal(versionNumber(next), versionNumber(version) + 1, `${code}: the recolour is one version up`);
    const expected = next ?? version;
    // each later change the owner approved is one version above the one before it
    let last = expected;
    for (const [label, later] of [['the master crystal', GEM_MASTER_APPROVED], ['the brighter rest', BRIGHTER_REST_APPROVED], ['layout v3', LAYOUT_V3_APPROVED], ['layout v4', LAYOUT_V4_APPROVED]] as const) {
      const v = later[code];
      if (!v) continue;
      assert.equal(versionNumber(v), versionNumber(last) + 1, `${code}: ${label} is one version above ${last}`);
      last = v;
    }
    const review = IN_REVIEW[code];
    if (review) {
      assert.equal(versionNumber(review), versionNumber(last) + 1, `${code}: in review one version above ${last}`);
      assert.deepEqual([record.status, record.version, record.approvedVersion], ['in review', review, last], code);
      continue;
    }
    assert.deepEqual([record.status, record.version, record.approvedVersion], ['approved', last, last], code);
  }
  for (const code of Object.keys(GEM_MASTER_APPROVED)) assert.ok(code in RECOLOUR_APPROVED, code);
  for (const code of Object.keys(RECOLOUR_APPROVED)) assert.ok(code in APPROVED_2026_12_07, code);
});

/** v1 → 1. */
const versionNumber = (version: string | null | undefined) => Number(/^v(\d+)$/.exec(version ?? '')?.[1] ?? Number.NaN);

/**
 * The owner approved every entry (ticket 19). The redesign (ticket 21) restyles entries as a later
 * version, in review: the owner's approval stays where it was, at the earlier version, until the owner
 * approves the new one. Nothing else is allowed: no entry without an approval, none approved at a
 * version it is not at.
 */
/** New entries the owner asked for and approved at v1 with layout v3 (2026-12-07): L9.6 legend-float, L9.7 light-scene. */
const NEW_APPROVED = ['L9.6', 'L9.7'];

function approvedOrRestyled(record: (typeof REGISTRY)[number]) {
  assert.ok(record.status === 'approved' || record.status === 'in review', `${record.id}: ${record.status}`);
  if (NEW_APPROVED.includes(record.code)) {
    assert.deepEqual([record.status, record.version, record.approvedVersion], ['approved', 'v1', 'v1'], record.id);
    return;
  }
  assert.ok(versionNumber(record.approvedVersion) >= 1, `${record.id} has no approved version`);
  if (record.status === 'approved') assert.equal(record.approvedVersion, record.version, record.id);
  else assert.ok(versionNumber(record.version) > versionNumber(record.approvedVersion), `${record.id} is in review at ${record.version}, which is not later than the approved ${record.approvedVersion}`);
}

test('every 3D asset and every effect is approved at its version, or in review at a later one than the owner approved', () => {
  for (const record of REGISTRY.filter((r) => r.drawnBy !== 'dom')) approvedOrRestyled(record);
});

test('every DOM overlay has a record, approved by the owner, and draws through the DOM (no factory)', () => {
  const overlays = REGISTRY.filter((r) => r.drawnBy === 'dom');
  assert.deepEqual(overlays.map((r) => r.code), ['L2.4', 'L2.5', 'L8.3', 'L8.4', 'L8.5', 'L8.6', 'L8.7', 'L8.8']);
  for (const record of overlays) {
    approvedOrRestyled(record);
    assert.equal(record.factory, null, record.id);
  }
});

test('every record is consistent: a known status, a factory once built, an approved version only when approved', () => {
  for (const record of REGISTRY) {
    assert.ok(APPROVAL_STATUSES.includes(record.status), `${record.id}: ${record.status}`);
    if (record.status === 'not started') assert.equal(record.factory, null, `${record.id} has a factory but is not started`);
    else if (record.drawnBy === 'three') assert.equal(typeof record.factory, 'function', `${record.id} is ${record.status} but has no factory`);
    if (record.status === 'approved') assert.equal(record.approvedVersion, record.version, `${record.id} is approved at another version`);
    if (record.factory) assert.ok(record.states.length > 0, `${record.id} declares no preview state`);
  }
});
