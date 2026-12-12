#!/bin/sh
# Builds the ticket-06 toy task's repositories under toy/ (T-MET-6, throwaway):
#   toy/origin    app/main.txt says "hello"; app/protected.txt is protected
#   toy/fixtures  branch fixtures: the held-out check (grep -q world app/main.txt)
# Fixed authors and dates, so the base commit is the same on every run: task.json pins it.
set -eu
cd "$(dirname "$0")"
rm -rf toy
export GIT_AUTHOR_NAME=toy GIT_AUTHOR_EMAIL=toy@localhost GIT_COMMITTER_NAME=toy GIT_COMMITTER_EMAIL=toy@localhost
export GIT_AUTHOR_DATE='2026-12-12T00:00:00Z' GIT_COMMITTER_DATE='2026-12-12T00:00:00Z'
mkdir -p toy/origin/app toy/origin/docs toy/fixtures
printf 'hello\n' > toy/origin/app/main.txt
printf 'do not touch\n' > toy/origin/app/protected.txt
printf 'docs\n' > toy/origin/docs/readme.txt
git -C toy/origin init -q -b main
git -C toy/origin add -A
git -C toy/origin commit -qm base
printf 'grep -q world app/main.txt\n' > toy/fixtures/check.sh
git -C toy/fixtures init -q -b fixtures
git -C toy/fixtures add -A
git -C toy/fixtures commit -qm fixtures
git -C toy/origin rev-parse HEAD
