# 36: The brain observatory

**What to build:** The brain observatory in the lower row shows the radial of the markdown store it is pointed at, so the agents' memory is visible beside the tools. Which store is a setting with no default; until one is set, the panel says it is not configured. See the [Jarvis spec](../spec-jarvis.md), the brain rows under "What is copied from FounderOS" and "Read-only routes", and Further Notes, stories 58 and 59.

**Blocked by:** 24

**Status:** done

- [x] The radial, the brain graph and the markdown reader from the gbrain connector are copied with the MIT notice. The `/brain` page and the dock are left behind, and the two demo-mode helpers are replaced.
- [x] A read-only GET route returns the radial of one markdown store whose path is a setting with an environment-variable override and no default.
- [x] With no path set the panel says the store is not configured. With a path that does not exist it says so.
- [x] Route tests with a fixture store, with a missing one and with none configured. A test compares the fixture store before and after.
- [x] Playwright: the panel with the fixture store and unconfigured. Alfa passes.

**Build notes:** Built on branch `ticket-36` (`62df7ba`), merged into `jarvis-34-38`, review fixes in `6ef02ea`. `GET /api/brain` reads `AGENTIC_OS_BRAIN_STORE` (no default) and answers `not-configured`, `missing`, `empty` or `read`. The reader follows no symbolic link inside the store. `isFilming` and `demoContextHealth` are replaced by the honest states; the `/brain` page, the dock and the gbrain CLI provider stay behind. Only `chunkText` and `parseNote` of `brain-graph.ts` were copied (`buildBrainGraph` and its embedding stay behind). The ring wears six Jarvis-only colours clear of the decision-class colours. Owner-confirm: the `empty` state; the route is not cached and walks the store on each poll; the pearls' hit area is about 8 px, under WCAG 2.5.8's 24 px.
