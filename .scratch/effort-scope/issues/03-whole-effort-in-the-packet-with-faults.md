# 03: Whole effort in the packet, with faults

**What to build:** The scope packet covers the whole effort, not only its tickets, and reports what is wrong with it. After this ticket a partner sees an effort's faults on the frontier map itself, and the map is still drawn when the effort is broken. See "Reading an effort" and "Faults in an effort" in the [scope pages spec](../spec.md).

`read` adds the map (its sections and each "decisions so far" line with the ticket it links to), every spec file (status, headings, outgoing links), each ticket's outgoing links, and the other files in the effort listed by path and kind. It reports five fault kinds: a blocker that names a missing ticket, a blocking cycle, a duplicate ticket number, a missing or unknown status, and a dead link.

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] An effort with several spec files is read as having several specs
- [ ] An effort without a map is read without a fault
- [ ] Each "decisions so far" line of a map is tied to the ticket it links to
- [ ] Links are read from standard markdown links; a relative link resolves against its own file and a fragment is matched against the target's headings
- [ ] PDFs, images and other non-markdown files are listed by path and kind and never parsed
- [ ] Each of the five fault kinds is reported, naming the tickets or links involved
- [ ] An unknown status is kept verbatim in the packet as well as reported
- [ ] Tests cover an effort with two specs, an effort containing a PDF, and one sample effort per fault kind
- [ ] The frontier map shows the effort's faults on the page
- [ ] A frontier map is still delivered for an effort with faults
