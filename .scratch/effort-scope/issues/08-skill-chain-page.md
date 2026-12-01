# 08: Skill chain page

**What to build:** A partner asks for the skill chain and gets one Archify workflow diagram of the project's skills: which hand work to which, and which tracker files each reads and writes. See "Skill chain" in the [scope pages spec](../spec.md).

The helper's `read` gains a second input kind, a skills folder, and prints each skill's name and description, the other skills it names and the tracker paths it mentions. That is the grounded core of the diagram. A separate graph over the skills supplies further relations, under the same grounding rules as every other page.

The spec marks this page as one of the two least certain. If the plain read already gives a useful diagram, deliver that and note in a comment whether the graph added anything.

**Blocked by:** 04, 05

**Status:** ready-for-agent

- [ ] `read` takes a skills folder and prints each skill's name, description, the skills it names and the tracker paths it mentions
- [ ] A skill that names a skill which is not installed is reported as a fault
- [ ] Tests run `read` on a small sample skills folder, including one broken reference
- [ ] The diagram shows hand-offs between skills, each citing the line in the skill that names the other
- [ ] Each skill is shown with the tracker files it reads and writes
- [ ] Relations taken from the graph follow the inferred and ambiguous rules
- [ ] The skill chain page for this project's skills passes `check` and `finalize`, and reads correctly against the skill files
- [ ] A comment on this ticket records whether the graph added anything beyond the plain read
