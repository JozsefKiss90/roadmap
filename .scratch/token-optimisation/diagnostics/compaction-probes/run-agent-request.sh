#!/bin/sh
exec "$(dirname "$0")/probes.sh" agent-request "$@"
