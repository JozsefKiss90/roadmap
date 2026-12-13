#!/bin/sh
# Static evidence: print the compaction-related source fragments embedded in the OpenCode binary (minified JS).
# Usage: run-binary-facts.sh > binary-facts.txt      (reads the binary only; nothing is executed)
cd "$(dirname "$0")"
python3 - <<'PY'
import mmap, os, re
B = os.environ.get("OPENCODE_BIN", os.path.expanduser("~/.opencode/bin/opencode"))
facts = [
 ("config schema: Config.Compaction", rb'class \w+ extends \w+\("Config\.Compaction\.Keep"\).{0,900}?\{\}class \w+ extends \w+\("Config\.Command"\)'),
 ("config schema: Config.Agent", rb'class \w+ extends \w+\("Config\.Agent"\)\(\{.{0,300}?\}\)\{\}'),
 ("config: how the compaction block is applied", rb'id:"opencode\.config\.compaction".{0,520}'),
 ("config: legacy compaction keys (tail_turns and prune dropped; preserve_recent_tokens -> keep.tokens; reserved -> buffer)", rb'function \w+\(H,n,l\)\{if\(!Ye\(H,"compaction"\)\)return;.{0,1500}?n\.compaction=f\}'),
 ("provider settings: timeouts, native compaction, cache", rb'\w+=\w+\(\w+\(\{timeout:\w+,headerTimeout:\w+,chunkTimeout:\w+,compaction:.{0,160}'),
 ("provider compaction type", rb'\w+=\w+\(\[\w+\(\{type:\w+\("summary"\)\}\),\w+\(\{type:\w+\("native"\)\}\)\]\)'),
 ("compaction constants", rb'\$4=\[0\.85,0\.7,0\.5,0\.35\].{0,200}?bj=2'),
 ("defaults", rb'name:"session-compaction",initial:\(\)=>\(\{[^}]*\}\)'),
 ("compact(): threshold check, use of the background result", rb'\w=\w\("SessionCompaction\.compact"\)\(function\*.{0,1200}?(?=,\w=\w\("SessionCompaction\.precompute")'),
 ("precompute(): when a background summary is started / replaced", rb'\w=\w\("SessionCompaction\.precompute"\)\(function\*.{0,1700}?fiber:\w+\$\}\)\}\)'),
 ("applying a background result: discard rules, wait", rb'"background compaction discarded".{0,700}'),
 ("threshold arithmetic (Za, Kj, i4)", rb'Za=\(H,A\)=>\{.{0,420}?i4=\(H\)=>[^,]+,'),
 ("usage estimate used by the trigger (uD)", rb'var uD=\(H\)=>\{.{0,640}?\}\},'),
 ("tail limit, cache ttl default", rb'L4=\(H\)=>Math\.floor\(H\*Tj\).{0,260}?:vj\}'),
 ("recent-context truncation", rb'var HL=1250,HHH=.{0,120}'),
 ("checkpoint message layout", rb'"<conversation-checkpoint>",`The following is a summary.{0,330}'),
 ("summary output failure modes", rb'case"length":return \w+\$?\(\{type:"compaction\.failed",message:"Compaction summary reached the output token limit"\}\)'),
 ("request max output tokens (DZ)", rb'DZ=\(H,A,I=0\)=>\{.{0,240}?\},'),
 ("HTTP timeout defaults", rb'bgH=300000,ygH=900000'),
 ("timeout error", rb'"Timed out waiting for response headers"'),
 ("retry policy", rb'bw=\w+\(1\),R6=30000.{0,640}?retry:y\.retry&&p<=Sw\}\}\)\}\)'),
 ("where compaction is called in the step loop", rb'=u\("SessionRunner\.runStep"\)\(function\*.{0,520}?yield\*C\.precompute\(s\(n\$\),zH\)'),
 ("precompute at the end of a turn", rb'Completed:i\(function\*\(h\$\)\{if\(!h\$\.needsContinuation\)yield\*C\.precompute.{0,120}'),
 ("overflow recovery", rb'recoverOverflow:N\(\(\)=>qH\?C\.compact\(\{reason:"overflow".{0,120}'),
 ("built-in compaction agent", rb'A\.update\(JI\.make\("compaction"\),\(I\)=>\{[^}]*\}\)'),
 ("compaction model resolution", rb'G=i\(function\*\(kH,\$\$,i\$\)\{let UH=i\$\?void 0:yield\*H\.get\(JI\.make\("compaction"\)\).{0,330}'),
]
names = set()
with open(B, "rb") as f:
    m = mmap.mmap(f.fileno(), 0, access=mmap.ACCESS_READ)
    for title, pat in facts:
        mo = re.search(pat, m, re.S)
        print(f"## {title}\n{mo.group(0).decode('utf-8', 'replace') if mo else '(pattern not found)'}\n")
    for mo in re.finditer(rb'trigger\("([a-z]+)","([A-Za-z._]+)"', m):
        names.add(mo.group(1).decode() + "/" + mo.group(2).decode())
    print("## plugin trigger points (domain/name)\n" + ", ".join(sorted(names)) + "\n")
    for s in (b"experimental.session.compacting", b"session.compacting", b"session.compaction.started", b"session.compaction.ended", b"session.compaction.failed", b'"prune"'):
        print(f"count of {s.decode()!r}: {len(re.findall(re.escape(s), m))}")
PY
