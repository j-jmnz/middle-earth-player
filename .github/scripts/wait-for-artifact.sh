#!/usr/bin/env bash
# Holds a release job until this run's job $2 has uploaded the artifact $1 (docs/releasing.md, Jobs): the native builds wait
# for `assets` and the desktop legs for `web-dist`. They start beside that job, so everything before the step that needs the
# artifact runs while it is built. Fails at once when the job ends without uploading it, and after $3 seconds (default an
# hour), that job's own timeout. GitHub lists an artifact a moment before it can be downloaded (a download 0.4 s after the listing
# failed with "Artifact not found"), so the script waits SETTLE seconds after it first sees the artifact. An API call that fails or
# answers something other than the expected value (an empty or cut body, text that is no conclusion) counts as not known yet and
# the loop goes on; MAX_BAD answers in a row end it with an error. Needs GH_TOKEN with actions: read.
# WAIT_POLL and WAIT_SETTLE (seconds) override the pause between polls and the settle, for the script's test.
# Usage: wait-for-artifact.sh <artifact> <job> [seconds]
set -euo pipefail

artifact=$1
job=$2
limit=${3:-3600}
SETTLE=${WAIT_SETTLE:-15}
POLL=${WAIT_POLL:-10}
MAX_BAD=10
runs="repos/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID"
started=$SECONDS
bad=0

# ask <what> <expect: count|text> <gh api arguments>: sets $answer; returns 1 (and counts a bad answer) when the call failed or
# the answer is not a whole number (count) or neither empty (the job has not ended) nor one of GitHub's conclusions (text).
answer=
ask() {
  what=$1
  kind=$2
  ok=
  shift 2
  if answer=$(gh api "$@" 2>/dev/null); then
    case $kind in
      count) case $answer in '' | *[!0-9]*) ;; *) ok=1 ;; esac ;;
      text) case $answer in '' | success | failure | cancelled | skipped | timed_out | action_required | neutral | stale) ok=1 ;; *) ;; esac ;;
    esac
    if [ "$ok" = 1 ]; then
      bad=0
      return 0
    fi
  fi
  answer=
  bad=$((bad + 1))
  echo "GitHub's answer for $what was empty or not usable ($bad in a row), asking again."
  if [ "$bad" -ge "$MAX_BAD" ]; then
    echo "::error::GitHub's API gave $MAX_BAD bad answers in a row for $what."
    exit 1
  fi
  return 1
}

while :; do
  if ask "the $artifact artifact" count "$runs/artifacts?name=$artifact" --jq '.total_count'; then
    if [ "$answer" -gt 0 ]; then
      sleep "$SETTLE"
      echo "$artifact ready after $((SECONDS - started)) s"
      exit 0
    fi
    if ask "the $job job" text "$runs/attempts/$GITHUB_RUN_ATTEMPT/jobs?per_page=100" --jq "[.jobs[] | select(.name == \"$job\")][0].conclusion // \"\""; then
      if [ -n "$answer" ] && [ "$answer" != success ]; then
        echo "::error::The $job job ended with $answer, so there is no $artifact artifact to build from."
        exit 1
      fi
    fi
  fi
  if [ $((SECONDS - started)) -ge "$limit" ]; then
    echo "::error::No $artifact artifact after $((limit / 60)) minutes."
    exit 1
  fi
  sleep "$POLL"
done
