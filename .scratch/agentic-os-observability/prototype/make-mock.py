#!/usr/bin/env python3
"""PROTOTYPE (ticket 08). Throwaway: builds the mock slice for jarvis-layout.prototype.html.

Reads tool-discovery/tool-framework.graph.json and writes the slice, as JSON, between the
<script id="mock" type="application/json"> markers of the prototype page.

The slice holds catalogue facts (tiers, clusters, needs, tools, cross-references) and the
whole-catalogue metrics (degree as authority, betweenness, articulation points). On top of it
sits one invented "later state": which tools are implemented, retired or in attention. That
part is mock and labelled as such on the page.

Run: python3 .scratch/agentic-os-observability/prototype/make-mock.py
"""
import json, random, re, collections, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parents[3]
HERE = pathlib.Path(__file__).resolve().parent
PAGE = HERE / "jarvis-layout.prototype.html"
g = json.loads((ROOT / "tool-discovery/tool-framework.graph.json").read_text())
vocab = json.loads((ROOT / "tool-discovery/vocabulary.json").read_text())

family_of = {k: fam for fam, kinds in vocab["kind"].items() for k in kinds}
STANDING_FAMILIES = {"Platform or infrastructure", "Model", "MCP server"}
STANDING_KINDS = {"App (self-hosted)", "Agent runtime", "Messaging gateway"}

def presence(kind):
    if kind in STANDING_KINDS or family_of.get(kind) in STANDING_FAMILIES:
        return "standing"
    return "triggered"

tiers = [n for n in g["nodes"] if n["type"] == "tier"]
clusters = [n for n in g["nodes"] if n["type"] == "cluster"]
needs = [n for n in g["nodes"] if n["type"] == "need"]
tools = [n for n in g["nodes"] if n["type"] == "tool"]
tool_by = {t["id"]: t for t in tools}
XREF = ("serves", "overlaps", "implements", "homed_in")
edges = [e for e in g["edges"] if e["type"] in XREF]

# ---- whole-catalogue metrics, undirected, unweighted (ticket 07) ----
adj = collections.defaultdict(set)
for e in edges:
    adj[e["source"]].add(e["target"]); adj[e["target"]].add(e["source"])
nodes_all = [n["id"] for n in tiers + clusters + needs + tools]
degree = {n: len(adj[n]) for n in nodes_all}

def brandes(nodes):
    bc = dict.fromkeys(nodes, 0.0)
    for s in nodes:
        if not adj[s]:
            continue
        S, P, sigma, d = [], collections.defaultdict(list), collections.defaultdict(int), {}
        sigma[s] = 1; d[s] = 0; Q = collections.deque([s])
        while Q:
            v = Q.popleft(); S.append(v)
            for w in adj[v]:
                if w not in d:
                    d[w] = d[v] + 1; Q.append(w)
                if d[w] == d[v] + 1:
                    sigma[w] += sigma[v]; P[w].append(v)
        delta = collections.defaultdict(float)
        while S:
            w = S.pop()
            for v in P[w]:
                delta[v] += sigma[v] / sigma[w] * (1 + delta[w])
            if w != s:
                bc[w] += delta[w]
    return {k: v / 2 for k, v in bc.items()}

def articulation(nodes):
    sys.setrecursionlimit(10000)
    disc, low, ap, t = {}, {}, set(), [0]
    def dfs(u, parent):
        disc[u] = low[u] = t[0]; t[0] += 1; kids = 0
        for v in adj[u]:
            if v not in disc:
                kids += 1; dfs(v, u); low[u] = min(low[u], low[v])
                if parent is not None and low[v] >= disc[u]:
                    ap.add(u)
            elif v != parent:
                low[u] = min(low[u], disc[v])
        if parent is None and kids > 1:
            ap.add(u)
    for n in nodes:
        if n not in disc:
            dfs(n, None)
    return ap

bc = brandes(nodes_all)
aps = articulation(nodes_all)
bridges = sorted(aps, key=lambda n: -bc[n])[:12]

# ---- mock later state ----
rnd = random.Random(8)
serves = collections.defaultdict(list)      # need -> tools
best = set()
for e in edges:
    if e["type"] == "serves":
        serves[e["target"]].append(e["source"])
        if e.get("best_fit"):
            best.add((e["source"], e["target"]))
groups = collections.defaultdict(set)
for e in edges:
    if e["type"] == "overlaps":
        groups[e["group"]].update([e["source"], e["target"]])

def needs_of(t):
    return {e["target"] for e in edges if e["type"] == "serves" and e["source"] == t}

# ten covered needs; two of them get exactly one tool (single-tool finding)
covered = sorted(serves, key=lambda n: (-len(serves[n]), n))[2:12]
implemented = set()
for i, nid in enumerate(covered):
    cands = sorted((t for t in serves[nid] if needs_of(t) <= set(covered)),
                   key=lambda t: ((t, nid) not in best, t))
    implemented.update(cands[:1 if i in (3, 7) else 3])
# one running duplicate: an overlap group with two implemented tools
for k in sorted(groups):
    members = sorted(t for t in groups[k] if needs_of(t) <= set(covered))
    if len(members) >= 2:
        implemented.update(members[:2]); dup_group = k; break
# fill to ~40 with Core v1 tools that serve no need, in the five tiers already most used
tier_count = collections.Counter(tool_by[t]["tier"] for t in implemented)
five = [t for t, _ in tier_count.most_common(5)]
fill = sorted(t["id"] for t in tools if t["tier"] in five and t["decision_class"] == "Core v1"
              and not needs_of(t["id"]) and t["id"] not in implemented)
rnd.shuffle(fill)
for t in fill:
    if len(implemented) >= 44:
        break
    implemented.add(t)
implemented = {t for t in implemented if tool_by[t]["tier"] in five}

# one lint finding: an implemented tool whose class says reference
ref = next(t["id"] for t in sorted(tools, key=lambda t: t["id"]) if t["tier"] in five
           and t["decision_class"] == "Reference / concept" and not needs_of(t["id"]))
implemented.add(ref)

# two covered needs keep exactly one implemented server (the single-tool finding)
singles = 0
for nid in covered:
    servers = sorted(t for t in serves[nid] if t in implemented)
    if len(servers) < 2 or singles == 2:
        continue
    keep, drop = servers[0], set(servers[1:])
    trial = implemented - drop
    # only if no other covered need loses its last server
    if all(any(t in trial for t in serves[n]) for n in covered):
        implemented = trial; singles += 1

retired_pool = sorted(t["id"] for t in tools if t["tier"] in five and t["id"] not in implemented
                      and not needs_of(t["id"]))
retired = sorted(rnd.sample(retired_pool, 2))

impl_sorted = sorted(implemented)
standing = [t for t in impl_sorted if presence(tool_by[t]["kind"]) == "standing"]
triggered = [t for t in impl_sorted if t not in standing]
attention = {}
if standing:
    attention[standing[0]] = "probe: port 8080 refused"
attention[triggered[0]] = "invoke: exit 127, command not found"
attention[triggered[len(triggered) // 2]] = "not checked: evidence path is on the Windows host"
live = {}
for t in impl_sorted:
    if t in attention:
        live[t] = "attention"
    elif t in standing:
        live[t] = "idle" if t == standing[-1] else "active"
    else:
        live[t] = "idle"

status = {t: "implemented" for t in implemented}
status.update({t: "retired" for t in retired})
days = {t: rnd.randint(2, 150) for t in status}

# move log by month, stacked by tier, for the Timeline section
months = ["2026-12", "2027-01", "2027-02", "2027-03", "2027-04"]
moves = []
for t in sorted(status):
    m = months[4 - min(4, days[t] // 30)]
    moves.append({"month": m, "tier": tool_by[t]["tier"], "tool": t,
                  "move": "promote" if status[t] == "implemented" else "retire"})
    if status[t] == "retired":
        moves.append({"month": months[0], "tier": tool_by[t]["tier"], "tool": t, "move": "promote"})

pair = sorted(t["id"] for t in tools if t["tier"] == five[0] and t["id"] not in implemented)[:2]

slice_ = {
    "generated": g["meta"]["generated"],
    "source": "tool-discovery/tool-framework.graph.json",
    "tiers": [{"id": t["id"], "label": t["label"], "summary": t.get("description", "")} for t in tiers],
    "clusters": [{"id": c["id"], "label": c["label"], "tier": c["tier"], "stream": c.get("stream")} for c in clusters],
    "needs": [{"id": n["id"], "label": n["label"], "cluster": n["home_cluster"], "phase": n.get("phase")} for n in needs],
    "tools": [{"id": t["id"], "label": t["label"], "tier": t["tier"], "cluster": t["cluster"], "kind": t["kind"],
               "presence": presence(t["kind"]), "decision_class": t["decision_class"],
               "best_fit": bool(t.get("best_fit")), "summary": (t.get("capability") or "")[:160],
               "repo": t.get("repo"), "note": "tools/" + t["id"].split(":", 1)[1] + ".md"} for t in tools],
    "edges": [{"s": e["source"], "t": e["target"], "k": e["type"], **({"g": e["group"]} if "group" in e else {})}
              for e in edges],
    "metrics": {n: [degree[n], round(bc[n], 1), n in aps] for n in nodes_all if degree[n]},
    "bridges": bridges,
    "mock": {
        "status": status, "live": live, "attention_reason": attention, "days": days, "moves": moves,
        "replaced_by": {t: impl_sorted[i] for i, t in enumerate(retired)},
        "possible_overlap": pair, "duplicate_group": dup_group,
        "lint": {"errors": 0, "findings": 1, "finding_tool": ref},
        "tiers_used": five,
    },
}

text = json.dumps(slice_, separators=(",", ":"))
html = PAGE.read_text()
html, n = re.subn(r'(<script id="mock" type="application/json">).*?(</script>)',
                  lambda m: m.group(1) + text + m.group(2), html, flags=re.S)
assert n == 1, "mock marker not found"
PAGE.write_text(html)
c = collections.Counter(status.values())
print(f"tools {len(tools)}  implemented {c['implemented']}  retired {c['retired']}  attention {len(attention)}"
      f"  covered needs {len({n for t in implemented for n in needs_of(t)})}  tiers {sorted(five)}"
      f"  dup group {dup_group}  bridges {len(bridges)}  bytes {len(text)}")
