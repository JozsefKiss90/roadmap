#!/bin/sh
exec "$(dirname "$0")/probes.sh" tail-too-long "$@"
