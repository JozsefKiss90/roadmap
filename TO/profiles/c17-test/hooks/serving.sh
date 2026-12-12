#!/bin/sh
# Serving pins for the llama-qwen38 service, from its AI profile (the launcher verifies the model hash at start).
set -eu
profile="$HOME/AI/profiles/local-qwen38.env"
get() { sed -n "s/^$1=//p" "$profile" | head -1; }
printf '{"model_sha256":"%s","runtime_build":"%s","serving_profile_hash":"%s"}\n' "$(get MODEL_SHA256)" "$(get RUNTIME_BUILD)" "$(sha256sum "$profile" | cut -d' ' -f1)"
