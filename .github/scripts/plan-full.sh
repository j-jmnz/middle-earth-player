#!/usr/bin/env bash
# Picks the release full.yml builds (docs/releasing.md, Full builds) and writes its tag, version and commit to $GITHUB_OUTPUT. TAG names it, or
# is empty for the newest release. It refuses a tag that is no release, one that has a full build (a tag is never moved or reused), and a release
# older than `pnpm assets full`, whose code cannot bundle the fan-made pictures. A dry run (DRY_RUN=true) with no TAG builds the run's own commit
# under the newest release's version, so a change can be tried before its release. Needs GH_TOKEN with contents: read.
# Usage: plan-full.sh
set -euo pipefail

repo="repos/$GITHUB_REPOSITORY"
tag=${TAG:-}
own=false
if [ -z "$tag" ]; then
  if [ "$DRY_RUN" = true ]; then own=true; fi
  tag=$(gh api "$repo/releases/latest" --jq .tag_name)
fi
if ! [[ $tag =~ ^v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$ ]]; then
  echo "::error::\"$tag\" is not a release tag, such as v1.28.0."
  exit 1
fi

if [ "$own" = true ]; then
  sha=$GITHUB_SHA
  echo "A dry run of $GITHUB_SHA, under the version of $tag."
else
  if ! gh api "$repo/releases/tags/$tag" --jq .tag_name > /dev/null; then
    echo "::error::There is no release $tag to make full builds of."
    exit 1
  fi
  if [ "$DRY_RUN" != true ] && gh api "$repo/releases/tags/full-$tag" --jq .tag_name > /dev/null 2>&1; then
    echo "::error::$tag has its full builds, on the pre-release full-$tag. A tag is never reused: make a new release for newer ones."
    exit 1
  fi
  sha=$(gh api "$repo/commits/$tag" --jq .sha)
  if ! gh api "$repo/contents/scripts/build/pack-full.ts?ref=$sha" --jq .sha > /dev/null; then
    echo "::error::$tag is older than the full builds this workflow makes: its code cannot bundle the fan-made pictures. Make a new release first."
    exit 1
  fi
  echo "The full builds of $tag, at $sha."
fi
{
  echo "tag=$tag"
  echo "version=${tag#v}"
  echo "sha=$sha"
} >> "$GITHUB_OUTPUT"
