#!/usr/bin/env bash
# Says in a release's notes whether the web app went out with it (docs/releasing.md, Web app). The web app deploys after the release is made, so a
# failed or skipped deploy leaves the notes' web app line untrue: `failed` and `skipped` put one line above the notes, and `ok` takes it away again.
# `keep <notes file>` puts the release's line, when it has one, above a notes file that is about to replace the notes (add-desktop.sh).
# Run by release.yml's webapp-deploy and webapp-notes jobs and by add-desktop.sh. Needs TAG and GH_TOKEN with contents: write.
# Usage: mark-webapp.sh failed|skipped|ok|keep <notes file>
set -euo pipefail

marker='> The web app was not updated for this release'
file="$RUNNER_TEMP/webapp-notes.md"
body=$(gh release view "$TAG" --json body --jq .body)
if [ "$1" = keep ]; then
  line=$(grep -F "$marker" <<< "$body" | head -n 1 || true)
  if [ -n "$line" ]; then { echo "$line"; echo; cat "$2"; } > "$file"; cp "$file" "$2"; fi
  exit 0
fi
# `ok` has nothing to take away when no line was added.
if [ "$1" = ok ] && ! grep -qF "$marker" <<< "$body"; then exit 0; fi
{ grep -vF "$marker" <<< "$body" || true; } | sed '/./,$!d' > "$file.body"
case "$1" in
  failed) { echo "$marker: its deploy failed, so the site still runs the version before. The next release deploys it."; echo; cat "$file.body"; } > "$file" ;;
  skipped) { echo "$marker: a newer version is released, and the site never takes an older one, so it runs that version."; echo; cat "$file.body"; } > "$file" ;;
  ok) cp "$file.body" "$file" ;;
  *) echo "usage: mark-webapp.sh failed|skipped|ok|keep <notes file>" >&2; exit 2 ;;
esac
gh release edit "$TAG" --notes-file "$file"
