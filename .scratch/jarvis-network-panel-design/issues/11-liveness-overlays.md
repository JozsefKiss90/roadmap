# 11: Liveness overlays: in attention, active, idle (L6.6 to L6.8)

**What to build:** The three liveness overlays, composed onto the tool star:

- **in attention (L6.6):** four magenta-red corner brackets pulsing with a 1.2-second period.
- **active (L6.7):** a tilted cyan laser ring orbiting with a 2-second period.
- **idle (L6.8):** a dim teal halo breathing with a 6-second period.

Per the glossary, they appear only on implemented standing tools, from the mock liveness data.

**Blocked by:** 10

**Status:** ready-for-agent

- [ ] L6.6, L6.7 and L6.8 each have an instanced asset, an asset prototype, captures and passing contract checks
- [ ] No liveness overlay is ever drawn on a catalogued, retired or triggered tool, checked through the test hook across the mock data
- [ ] Each overlay reads distinctly from the other two by form, not only by colour
- [ ] Reduced motion: steady brackets, a static ring, a steady halo
- [ ] Each draws in one instanced call; all are "in review" in the registry
