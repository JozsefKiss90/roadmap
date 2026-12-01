# 09: Glossary drift list

**What to build:** A partner asks for glossary drift on an effort and gets two lists in the terminal: terms the effort's tickets and specs use that the glossary does not define, each with where it appears, and glossary terms the effort never uses. No page is drawn. See "Glossary drift" in the [scope pages spec](../spec.md).

The glossary's defined terms come from a plain read of the glossary. Candidate terms in the effort come from the per-effort graph, which a model built, so the result is a prompt for the domain-modeling skill and not a verdict. The output says so.

The spec marks this as one of the two least certain pages. If the graph's concept nodes turn out too noisy to list usefully, record what was tried in a comment and move the ticket to `needs-info` instead of shipping a list nobody trusts.

**Blocked by:** 01, 03, 05

**Status:** ready-for-agent

- [ ] The glossary's defined terms are read by the helper, not by a model
- [ ] Terms used in the effort and missing from the glossary are listed, each with the files and headings where it appears
- [ ] Glossary terms the effort never uses are listed separately
- [ ] A term that differs from a glossary term only by case or plural is not reported as missing
- [ ] The output states that it is advisory and names the domain-modeling skill as the next step
- [ ] Nothing is written to the glossary or to any tracker file
- [ ] The list for the observability effort is read against the glossary and judged useful, or the ticket is moved to `needs-info` with the reason
