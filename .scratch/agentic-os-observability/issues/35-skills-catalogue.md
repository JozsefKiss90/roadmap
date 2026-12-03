# 35: The skills catalogue

**What to build:** The skills catalogue in the lower row lists the skills installed on this machine, grouped, with each one's description, and opens a skill's full text read-only. See the [Jarvis spec](../spec-jarvis.md), the skills rows under "What is copied from FounderOS" and "Read-only routes", stories 56, 57 and 59.

**Blocked by:** 24

**Status:** ready-for-agent

- [ ] The read half of FounderOS's catalogue is copied with the MIT notice. The create and propose routes, the form and the seeded fallback are left behind.
- [ ] A read-only GET route lists the installed skills with group and description, from the local skills folder, whose path is a setting with an environment-variable override.
- [ ] The route returns a skill's full text only by a name it has listed, so it cannot read an arbitrary path.
- [ ] A missing folder gives an answer that says so, and the panel says so.
- [ ] Route tests with a fixture skills folder, including a name it did not list and a missing folder. A test compares the folder before and after.
- [ ] Playwright: the panel lists the fixture skills and opens one from the keyboard. Alfa passes.
