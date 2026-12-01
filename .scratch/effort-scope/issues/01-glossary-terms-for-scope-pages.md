# 01: Glossary terms for scope pages

**What to build:** The three terms the [scope pages spec](../spec.md) introduces are defined in the project glossary, so that every later ticket, the skill text and the helper's output use the same words. Use the domain-modeling skill. The spec's opening section gives a working definition of each; sharpen them and check that none collides with an existing term (the map already has a role lens, which is why "lens" was avoided).

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [x] The glossary defines effort, scope packet and scope page, in a section of their own
- [x] Each definition says what the term is not, where it could be confused with an existing term (an effort is not a ticket or a map; a scope page is not the map or Jarvis)
- [x] The tracker conventions' existing use of "effort" for wayfinder agrees with the glossary definition, or the difference is resolved
- [x] The spec's working definitions match the glossary, or the spec is updated to point at it

## Comments

**Done.** `GLOSSARY.md` has a "Scope pages" section defining effort, scope packet and scope page. The status stays `ready-for-agent`, as on the finished framework-map tickets: the five labels have no value for "done".

- **A fourth term was added: wayfinding map.** The glossary's "map" is the 3D presentation of the framework, and the tracker also calls an effort's `map.md` "the map". The effort definition could not say what an effort is not without naming that file, so it has its own entry. Later tickets and the skill text should say "wayfinding map" where a reader could take "map" for the framework map.
- **"Effort" in the tracker conventions.** The conventions used `<feature-slug>` for the directory in general and `<effort>` under wayfinding, for the same thing. One line now says so. An effort does not need a wayfinding map.
- **"Lens" and "view" are on the scope page's avoid list**, since both name things on the map.
- **Not resolved here, for later tickets to watch.** The glossary's "status" is how far a tool has come, and a ticket's status is a different thing. The glossary's "finding" is a lint grade, and the spec says the helper's `check` prints findings. Neither is one of this ticket's three terms.
- **The spec** now points at the glossary for the three terms and keeps a one-line gloss of each.
