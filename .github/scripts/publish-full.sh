#!/usr/bin/env bash
# Makes the pre-release full-<tag> with the full builds in a folder (full.yml's publish job, docs/releasing.md, Full builds): the APK, the IPA and the
# three OSes' installers, each with its .sha256 file. TAG is the release's tag and SHA its commit. Needs GH_TOKEN with contents: write.
# Usage: publish-full.sh <folder>
set -euo pipefail

cd "$1"
# A missing file leaves its glob unexpanded and fails the release command.
files=(middle-earth-player-full.apk middle-earth-player-full.ipa middle-earth-player-full-win-x64.* middle-earth-player-full-mac-universal.* middle-earth-player-full-linux-x64.*)
assets=()
for file in "${files[@]}"; do
  assets+=("$file")
  case "$file" in *.sha256) ;; *) assets+=("$file.sha256") ;; esac
done
mapfile -t assets < <(printf '%s\n' "${assets[@]}" | sort -u)
notes="$RUNNER_TEMP/notes.md"
{
  echo "The same app as [$TAG](https://github.com/$GITHUB_REPOSITORY/releases/tag/$TAG), with every card picture in the installer: the official cards and the fan-made cards. You do not download the card pictures after you install it. The files are larger."
  echo
  echo "- A full install does not update by itself. To update it, install the next full build. Not every release has a full build."
  echo "- Install a full build only over an app of the same version or older. An older build can damage saves that a newer version wrote."
  echo "- Android: download \`middle-earth-player-full.apk\` and open it. It installs over the usual app and keeps your campaigns. Obtainium offers only the usual app."
  echo "- iPhone and iPad: install \`middle-earth-player-full.ipa\` with SideStore or AltStore. Their source offers the usual app as the next update."
  echo "- Windows, macOS and Linux: download the installer with \`-full-\` in its name."
  echo "- The fan-made cards are by [A Long-extended Party](https://alongextendedparty.com), which gave permission for this app."
  echo
  echo "<details><summary>Checksums (SHA-256)</summary>"
  echo
  echo '```'
  cat ./middle-earth-player-*.sha256
  echo '```'
  echo
  echo "Android signing certificate (SHA-256): \`$(cat certificate.sha256)\`"
  echo
  echo "</details>"
} > "$notes"
gh release create "full-$TAG" "${assets[@]}" --repo "$GITHUB_REPOSITORY" --target "$SHA" --title "$TAG with every picture" \
  --notes-file "$notes" --prerelease --latest=false
