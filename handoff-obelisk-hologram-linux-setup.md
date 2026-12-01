# Handoff: Obelisk hologram page, and setting up a Linux machine for it

Written 2026-12-01 on the Windows machine. The next session runs on Linux, with none of the Claude Code tools, skills, plug-ins or MCP servers configured, and with no access to the Windows sessions.

## 1. Where the work stands

- Repository: `https://github.com/JozsefKiss90/roadmap.git`. The page was published from `683ae71`. Work goes on in the branch `trader_role`, which has moved on since; `git log` has the rest.
- The page is live at `https://jozsefkiss90.github.io/roadmap/obelisk-hologram.html` (add `#stack=on` to open on the stack).
- Sources: `framework-map/prototypes/obelisk-r3f/`. The published file is a copy of `dist/obelisk-hologram.html` at the repository root.
- History of the rounds is in the commits on `trader_role` (`99c9bb6` to `683ae71`). Do not re-derive it from here.
- Marcellus, the face of the Roman tier numerals, is declared in `DESIGN.md` (decided by the user on 2026-12-01).
- Nothing is in progress. The last request (merge and publish) is done.

Documents to read first, all in the repository:

| What | Path |
|---|---|
| Project rules for agents | `CLAUDE.md` |
| Design loop, and which tool owns each stage | `docs/agents/design-loop.md` |
| Figma rules | `docs/agents/figma-blueprint.md` |
| Product and design tokens | `PRODUCT.md`, `DESIGN.md` |
| Prototype brief | `obsidian-obelisk-prototype-blueprint.md`, `handoff-obsidian-obelisk-design-loop.md` |
| Production map notes | `framework-map/README.md` |

## 2. What was actually used to build the page

This is what the sessions I can see relied on (rounds 7 to 9, plus the summary of rounds 1 to 6). I cannot certify every skill the earlier rounds invoked.

**Did the work**
- Claude Code's built-in file and shell tools (read, write, edit, search, shell).
- Node 22.14.0 and npm 10.9.2.
- Vite with `vite-plugin-singlefile`, TypeScript, React 19, React Three Fiber 9, three.js 0.187, `lucide`, `minisearch`, Fontsource fonts (Geist, Geist Mono, Instrument Serif, Marcellus). All are npm dependencies in `framework-map/package.json` and `framework-map/prototypes/obelisk-r3f/package.json`.
- Playwright as an npm library (`playwright` ^1.65.1 in `framework-map/package.json`), driven by the prototype's own scripts. This, not the Playwright MCP, took every capture and ran every check.
- Python 3.11, only for throwaway edit scripts because of a Windows shell quoting limit. Not needed on Linux.
- claude-mem's `work_state_write` and `work_state_read`, as the to-do list.
- The impeccable design hook, which scanned each new source file after it was written.

**Configured and named by the design loop, but not called in the rounds I can see**
- Playwright MCP, Framelink Figma MCP, official Figma MCP, Impeccable skill, Hallmark skill, UI UX Pro Max skill, the three.js skills, context7, serena, better-icons.

## 3. Setting up Linux

### 3.1 Base tools

1. Install git, Node 22 (22.14.0 was used) and npm 10.
2. Install Claude Code and sign in.
3. Clone the repository and check out `trader_role`.
4. Install dependencies in three places: the repository root, `framework-map/`, and `framework-map/prototypes/obelisk-r3f/`.
5. Install a browser for Playwright, from `framework-map/`: `npx playwright install --with-deps chromium`. The scripts try Chrome, then Edge, then Playwright's Chromium, so the bundled Chromium is enough.

Headless WebGL on Linux may render through software. Captures can differ in pixels from the Windows ones; `docs/agents/design-loop.md` already says pixel differences are not evidence.

### 3.2 What travels with the repository (no setup, just pull)

- `.claude/skills/`: 53 project skills, locked in `skills-lock.json`. Sources:
  - `mattpocock/skills` at commit `5863806` (38 skills, among them `handoff`, `prototype`, `tdd`, `code-review`, `research`, `domain-modeling`, `diagnosing-bugs`).
  - `pbakaus/impeccable` (`impeccable`).
  - `CloudAI-X/threejs-skills` (13 `threejs-*` skills, among them `threejs-react-three-fiber`).
  - `nextlevelbuilder/ui-ux-pro-max-skill` (`ui-ux-pro-max`).
- `.claude/settings.json`: enables the plug-in `frontend-design@anthropic-plugin-directory`.
- `.mcp.json`: the Playwright MCP, `@playwright/mcp@0.0.85`, headless, with `--allow-unrestricted-file-access --output-dir .playwright-mcp`. **It starts through `cmd /c`, which is Windows only.** On Linux change `"command": "cmd"` and the `"/c"` argument so the command is `npx` with the remaining arguments. Confirm the file is tracked (`git ls-files .mcp.json`); if not, create it.

### 3.3 What lives in the Windows user profile and must be set up again

User-level MCP servers (from `~/.claude.json`):

| Name | How it was configured |
|---|---|
| `context7` | HTTP server at `https://mcp.context7.com/mcp` |
| `serena` | `serena start-mcp-server --context=claude-code --project-from-cwd` (needs serena installed) |
| `better-icons` | `npx -y better-icons` |
| `framelink-figma` | `npx -y figma-developer-mcp --stdio` (on Windows through `cmd /c`; needs your own Figma API key, which is not recorded here) |

Plug-ins enabled at user level, with their marketplaces:

| Plug-in | Marketplace source |
|---|---|
| `claude-mem@thedotmack` | GitHub `thedotmack/claude-mem` |
| `design@knowledge-work-plugins` | GitHub `anthropics/knowledge-work-plugins` (brings the official Figma MCP and the design skills) |
| `diagram-design@diagram-design` | GitHub `cathrynlavery/diagram-design` |
| `understand-anything@understand-anything` | `https://github.com/Egonex-AI/Understand-Anything.git` |
| `prose-discipline@prose-discipline` | A local folder on Windows, `C:\Code\prose-discipline`. It has no remote recorded; copy the folder or its repository across. |
| impeccable marketplace | `https://github.com/pbakaus/impeccable.git` (source of the design hook) |

User-level skills in `~/.claude/skills/`: `academic-humanizer`, `archify`, `better-icons`, `context7-mcp`, `hallmark`, `unity-mcp-skill`. Of these the design loop names only `hallmark`.

User-level rule file `~/.claude/rules/context7.md`: use Context7 for library documentation before answering from memory.

Connectors attached through the claude.ai account (Google Drive, Claude Docs, Gmail, Calendar, Canva, Chrome extension) follow the account, not the machine. None was used for this page.

For this page the minimum is: section 3.1, the repository's own skills, and claude-mem if the work-state list is wanted. Figma tools matter only when the design loop's Figma stages are run.

### 3.4 State that does not travel

**Agent memory** (two notes kept on Windows; recreate or just follow them):
- The map's title is "Agentic OS tool framework". Edit sources, never the built `framework-map.html` at the repository root.
- Agentic OS designs must not depend on a person typing markdown.

**claude-mem work state**: the list `obelisk-r3f-prototype` holds one item per round, all "built, awaiting the user's review". Its content is covered by the commits. The other open lists (`ticket-22`, `ticket-16`, `ticket-15b`) point at files under `.scratch/framework-map/issues/`.

## 4. Methods

Run from `framework-map/prototypes/obelisk-r3f/`.

| Step | Command |
|---|---|
| Type-check | `npx tsc --noEmit -p .` |
| Build one page | `ENTRY=obelisk-hologram.html RAYON_NUM_THREADS=1 npx vite build` |
| Other pages | Same with `obelisk-r3f.html`, `obelisk-asset.html`, `obsidian-asset.html` |
| Check the stack page against the production positions | `node scripts/verify.mjs` (prints `verified`) |
| Check the turned phone page | `node scripts/turned-check.mjs` |
| Capture all states of the hologram page | `node scripts/holo-capture.mjs` (40 shots into `captures/`, fails on a console error) |
| Capture some states | `node scripts/holo-capture.mjs <part of a name> ...` |

- Pages are built one at a time into `dist/`, which git ignores. Open the files in `dist/`, not the entry files beside `package.json`.
- A view is set through the URL fragment: `stack=on`, `tier=T3`, `cluster=3D`, `select=<tool, cluster or need id>`, `holo=search|lens|filters|outline`, `lens=role:A`, `theme=light`, one key per filter.
- The page's data is computed at build time in `vite.config.ts` from `tool-discovery/tool-framework.graph.json` through the production map's own layout code in `framework-map/src/`.
- After each change: type-check, build, run the two checks, take the captures, then look at the affected captures.

**Publishing.** GitHub Pages serves the root of `main`. To publish: build at the commit to be published, copy `dist/obelisk-hologram.html` to `obelisk-hologram.html` at the repository root, commit, push, and fast-forward `main`. There is no script for this copy; the production map has one (`framework-map/scripts/publish.mjs`). The user was offered a script and has not answered.

The GitHub CLI (`gh`) was not installed on Windows; plain git was used.

## 5. Open points for the user

- Round 9 (cluster names, tool list, detail holograms, panel gaps) awaits review.
- At cluster distance the longer holograms lie over the cubes and are harder to read. Left alone because no style change was asked for.
- Not imported from the production map: the keys dialog and single-key shortcuts, arrow keys in the outline tree, the tool matrix link, the screen-reader announcer, and names over a tier or cell on phone layouts.
- Light mode exists only on the hologram page.

## 6. Suggested skills

- `threejs-react-three-fiber`, and `threejs-textures` or `threejs-materials` as the change needs: before touching the scene.
- `impeccable`: for any change to the look of the existing page (the design loop's owner for existing designs).
- `prototype`: the page is a prototype under that skill's terms.
- `run`: to launch and look at the built page.
- `handoff`: to write the next handoff.
