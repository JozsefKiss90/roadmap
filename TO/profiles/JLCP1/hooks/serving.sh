#!/bin/sh
# Serving pins for the llama-qwen38 service, from its AI profile (the launcher verifies the model hash at start).
# Fails closed: a missing profile or an empty pin exits non-zero.
set -eu
profile="$HOME/AI/profiles/local-qwen38.env"
[ -r "$profile" ] || { echo "serving: $profile is missing" >&2; exit 1; }
get() { v=$(sed -n "s/^$1=//p" "$profile" | head -1); [ -n "$v" ] || { echo "serving: $1 is not set in $profile" >&2; exit 1; }; printf '%s' "$v"; }
model=$(get MODEL_SHA256); build=$(get RUNTIME_BUILD); hash=$(sha256sum "$profile" | cut -d' ' -f1)
printf '{"model_sha256":"%s","runtime_build":"%s","serving_profile_hash":"%s"}\n' "$model" "$build" "$hash"
