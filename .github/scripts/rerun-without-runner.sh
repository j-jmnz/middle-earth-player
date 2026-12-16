#!/usr/bin/env bash
# Re-runs a workflow run's jobs that GitHub cancelled because no hosted runner took them (docs/releasing.md, Waiting for a
# runner): macOS runners are the scarcest, and GitHub cancels a job that no runner acquires after about 15 minutes, with the
# annotation "The job was not acquired by Runner of type hosted even after multiple attempts". A job with no runner is
# cancelled with no steps and no runner name; the annotation tells it from a job a person cancelled. The script waits for the
# run to end, re-runs its failed jobs (which brings back their skipped dependents, `publish` among them) and waits again, for
# as long as each new attempt has such a job. It re-runs nothing while any other job failed, timed out or was cancelled, so a
# real failure stays red for a person to read. After RETRY_LIMIT seconds it starts runner-retry.yml again for the same run and
# ends, so the wait outlives the job's own time limit. A failed or unusable API answer counts as not known yet; MAX_BAD in a
# row end it with an error. Needs GH_TOKEN with actions: write and checks: read.
# RETRY_POLL and RETRY_LIMIT (seconds) override the pause between polls and the hand-over time, for the script's test.
# Usage: rerun-without-runner.sh <run id>
set -euo pipefail

run=$1
POLL=${RETRY_POLL:-60}
LIMIT=${RETRY_LIMIT:-18000}
MAX_BAD=10
repo="repos/$GITHUB_REPOSITORY"
started=$SECONDS
bad=0
reruns=0

# fail <what>: counts a bad answer; MAX_BAD in a row end the script.
fail() {
  bad=$((bad + 1))
  echo "GitHub's answer for $1 was empty or not usable ($bad in a row), asking again."
  if [ "$bad" -ge "$MAX_BAD" ]; then
    echo "::error::GitHub's API gave $MAX_BAD bad answers in a row for $1."
    exit 1
  fi
}

# classify <attempt>: prints "<no runner> <other>", the counts of the attempt's jobs that ended without a runner and of those
# that failed, timed out or were cancelled any other way. Returns 1 when a call failed.
classify() {
  local list id conclusion steps runner notes none=0 other=0
  list=$(gh api "$repo/actions/runs/$run/attempts/$1/jobs?per_page=100" \
    --jq '.jobs[] | select(.conclusion == "failure" or .conclusion == "cancelled" or .conclusion == "timed_out") | "\(.id) \(.conclusion) \(.steps | length) \(.runner_name // "" | length)"') || return 1
  while read -r id conclusion steps runner; do
    [ -n "$id" ] || continue
    if [ "$conclusion" = cancelled ] && [ "$steps" = 0 ] && [ "$runner" = 0 ]; then
      notes=$(gh api "$repo/check-runs/$id/annotations" --jq '.[].message') || return 1
      if [[ $notes == *"was not acquired by Runner"* ]]; then
        none=$((none + 1))
        continue
      fi
    fi
    other=$((other + 1))
  done <<< "$list"
  echo "$none $other"
}

while :; do
  if [ $((SECONDS - started)) -ge "$LIMIT" ]; then
    gh api -X POST "$repo/actions/workflows/runner-retry.yml/dispatches" -f "ref=$GITHUB_REF_NAME" -f "inputs[run_id]=$run" > /dev/null
    echo "Still waiting after $((LIMIT / 60)) minutes: started runner-retry.yml again for run $run."
    exit 0
  fi
  if ! state=$(gh api "$repo/actions/runs/$run" --jq '"\(.status) \(.conclusion // "-") \(.run_attempt)"'); then
    fail "run $run"
    sleep "$POLL"
    continue
  fi
  read -r status conclusion attempt <<< "$state"
  case $attempt in '' | *[!0-9]*) fail "run $run"; sleep "$POLL"; continue ;; esac
  bad=0
  if [ "$status" != completed ]; then
    sleep "$POLL"
    continue
  fi
  if [ "$conclusion" = success ]; then
    echo "Run $run passed on attempt $attempt after $reruns re-runs here."
    exit 0
  fi
  if ! counts=$(classify "$attempt"); then
    fail "the jobs of run $run"
    sleep "$POLL"
    continue
  fi
  read -r none other <<< "$counts"
  if [ "$other" -gt 0 ]; then
    echo "::notice::Run $run attempt $attempt has $other job(s) that failed or were cancelled with a runner, so nothing is re-run."
    exit 0
  fi
  if [ "$none" -eq 0 ]; then
    echo "Run $run attempt $attempt ended $conclusion with no job that waited for a runner: nothing to re-run."
    exit 0
  fi
  if ! gh api -X POST "$repo/actions/runs/$run/rerun-failed-jobs" > /dev/null; then
    fail "the re-run of run $run"
    sleep "$POLL"
    continue
  fi
  reruns=$((reruns + 1))
  echo "Run $run attempt $attempt: $none job(s) got no runner, re-ran them."
  sleep "$POLL"
done
