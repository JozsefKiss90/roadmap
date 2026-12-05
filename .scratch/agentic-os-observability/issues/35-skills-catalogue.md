# 35: The skills catalogue

**What to build:** The skills catalogue in the lower row lists the skills installed on this machine, grouped, with each one's description, and opens a skill's full text read-only. See the [Jarvis spec](../spec-jarvis.md), the skills rows under "What is copied from FounderOS" and "Read-only routes", stories 56, 57 and 59.

**Blocked by:** 24

**Status:** done

- [x] The read half of FounderOS's catalogue is copied with the MIT notice. The create and propose routes, the form and the seeded fallback are left behind.
- [x] A read-only GET route lists the installed skills with group and description, from the local skills folder, whose path is a setting with an environment-variable override.
- [x] The route returns a skill's full text only by a name it has listed, so it cannot read an arbitrary path.
- [x] A missing folder gives an answer that says so, and the panel says so.
- [x] Route tests with a fixture skills folder, including a name it did not list and a missing folder. A test compares the folder before and after.
- [x] Playwright: the panel lists the fixture skills and opens one from the keyboard. Alfa passes.

**Build notes:** Built on branch `ticket-35` (`ce29656`), merged into `jarvis-34-38`, review fixes in `6ef02ea`. `GET /api/skills` and `GET /api/skills/<id>` read `AGENTIC_OS_SKILLS_DIR` (default `~/.claude/skills`); the text route reads only a `SKILL.md` the listing found, and traversal, absolute and unlisted ids answer 404. Reader in `engine/read/skills-folder.ts`, answers in `engine/routes/skills.ts`. Owner-confirm: grouping (a `GROUP` file wins, else a shared first word of the folder name, else Ungrouped); an opened skill is local state, not in the address; the text is shown as plain text, not rendered markdown; one folder level is read.
