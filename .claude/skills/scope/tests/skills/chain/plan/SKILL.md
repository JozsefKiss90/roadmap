---
name: plan
description: Turn a conversation into a spec and tickets.
---

# Plan

Write the spec to `.scratch/<feature>/spec.md` and one ticket per file under `.scratch/<feature>/issues/`.

Use the vocabulary in `GLOSSARY.md`. Then tell the user to run `/build` on each ticket.

Do not write a handoff document, and keep notes out of `~/.claude/skills/review/notes.md`.

```bash
/review --example
```

When the plan is done, `/build` again for the next ticket.
