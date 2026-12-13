#!/bin/sh
exec "$(dirname "$0")/probes.sh" parallel-short "$@"
