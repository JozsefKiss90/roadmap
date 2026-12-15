/**
 * The palette: the only place in the prototype where a colour is named. The direction pass
 * (ticket 03) set these values; the three registers of the spec's "Visual direction" each have
 * their own block:
 *
 *   - the galaxy atmosphere (L0, L1): deep indigo void, cool stars, magenta and teal haze, warm dust;
 *   - the antique structure (L2 to L4): obsidian glass, ivory and gold engraving, dark stone;
 *   - the synthwave-arcade network (L5 to L8): saturated neon, the brightest things in the panel.
 *
 * ADR 0005: node kinds (the `kind*` keys) never reuse the four decision-class colours (the
 * `class*` keys, recorded here as reference only, from DESIGN.md). A Node test holds every kind
 * colour at CIE76 ΔE 20 or more from each of them, and the five kind edges as far from each other.
 *
 * The light theme is the panel at dusk: the void lifts toward slate violet, engraving turns from
 * ivory to bronze so it holds on the paler glass, and the neon deepens a step so it still reads
 * as the brightest thing on a lighter page. Both themes name the same keys (a Node test holds them
 * to it). To add a colour, add one line under the asset's own heading in both themes; add, never
 * rename. Wave 3 asset tickets add their own headings at the end of each theme.
 *
 * The cyberspace redesign (spec D4) adds the last heading: the `cyber*` keys and the two true gem
 * edges. They hold the same value in both themes, because the 3D scene renders its dark values
 * whatever the page theme is (spec D11, levels.ts SCENE_THEME).
 *
 * Spec revision 3 (ticket 32) adds the very last heading: the direction frame's roles (D6), again
 * the same in both themes. DIRECTION_NAMES lists them and D6_ROLES maps the spec's dotted role
 * names to these camelCase keys.
 *
 * L9.7 light-scene (the owner's request of 2026-12-07) gives the light theme a scene of its own: the
 * light values of every D6 role, and of the four cyber keys the fog, veils and starfield read
 * (cyberVoidViolet, cyberWire, cyberViolet, cyberLavender), and of starWhite, ribbon, tierGoldEdge and
 * the papyrus HUD keys, are the light scene's. The void and the surfaces that sat next to it (darker
 * than OKLCH L 0.32) are mirrored to paper (L 0.75 or more; the crystal's body a violet tint); every lit
 * colour keeps its hue (within 15°), deeper, at L 0.55 or below (the owner's second pass, 2026-12-07: "deepen
 * the hues a little bit more and further increase the contrast"), so it stands off the paper more than it
 * stood off the void (direction.test.ts).
 * The scene reads them only once L9.7 is on and the page is light; otherwise it keeps the dark values.
 */
const dark = {
  // ── The asset prototype page and the direction sheet: stage and HUD ──
  stage: '#07060F',
  uiPanel: '#12101F',
  uiLine: '#2E2858',
  uiInk: '#ECE9F8',
  uiMuted: '#9C97B8',
  uiAccent: '#AB9EFF',
  uiApproved: '#7FE0B0',
  uiReview: '#F2C46B',
  uiChanges: '#FF8A7A',
  uiNotStarted: '#6F6A8C',

  // ── ADR 0005 decision classes: reference only, never for a node kind (DESIGN.md, Tertiary) ──
  classCommitted: '#00EE1B',
  classPlanned: '#33CAFF',
  classOptional: '#A49BC4',
  classGuarded: '#FF537C',

  // ── Galaxy atmosphere ──
  // L0.1 void-backdrop: near-black indigo to violet, faint vignette
  voidDeep: '#040309',
  voidHorizon: '#170F38',
  voidGlow: '#3B1F7A',
  voidVignette: '#010103',
  // L0.2 far-starfield: cool white, faint cyan and magenta tints
  starWhite: '#EAF0FF',
  starCyan: '#9FE8FF',
  starMagenta: '#F3A6FF',
  // L0.3 nebula-veils: magenta and teal haze
  nebulaMagenta: '#B0228F',
  nebulaTeal: '#127A86',
  // L0.4 shooting-star: cyan and white
  shootingStar: '#CFFBFF',
  // L1.1 disc-dust: warm violet and orange glow (the asset was removed by the owner, 2026-12-04; keys kept)
  dustViolet: '#7B4BE0',
  dustOrange: '#FF8A3D',
  // L1.2 galaxy-fog: violet haze
  fogViolet: '#4A2D9A',
  // L1.3 ambient-glow: hemisphere sky and ground, soft violet key, cool rim
  lightSky: '#B9B2E8',
  lightGround: '#0A0814',
  lightKey: '#C7B5FF',
  lightRim: '#8FD8FF',
  // L1.4 rim-glow: magenta to cyan band
  rimGlowMagenta: '#E0359E',
  rimGlowCyan: '#2FC8E0',

  // ── Antique structure ──
  // L2.1 tier-plate: obsidian glass, alternate wedges a shade apart; the notes wedge papyrus-tinted
  plateGlass: '#110E1F',
  plateGlassAlt: '#17132A',
  plateEdge: '#4A4472',
  plateGlow: '#2A1F5C',
  notesPlate: '#1B1220',
  // L2.2 meander-border: thin gold-ivory engraved line
  meanderGold: '#C9A961',
  // L2.3 sigil-ring: ivory and gold bezel; the glyph lights neon on hover or focus
  bezelIvory: '#E8DFC8',
  bezelGold: '#B8924A',
  sigilNeon: '#FFC23D',
  // L3.1 authority-rings, L3.2 orbit-halos, L3.3 centre-boundary
  ringIvory: '#D8CFB8',
  orbitHalo: '#9D8CFF',
  centreBoundary: '#CFC6AE',
  // L4.1 cluster-cartouche: dark stone, neon outline lit when any tool is implemented
  cartoucheStone: '#151221',
  cartoucheOutline: '#5C4F86',
  cartoucheLit: '#F06BE8',
  // L4.2 constellation-arc: very faint tint
  constellationTint: '#3A2C6E',

  // ── Network elements: kinds (L5). Never a decision-class colour (ADR 0005) ──
  // L5.1 tool-star: ivory-white core, violet neon edges
  kindToolCore: '#F6F2FF',
  kindToolEdge: '#8F5BFF',
  // L5.2 need-glyph: electric blue neon; the core fills when served
  kindNeedCore: '#C9D6FF',
  kindNeedEdge: '#1F8FFF',
  // L5.3 cluster-icon: as the cartouche, stone body and orchid neon
  kindClusterBody: '#1E1830',
  kindClusterEdge: '#F06BE8',
  // L5.4 tier-icon: obsidian wedge plate, amber-gold sigil neon
  kindTierBody: '#17132A',
  kindTierEdge: '#FFC23D',
  // L5.5 free-note: warm rose (the existing note colour), papyrus core
  kindNoteCore: '#F2E4CC',
  kindNoteEdge: '#F2B3C6',

  // ── Network elements: status overlays (L6) ──
  statusImplemented: '#FFF4FF',
  statusRaisedBeam: '#B9A4FF',
  statusCatalogued: '#5E5878',
  statusFaint: '#3E3A52',
  statusRetired: '#7D838F',
  statusRetiredStrike: '#B3303F',
  statusAttention: '#FF2E7E',
  statusActive: '#29F0FF',
  statusIdle: '#3FB8A4',

  // ── Cross-references (L7) ──
  serveArc: '#8F6BFF',
  beamOne: '#3CF4FF',
  beamNear: '#FF4FD8',
  ribbon: '#7A5CFF',

  // ── Interaction overlays (L8) ──
  reticle: '#E6FFFF',
  focusHalo: '#F1E9D2',
  focusHaloAccent: '#3CF4FF',

  // ── Effects (L9.2 scanline-grade) ──
  gradeVignette: '#020106',
  gradeFringeWarm: '#FF3D7F',
  gradeFringeCool: '#3DD6FF',

  // ── meta prototype (ticket 04) ──
  // meta prototype: the page around the panel, as the Jarvis prototype's night console (template.html)
  metaBg: '#08070E',
  metaPanel: '#0F0D1A',
  metaSunk: '#16132A',
  metaLine: '#2B2746',
  metaSoft: '#1D1A33',
  metaInk: '#ECE9F8',
  metaMute: '#8F8AAD',
  metaFaint: '#3B3659',
  metaMark: '#9D8CFF',
  metaMarkInk: '#0D0A1F',
  metaHi: '#AB9EFF',
  metaFlare: '#FF8A3D',
  metaKTool: '#F4F1FF',
  metaKNeed: '#6E8DFF',
  metaKCluster: '#D78AF5',
  metaKTier: '#9D8CFF',
  metaKNote: '#F2B3C6',
  metaShadow: '#080614',
  // meta prototype: grey stand-ins for assets not yet approved, and their tags
  metaStandIn: '#6E6E76',
  metaStandInLit: '#B4B4BC',
  metaStandInDim: '#46464D',
  metaStandInLine: '#8C8C94',
  metaStandInVoid: '#55555C',
  metaStandInTag: '#9A9AA2',
  metaStandInLight: '#FFFFFF',
  metaStandInGround: '#202024',
  // meta prototype: the SVG fallback radial, kept as is (the disc is dark in both themes)
  metaFallbackPlate: '#1A1730',
  metaFallbackPlateAlt: '#1E1A36',
  metaFallbackLine: '#2B2746',
  metaFallbackTool: '#F4F1FF',
  metaFallbackNeed: '#6E8DFF',

  // ── HUD (ticket 15): the DOM overlays over the scene, as neon-edged glass ──
  // tier and notes chips, hover card, controls and legend: dark glass, violet edge, cyan neon when hot
  hudGlass: '#0A0817',
  hudEdge: '#8C78FF',
  hudNeon: '#3CF4FF',
  // the tier chip's Roman numeral, gold as the sigil ring's engraving
  hudNumeral: '#E2BE6A',
  // the notes wedge chip: papyrus-tinted
  hudPapyrus: '#EADBB8',
  hudPapyrusGlass: '#1C1610',
  // the galaxy word's faint neon glow
  hudGlow: '#8F6BFF',

  // ── Composition pass (ticket 19) ──
  // L5.1 tool-star v2 (and the L6.1 to L6.4 looks its shader draws): lime-green neon, apart from the
  // violet scene, the teal idle halo, the cyan active ring and the electric-blue needs
  toolGreenCore: '#EAFFD9',
  toolGreenHot: '#D8FFB8',
  toolGreenEdge: '#A6FF4D',
  toolGreenCatalogued: '#4F6B45',
  toolGreenFaint: '#344530',
  toolGreenBeam: '#9DFF6E',
  // L2.1 tier-plate v2 (and L5.4 tier-icon): no surface, a gold outline; brighter gold on hover and
  // focus; papyrus-gold for the notes wedge
  tierGoldEdge: '#FFC94A',
  tierGoldHot: '#FFE08A',
  tierGoldNotes: '#F2DDA0',
  rezBipyramidAmber: '#C94A0C',
  rezBipyramidGold: '#FFAD18',
  rezBipyramidHot: '#FFE478',

  // ── Owner adjustments (ticket 19) ──
  // L4.1 cluster-cartouche v2 (and L5.3 cluster-icon): an opaque cut gem, rose to magenta, apart from
  // the lime-green stars and the gold tiers. Body and deep facet for a lit cluster (one implemented
  // tool), a duller garnet for an unlit one, the facet edge line, the hard specular glint and the
  // inner fire a lit gem gives off.
  gemRose: '#E62AA0',
  gemDeep: '#5A0640',
  gemGarnet: '#8A2468',
  gemGarnetDeep: '#2E0A22',
  gemEdge: '#FF9CD9',
  gemGlint: '#FFF3F8',
  gemFire: '#FF4FB8',
  // L1.4 rim v2: a carved obsidian arch, in the Obelisk tokens (DESIGN.md: stage, plate-top,
  // plate-side, rim, rim-lit): near-black body, lit top and side faces, a bevel rim, a cool polished
  // reflection, and one thin steel edge line that carries a tier hover's gold
  archBody: '#0B0B0C',
  archTop: '#1A1B20',
  archSide: '#101116',
  archRim: '#414550',
  archRimLit: '#777E8B',
  archSheen: '#C9D2E3',
  archEdgeLine: '#8E9BB5',

  // ── Retro-futuristic cyberspace redesign (spec D4) ──
  // The same value in both themes: the 3D scene renders its dark values whatever the page theme is
  // (D11, look.sceneTheme). Violet and lavender only: cyan, the attention magenta and the idle teal
  // stay reserved for their statuses (D3), and a Node test holds the distance.
  // M01 void: absolute void, and its deep violet toward the horizon
  cyberVoid: '#030307',
  cyberVoidViolet: '#0B0618',
  // M03 dark structural surface
  cyberSurface: '#141024',
  // M02 background wireframe, and the lift where two curves cross (at most 1.5 times cyberWire in
  // OKLab lightness, the lightness of the D12 luminance index)
  cyberWire: '#514080',
  cyberWireHot: '#7A63C2',
  // M03 and M06 electric violet contour; M03 structure core line (rings, bezel ticks)
  cyberViolet: '#905CFF',
  cyberLavender: '#C2A8FF',
  // M07 instrumentation: primary and secondary technical text, and the HUD glass
  cyberText: '#DCD7F4',
  cyberTextMute: '#8F88B3',
  cyberGlass: '#07050F',
  // M04 gem edges (D7): the gem's own hue, lighter, never white. Derived by oklab.ts lighterAtHue:
  // the OKLCH hue and chroma of gemRose, as light as sRGB holds at that chroma (CIE L* +7.96; the
  // +18 the spec names lies outside the gamut), and of gemGarnet at CIE L* +14.
  gemEdgeTrue: '#FF47B6',
  gemEdgeTrueUnlit: '#B24A8C',

  // ── Direction frame (spec revision 3, D6): the S0 frame's colours as roles ──
  // The same value in both themes: the scene is identical in both page themes. The spec writes the
  // roles dotted (space.void); the palette's keys are camelCase, so each role is its dotted name run
  // together (space.void → spaceVoid), except the HUD roles, whose camelCase names the ticket 15 HUD
  // keys already hold: hud.glass → hudIceGlass, hud.edge → hudIceEdge, hud.neon → hudIceNeon,
  // hud.text → hudIceText, hud.mute → hudIceMute. tier.amber is tierGoldEdge, which already exists.
  // D6_ROLES below maps every dotted role to its key. platform.face is drawn at alpha 0.74 and an
  // unlit crystal.tint at 0.55: those are look numbers, not colours.
  // L0.1: the void and the far ground grid
  spaceVoid: '#030307',
  spaceGridFar: '#1B2633',
  spaceGridNear: '#2C3B4B',
  // L1.3: the platform, and the faint structure (guide rings, the centre ring)
  platformFace: '#06090D',
  structureDim: '#55687A',
  // L2.2 spokes and L4.2 brackets: flat tiles, and their hot step
  tileBase: '#1A6F80',
  tileHot: '#3FE0F0',
  // L3.3: the pixel-stepped outline
  pixelLine: '#2FB8D0',
  // L3.1: the authority tile rows (middle row, edge rows)
  authorityCore: '#6E52D8',
  authorityEdge: '#3E2C8C',
  // L4.1 and L3.4: the holographic obsidian crystal
  crystalInterior: '#0E0820',
  crystalTint: '#3B2380',
  crystalEdge: '#C9B6FF',
  crystalEdgeUnlit: '#5E4E98',
  crystalNode: '#F0EAFF',
  crystalSpeck: '#9A84FF',
  // L3.2: the particle halo
  orbitSpeck: '#D8CCFF',
  // L5.1, L1.4, L2.3: voxels lit, their outline, catalogued
  voxelLit: '#A4FF3E',
  voxelEdge: '#7FF6FF',
  voxelCatalogued: '#2C7F66',
  // L2.3: the dial's unlit blocks
  barOff: '#16323A',
  // L5.2: the need wire
  needWire: '#5FA8FF',
  // L8.x: the HUD in the ice language
  hudIceGlass: '#04070B',
  hudIceEdge: '#A9BACB',
  hudIceNeon: '#DCE6EF',
  hudIceText: '#D6E0EA',
  hudIceMute: '#8494A4',
  // ── The owner's recolour (2026-12-07), D6 roles of the same heading, the same in both themes ──
  // L2.2 spokes: an indigo-violet variant of the authority rows, darker and bluer than authority.core,
  // and a periwinkle-violet hot step; apart from voxel.catalogued, under the bands.
  spokeBase: '#4636A8',
  spokeHot: '#9C86FF',
  // L2.3 dial (and L5.4's dial block): an electric ultraviolet-magenta lit block on the bloom layer, a
  // deep violet unlit block, a pale magenta outline on the last lit block, and the lift of a lit tier's unlit blocks.
  dialLit: '#C455FF',
  dialOff: '#251A5E',
  dialEdge: '#EBB8FF',
  dialLift: '#4A34B0',
  // L4.2 brackets (recolour 2): the lit dial's ultraviolet-magenta, the owner's #C455FF, as a role of its own
  // (bracket.amber #F2B544 until recolour 2, retired).
  bracketViolet: '#C455FF',
  // L5.2 needs: a more saturated electric blue than need.wire, on the bloom layer.
  needVivid: '#3DB4FF',
  // ── Recolour 2 (the owner's second request, 2026-12-07): the unlit crystal (L4.1, L5.3) ──
  // A deeper, more saturated violet edge; a darker, more tinted interior; a less washed-out glass tint.
  crystalEdgeUnlitVivid: '#6234E6',
  crystalInteriorUnlit: '#0A0318',
  crystalTintUnlit: '#3C14A8',
  // ── The centre sphere (L3.4 v3, the owner's request of 2026-12-07), D6 roles of the same heading ──
  // Cyan-teal and electric aqua particles that add up to white where they crowd (the rim).
  sphereTeal: '#1CE8B5',
  sphereAqua: '#00F0FF',
  sphereHot: '#FFFFFF',
} as const;

const light: Record<keyof typeof dark, string> = {
  stage: '#E9E6F4',
  uiPanel: '#F7F5FC',
  uiLine: '#CFC8EA',
  uiInk: '#1A1730',
  uiMuted: '#5C5778',
  uiAccent: '#4A2CF0',
  uiApproved: '#1E8A5A',
  uiReview: '#9A6A00',
  uiChanges: '#B3362A',
  uiNotStarted: '#8A86A0',

  classCommitted: '#00EE1B',
  classPlanned: '#33CAFF',
  classOptional: '#A49BC4',
  classGuarded: '#FF537C',

  voidDeep: '#100C26',
  voidHorizon: '#33276E',
  voidGlow: '#6A4FC8',
  voidVignette: '#07051A',
  starWhite: '#454E64',
  starCyan: '#B6EEFF',
  starMagenta: '#F7BDFF',
  nebulaMagenta: '#C43C9F',
  nebulaTeal: '#1E8E98',
  shootingStar: '#E2FCFF',
  dustViolet: '#8E63EA',
  dustOrange: '#FF9A55',
  fogViolet: '#6A50B8',
  lightSky: '#D6D0F4',
  lightGround: '#1A1530',
  lightKey: '#D9CCFF',
  lightRim: '#A6E0FF',
  rimGlowMagenta: '#D2368F',
  rimGlowCyan: '#25B4CC',

  plateGlass: '#221C3C',
  plateGlassAlt: '#2A2348',
  plateEdge: '#6F67A0',
  plateGlow: '#3E3080',
  notesPlate: '#2E2132',
  meanderGold: '#B08A3E',
  bezelIvory: '#EADFC2',
  bezelGold: '#A27A32',
  sigilNeon: '#FFB21A',
  ringIvory: '#CDBF9C',
  orbitHalo: '#4A2CF0',
  centreBoundary: '#C2B48E',
  cartoucheStone: '#241D3A',
  cartoucheOutline: '#7A6BAA',
  cartoucheLit: '#E04FD8',
  constellationTint: '#4C3C8C',

  kindToolCore: '#FBF8FF',
  kindToolEdge: '#7E44F5',
  kindNeedCore: '#D3DDFF',
  kindNeedEdge: '#1477F0',
  kindClusterBody: '#2C2444',
  kindClusterEdge: '#E04FD8',
  kindTierBody: '#2A2348',
  kindTierEdge: '#FFB21A',
  kindNoteCore: '#F5E9D4',
  kindNoteEdge: '#EE9FB7',

  statusImplemented: '#FFF7FF',
  statusRaisedBeam: '#A88FFF',
  statusCatalogued: '#77708F',
  statusFaint: '#555068',
  statusRetired: '#8D929C',
  statusRetiredStrike: '#A82838',
  statusAttention: '#F5156C',
  statusActive: '#14DDF0',
  statusIdle: '#2FA592',

  serveArc: '#7B55F5',
  beamOne: '#22E4F2',
  beamNear: '#F23BC8',
  ribbon: '#3C019E',

  reticle: '#F0FFFF',
  focusHalo: '#F4EDD8',
  focusHaloAccent: '#22E4F2',

  gradeVignette: '#0A0818',
  gradeFringeWarm: '#F5306F',
  gradeFringeCool: '#30C6F0',

  // ── meta prototype (ticket 04) ──
  // meta prototype: the page, as the Jarvis prototype's lavender sheet
  metaBg: '#ECEBF3',
  metaPanel: '#F9F8FD',
  metaSunk: '#F1EFF8',
  metaLine: '#CFCADF',
  metaSoft: '#E4E1EE',
  metaInk: '#17142A',
  metaMute: '#625E7A',
  metaFaint: '#C9C4DB',
  metaMark: '#4A2CF0',
  metaMarkInk: '#FFFFFF',
  metaHi: '#4A2CF0',
  metaFlare: '#C94A06',
  metaKTool: '#17142A',
  metaKNeed: '#3B5BDB',
  metaKCluster: '#9C44C9',
  metaKTier: '#4A2CF0',
  metaKNote: '#B84D72',
  metaShadow: '#080614',
  // meta prototype: grey stand-ins
  metaStandIn: '#6E6E76',
  metaStandInLit: '#3A3A42',
  metaStandInDim: '#A6A6AE',
  metaStandInLine: '#7A7A82',
  metaStandInVoid: '#B0B0B8',
  metaStandInTag: '#5E5E66',
  metaStandInLight: '#FFFFFF',
  metaStandInGround: '#606066',
  // meta prototype: the SVG fallback radial, kept as is
  metaFallbackPlate: '#1A1730',
  metaFallbackPlateAlt: '#1E1A36',
  metaFallbackLine: '#2B2746',
  metaFallbackTool: '#F4F1FF',
  metaFallbackNeed: '#6E8DFF',

  // ── HUD (ticket 15) ──
  hudGlass: '#0A0817',
  hudEdge: '#7A62F5',
  hudNeon: '#22E4F2',
  hudNumeral: '#D8AE50',
  hudPapyrus: '#5A4520',
  hudPapyrusGlass: '#F5F0E6',
  hudGlow: '#6A4FF5',

  // ── Composition pass (ticket 19) ──
  toolGreenCore: '#F0FFE4',
  toolGreenHot: '#E0FFC6',
  toolGreenEdge: '#7EE83A',
  toolGreenCatalogued: '#6B8462',
  toolGreenFaint: '#55664F',
  toolGreenBeam: '#8BEB5C',
  tierGoldEdge: '#5E4401',
  tierGoldHot: '#FFD56B',
  tierGoldNotes: '#E6CC86',
  rezBipyramidAmber: '#993915',
  rezBipyramidGold: '#B85D00',
  rezBipyramidHot: '#8A4B04',

  // ── Owner adjustments (ticket 19) ──
  gemRose: '#D61F94',
  gemDeep: '#50053A',
  gemGarnet: '#832062',
  gemGarnetDeep: '#2A0920',
  gemEdge: '#FF8CD0',
  gemGlint: '#FFF0F6',
  gemFire: '#F545AE',
  archBody: '#0D0D0F',
  archTop: '#1D1E24',
  archSide: '#121319',
  archRim: '#484C58',
  archRimLit: '#848B98',
  archSheen: '#D3DBEA',
  archEdgeLine: '#9AA6BF',

  // ── Retro-futuristic cyberspace redesign (spec D4): the dark theme's values (D11), but the four the light scene paints (L9.7) ──
  cyberVoid: '#030307',
  cyberVoidViolet: '#E8E4F8',
  cyberSurface: '#141024',
  cyberWire: '#7865B6',
  cyberWireHot: '#7A63C2',
  cyberViolet: '#49029A',
  cyberLavender: '#5E369D',
  cyberText: '#DCD7F4',
  cyberTextMute: '#8F88B3',
  cyberGlass: '#07050F',
  gemEdgeTrue: '#FF47B6',
  gemEdgeTrueUnlit: '#B24A8C',

  // ── Direction frame (spec revision 3, D6): the light scene's values (L9.7): surfaces mirrored to paper, lit roles deeper ──
  spaceVoid: '#F5F5FC',
  spaceGridFar: '#CCD3DF',
  spaceGridNear: '#AEB9C8',
  platformFace: '#E6EAF1',
  structureDim: '#1D3348',
  tileBase: '#03424E',
  tileHot: '#076E79',
  pixelLine: '#055A69',
  authorityCore: '#39018D',
  authorityEdge: '#240068',
  crystalInterior: '#B9A8EC',
  crystalTint: '#4302AE',
  crystalEdge: '#4800BF',
  crystalEdgeUnlit: '#644DA7',
  crystalNode: '#2C007A',
  crystalSpeck: '#4D01B2',
  orbitSpeck: '#4A2C99',
  voxelLit: '#3E7002',
  voxelEdge: '#016F76',
  voxelCatalogued: '#04634F',
  barOff: '#A8C2CB',
  needWire: '#00498E',
  hudIceGlass: '#F4F6F9',
  hudIceEdge: '#56687A',
  hudIceNeon: '#0E1824',
  hudIceText: '#18222D',
  hudIceMute: '#4B5967',
  // ── The owner's recolour (2026-12-07), D6 roles of the same heading, the same in both themes ──
  // L2.2 spokes: an indigo-violet variant of the authority rows, darker and bluer than authority.core,
  // and a periwinkle-violet hot step; apart from voxel.catalogued, under the bands.
  spokeBase: '#250074',
  spokeHot: '#4E03B3',
  // L2.3 dial (and L5.4's dial block): an electric ultraviolet-magenta lit block on the bloom layer, a
  // deep violet unlit block, a pale magenta outline on the last lit block, and the lift of a lit tier's unlit blocks.
  dialLit: '#6C0198',
  dialOff: '#BFBBEE',
  dialEdge: '#8100AD',
  dialLift: '#7463C8',
  // L4.2 brackets (recolour 2): the lit dial's ultraviolet-magenta, the owner's #C455FF, as a role of its own
  // (bracket.amber #F2B544 until recolour 2, retired).
  bracketViolet: '#6C0198',
  // L5.2 needs: a more saturated electric blue than need.wire, on the bloom layer.
  needVivid: '#005184',
  // ── Recolour 2 (the owner's second request, 2026-12-07): the unlit crystal (L4.1, L5.3) ──
  // A deeper, more saturated violet edge; a darker, more tinted interior; a less washed-out glass tint.
  crystalEdgeUnlitVivid: '#5917D5',
  crystalInteriorUnlit: '#C7BAF0',
  crystalTintUnlit: '#5302C4',
  // ── The centre sphere (L3.4 v3, the owner's request of 2026-12-07), D6 roles of the same heading ──
  // Cyan-teal and electric aqua particles that add up to white where they crowd (the rim).
  sphereTeal: '#046F55',
  sphereAqua: '#016770',
  sphereHot: '#023940',
};

export type PaletteName = keyof typeof dark;
export const PALETTE: Readonly<Record<'light' | 'dark', Readonly<Record<PaletteName, string>>>> = { dark, light };

/**
 * The cyberspace redesign's keys (spec D4), in the spec's order: the one palette group whose values
 * are the same in both themes.
 */
export const CYBER_NAMES = ['cyberVoid', 'cyberVoidViolet', 'cyberSurface', 'cyberWire', 'cyberWireHot', 'cyberViolet', 'cyberLavender', 'cyberText', 'cyberTextMute', 'cyberGlass', 'gemEdgeTrue', 'gemEdgeTrueUnlit'] as const satisfies readonly PaletteName[];

/**
 * The direction frame's roles (spec revision 3, D6), in the spec's order: the one palette group added
 * by S1 (ticket 32), the same in both themes. Factories read these and never the old registers'
 * structure keys (meanderGold, bezelIvory, bezelGold, ringIvory, archEdgeLine, cyber*).
 */
export const DIRECTION_NAMES = [
  'spaceVoid', 'spaceGridFar', 'spaceGridNear', 'platformFace', 'structureDim', 'tileBase', 'tileHot', 'pixelLine', 'authorityCore', 'authorityEdge',
  'crystalInterior', 'crystalTint', 'crystalEdge', 'crystalEdgeUnlit', 'crystalNode', 'crystalSpeck', 'orbitSpeck', 'voxelLit', 'voxelEdge', 'voxelCatalogued',
  'barOff', 'needWire', 'hudIceGlass', 'hudIceEdge', 'hudIceNeon', 'hudIceText', 'hudIceMute',
  'spokeBase', 'spokeHot', 'dialLit', 'dialOff', 'dialEdge', 'dialLift', 'bracketViolet', 'needVivid',
  'crystalEdgeUnlitVivid', 'crystalInteriorUnlit', 'crystalTintUnlit',
  'sphereTeal', 'sphereAqua', 'sphereHot',
] as const satisfies readonly PaletteName[];

/** Every D6 role by its dotted name, and the palette key that holds it. */
export const D6_ROLES: Readonly<Record<string, PaletteName>> = Object.freeze({
  'space.void': 'spaceVoid', 'space.gridFar': 'spaceGridFar', 'space.gridNear': 'spaceGridNear',
  'platform.face': 'platformFace', 'structure.dim': 'structureDim',
  'tile.base': 'tileBase', 'tile.hot': 'tileHot', 'pixel.line': 'pixelLine',
  'authority.core': 'authorityCore', 'authority.edge': 'authorityEdge',
  'crystal.interior': 'crystalInterior', 'crystal.tint': 'crystalTint', 'crystal.edge': 'crystalEdge', 'crystal.edgeUnlit': 'crystalEdgeUnlit',
  'crystal.node': 'crystalNode', 'crystal.speck': 'crystalSpeck', 'orbit.speck': 'orbitSpeck',
  'voxel.lit': 'voxelLit', 'voxel.edge': 'voxelEdge', 'voxel.catalogued': 'voxelCatalogued', 'bar.off': 'barOff', 'need.wire': 'needWire',
  'hud.glass': 'hudIceGlass', 'hud.edge': 'hudIceEdge', 'hud.neon': 'hudIceNeon', 'hud.text': 'hudIceText', 'hud.mute': 'hudIceMute',
  'spoke.base': 'spokeBase', 'spoke.hot': 'spokeHot', 'dial.lit': 'dialLit', 'dial.off': 'dialOff', 'dial.edge': 'dialEdge', 'dial.lift': 'dialLift',
  'bracket.violet': 'bracketViolet', 'need.vivid': 'needVivid',
  'crystal.edgeUnlitVivid': 'crystalEdgeUnlitVivid', 'crystal.interiorUnlit': 'crystalInteriorUnlit', 'crystal.tintUnlit': 'crystalTintUnlit',
  'sphere.teal': 'sphereTeal', 'sphere.aqua': 'sphereAqua', 'sphere.hot': 'sphereHot',
  'tier.amber': 'tierGoldEdge',
});

/** The structure keys of the old registers (D6): kept in the palette, read by no factory (check-21/00-coherence). */
export const RETIRED_STRUCTURE_KEYS = ['meanderGold', 'bezelIvory', 'bezelGold', 'ringIvory', 'archEdgeLine', ...CYBER_NAMES.filter((name) => name.startsWith('cyber'))] as const;

/** The palette's own grouping, for the direction sheet and anyone listing the look by register. */
export const PALETTE_GROUPS: ReadonlyArray<{ title: string; names: readonly PaletteName[] }> = [
  { title: 'Network kinds', names: ['kindToolCore', 'kindToolEdge', 'kindNeedCore', 'kindNeedEdge', 'kindClusterBody', 'kindClusterEdge', 'kindTierBody', 'kindTierEdge', 'kindNoteCore', 'kindNoteEdge'] },
  { title: 'Statuses', names: ['statusImplemented', 'statusRaisedBeam', 'statusCatalogued', 'statusFaint', 'statusRetired', 'statusRetiredStrike', 'statusAttention', 'statusActive', 'statusIdle'] },
  { title: 'Cross-references and overlays', names: ['serveArc', 'beamOne', 'beamNear', 'ribbon', 'reticle', 'focusHalo', 'focusHaloAccent'] },
  { title: 'Antique structure', names: ['plateGlass', 'plateGlassAlt', 'plateEdge', 'plateGlow', 'notesPlate', 'meanderGold', 'bezelIvory', 'bezelGold', 'sigilNeon', 'ringIvory', 'orbitHalo', 'centreBoundary', 'cartoucheStone', 'cartoucheOutline', 'cartoucheLit', 'constellationTint'] },
  { title: 'Galaxy atmosphere', names: ['voidDeep', 'voidHorizon', 'voidGlow', 'voidVignette', 'starWhite', 'starCyan', 'starMagenta', 'nebulaMagenta', 'nebulaTeal', 'shootingStar', 'dustViolet', 'dustOrange', 'fogViolet', 'lightSky', 'lightGround', 'lightKey', 'lightRim', 'rimGlowMagenta', 'rimGlowCyan'] },
  { title: 'Grade', names: ['gradeVignette', 'gradeFringeWarm', 'gradeFringeCool'] },
  { title: 'Decision classes, reference only', names: ['classCommitted', 'classPlanned', 'classOptional', 'classGuarded'] },
  { title: 'Page and HUD', names: ['stage', 'uiPanel', 'uiLine', 'uiInk', 'uiMuted', 'uiAccent', 'uiApproved', 'uiReview', 'uiChanges', 'uiNotStarted'] },
  { title: 'Meta prototype: page, stand-ins and fallback', names: ['metaBg', 'metaPanel', 'metaSunk', 'metaLine', 'metaSoft', 'metaInk', 'metaMute', 'metaFaint', 'metaMark', 'metaMarkInk', 'metaHi', 'metaFlare', 'metaKTool', 'metaKNeed', 'metaKCluster', 'metaKTier', 'metaKNote', 'metaShadow', 'metaStandIn', 'metaStandInLit', 'metaStandInDim', 'metaStandInLine', 'metaStandInVoid', 'metaStandInTag', 'metaStandInLight', 'metaStandInGround', 'metaFallbackPlate', 'metaFallbackPlateAlt', 'metaFallbackLine', 'metaFallbackTool', 'metaFallbackNeed'] },
  { title: 'HUD (ticket 15)', names: ['hudGlass', 'hudEdge', 'hudNeon', 'hudNumeral', 'hudPapyrus', 'hudPapyrusGlass', 'hudGlow'] },
  { title: 'Composition pass (ticket 19)', names: ['toolGreenCore', 'toolGreenHot', 'toolGreenEdge', 'toolGreenCatalogued', 'toolGreenFaint', 'toolGreenBeam', 'tierGoldEdge', 'tierGoldHot', 'tierGoldNotes'] },
  { title: 'Owner adjustments (ticket 19)', names: ['gemRose', 'gemDeep', 'gemGarnet', 'gemGarnetDeep', 'gemEdge', 'gemGlint', 'gemFire', 'archBody', 'archTop', 'archSide', 'archRim', 'archRimLit', 'archSheen', 'archEdgeLine'] },
  { title: 'REZ luminous bipyramid', names: ['rezBipyramidAmber', 'rezBipyramidGold', 'rezBipyramidHot'] },
  { title: 'Cyberspace redesign (spec D4)', names: CYBER_NAMES },
  { title: 'Direction frame (spec revision 3, D6)', names: DIRECTION_NAMES },
];
