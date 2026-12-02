#!/usr/bin/env bash
# Says in a release's notes whether the web app went out with it (docs/releasing.md, Web app). The web app deploys after the release is made, so a
# failed deploy leaves the notes' web app line untrue until a rerun succeeds: `failed` puts one line above the notes, and `ok` takes it away again.
# Run by release.yml's webapp-deploy job. Needs TAG and GH_TOKEN with contents: write.
# Usage: mark-webapp.sh failed|ok
set -euo pipefail

marker='> The web app was not updated for this release'
file="$RUNNER_TEMP/webapp-notes.md"
body=$(gh release view "$TAG" --json body --jq .body)
# `ok` has nothing to take away when no line was added.
if [ "$1" = ok ] && ! grep -qF "$marker" <<< "$body"; then exit 0; fi
{ grep -vF "$marker" <<< "$body" || true; } | sed '/./,$!d' > "$file.body"
case "$1" in
  failed) { echo "$marker: its deploy failed, so the site still runs the version before. A rerun of the failed job deploys it."; echo; cat "$file.body"; } > "$file" ;;
  ok) cp "$file.body" "$file" ;;
  *) echo "usage: mark-webapp.sh failed|ok" >&2; exit 2 ;;
esac
gh release edit "$TAG" --notes-file "$file"
