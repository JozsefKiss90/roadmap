#!/bin/sh
exec "$(dirname "$0")/probes.sh" cache-ttl-control "$@"
