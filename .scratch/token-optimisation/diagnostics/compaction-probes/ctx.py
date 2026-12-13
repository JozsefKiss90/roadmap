#!/usr/bin/env python3
"""Print context windows around a byte pattern in the opencode binary. Usage: ctx.py <regex> [before] [after] [max]"""
import re, sys, mmap
import os
B = os.environ.get("OPENCODE_BIN", os.path.expanduser("~/.opencode/bin/opencode"))
pat = re.compile(sys.argv[1].encode())
before = int(sys.argv[2]) if len(sys.argv) > 2 else 300
after = int(sys.argv[3]) if len(sys.argv) > 3 else 600
mx = int(sys.argv[4]) if len(sys.argv) > 4 else 10
with open(B, "rb") as f:
    m = mmap.mmap(f.fileno(), 0, access=mmap.ACCESS_READ)
    n = 0; last = -10**9
    for mo in pat.finditer(m):
        if mo.start() - last < after: continue
        last = mo.start()
        s = m[max(0, mo.start() - before): mo.end() + after]
        print(f"=== @{mo.start()} ===")
        print(s.decode("utf-8", "replace"))
        n += 1
        if n >= mx: break
