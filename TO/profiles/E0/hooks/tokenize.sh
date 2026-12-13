#!/bin/sh
# M12: count the tokens of stdin with the model's own tokenizer (vocabulary only, on the CPU).
# Fails closed: a tokenizer error or empty output exits non-zero instead of reporting 0 tokens.
set -eu
out=$("$HOME/AI/runtimes/llama.cpp/b13070/llama-tokenize" -m "$HOME/AI/models/unsloth/Qwen3.8-27B-GGUF/Qwen3.8-27B-UD-Q4_K_M.gguf" --stdin --ids --log-disable 2>/dev/null) || { echo "tokenize: llama-tokenize failed" >&2; exit 1; }
printf '%s' "$out" | python3 -c 'import sys, ast; s = sys.stdin.read().strip(); sys.exit("tokenize: no token ids") if not s else print(len(ast.literal_eval(s)))'
