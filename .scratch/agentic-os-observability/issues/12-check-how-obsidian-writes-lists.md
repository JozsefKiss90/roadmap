# 12: Check how Obsidian's Properties editor writes lists

**What to build:** The [Markdown Engine spec](../spec-markdown-engine.md) sets the normal form for frontmatter lists to block style, on the untested belief that Obsidian's Properties editor writes lists that way. A person opens a note in Obsidian, edits a list property and records what the file holds afterwards. If the belief is wrong, the normal form for lists changes and nothing else does.

**Blocked by:** None (can start immediately)

**Status:** ready-for-human

- [x] A note with a list property in block style and one in flow style was edited through the Properties editor, in a vault with no community plugin.
- [x] The style Obsidian wrote for each is recorded here under a `## Comments` heading, with the Obsidian version.
- [x] If Obsidian does not write block style, the spec's normal form for lists is corrected before ticket 15 starts.

## Comments

**2026-12-02, check done by the owner.** Obsidian 1.15.1 on Linux, a new vault with no community plugin (no `community-plugins.json`, no `plugins` folder).

The note held one list in block style and one in flow style:

```yaml
block_list:
  - alpha
  - beta
flow_list: [alpha, beta]
```

After one item was added to each through the Properties editor, the file held:

```yaml
block_list:
  - alpha
  - beta
  - gamma
flow_list:
  - alpha
  - beta
  - gamma
```

- **Block-style list:** kept in block style, items indented two spaces.
- **Flow-style list:** rewritten to block style, same indent.
- Key order, the `---` fences and the body were unchanged. No quoting was added.

The spec's belief holds, so its normal form for lists stays block style and the spec is not changed.

One side finding: each added item was written as `-`, a space, a non-breaking space (U+00A0), then `gamma`. The value therefore starts with a non-breaking space. It is not known whether Obsidian or the keyboard put it there. It does not touch list style, but lint or `normalise` in the later tickets may want to catch a leading U+00A0 in a list item.
