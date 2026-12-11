#!/usr/bin/env bash
# Says in a release's notes that the web app was not updated with it (docs/releasing.md, Web app). The public site deploys before `publish` makes the release, so a failed deploy
# leaves no release; the one case left is a deploy the highest-version gate skipped, which leaves the address in the notes untrue: `skipped` puts one line above the notes.
# `keep <notes file>` puts the release's line, when it has one, above a notes file that is about to replace the notes (add-desktop.sh).
# Run by release.yml's publish job and by add-desktop.sh. Needs TAG and GH_TOKEN with contents: write.
# Usage: mark-webapp.sh skipped|keep <notes file>
set -euo pipefail

marker='> The web app was not updated for this release'
file="$RUNNER_TEMP/webapp-notes.md"
body=$(gh release view "$TAG" --json body --jq .body)
case "$1" in
  keep)
    line=$(grep -F "$marker" <<< "$body" | head -n 1 || true)
    if [ -n "$line" ]; then { echo "$line"; echo; cat "$2"; } > "$file"; cp "$file" "$2"; fi
    exit 0
    ;;
  skipped)
    { grep -vF "$marker" <<< "$body" || true; } | sed '/./,$!d' > "$file.body"
    { echo "$marker: a newer version is released, and the site never takes an older one, so it runs that version."; echo; cat "$file.body"; } > "$file"
    ;;
  *) echo "usage: mark-webapp.sh skipped|keep <notes file>" >&2; exit 2 ;;
esac
gh release edit "$TAG" --notes-file "$file"
