#!/bin/sh
exec "$(dirname "$0")/probes.sh" cancel-on-exit "$@"
