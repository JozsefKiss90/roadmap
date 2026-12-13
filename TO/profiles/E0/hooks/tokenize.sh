#!/bin/sh
# M12: count the tokens of stdin with the model's own tokenizer (vocabulary only, on the CPU).
set -eu
"$HOME/AI/runtimes/llama.cpp/b13070/llama-tokenize" -m "$HOME/AI/models/unsloth/Qwen3.8-27B-GGUF/Qwen3.8-27B-UD-Q4_K_M.gguf" --stdin --ids --log-disable 2>/dev/null | python3 -c 'import sys, ast; print(len(ast.literal_eval(sys.stdin.read().strip() or "[]")))'
