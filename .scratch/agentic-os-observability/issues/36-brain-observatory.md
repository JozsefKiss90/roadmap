# 36: The brain observatory

**What to build:** The brain observatory in the lower row shows the radial of the markdown store it is pointed at, so the agents' memory is visible beside the tools. Which store is a setting with no default; until one is set, the panel says it is not configured. See the [Jarvis spec](../spec-jarvis.md), the brain rows under "What is copied from FounderOS" and "Read-only routes", and Further Notes, stories 58 and 59.

**Blocked by:** 24

**Status:** ready-for-agent

- [ ] The radial, the brain graph and the markdown reader from the gbrain connector are copied with the MIT notice. The `/brain` page and the dock are left behind, and the two demo-mode helpers are replaced.
- [ ] A read-only GET route returns the radial of one markdown store whose path is a setting with an environment-variable override and no default.
- [ ] With no path set the panel says the store is not configured. With a path that does not exist it says so.
- [ ] Route tests with a fixture store, with a missing one and with none configured. A test compares the fixture store before and after.
- [ ] Playwright: the panel with the fixture store and unconfigured. Alfa passes.
