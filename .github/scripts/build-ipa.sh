#!/usr/bin/env bash
# Archives the generated ios/ project into $RUNNER_TEMP/out/<name>, one unsigned IPA (release.yml and full.yml, docs/releasing.md, Jobs): SideStore
# and AltStore sign it with the player's Apple ID. MIN_IOS_SDK is the oldest iOS SDK the app may be built with.
# Usage: build-ipa.sh <name>
set -euo pipefail

IPA_NAME=$1
workspace=$(ls -d ios/*.xcworkspace | head -1)
scheme=$(basename "$workspace" .xcworkspace)
archive="$RUNNER_TEMP/app.xcarchive"
# On the command line, so they reach every target, the pods included. Xcode 26's compilation cache works with
# its explicit modules, which ccache cannot cache; the archive needs no editor index.
xcodebuild -quiet -workspace "$workspace" -scheme "$scheme" -configuration Release -destination generic/platform=iOS \
  -archivePath "$archive" archive CODE_SIGNING_ALLOWED=NO \
  COMPILATION_CACHE_ENABLE_CACHING=YES COMPILER_INDEX_STORE_ENABLE=NO \
  2>&1 | tee "$RUNNER_TEMP/xcodebuild.log"
du -sh ~/Library/Developer/Xcode/DerivedData/CompilationCache.noindex || true
# The sideloading IPA: the app in Payload/, zipped.
mkdir -p "$RUNNER_TEMP/out" "$RUNNER_TEMP/ipa/Payload"
cp -R "$archive"/Products/Applications/*.app "$RUNNER_TEMP/ipa/Payload/"
# The SDK the app was built with: below iOS 27.1, iOS shows it letterboxed on a folding iPhone's inner screen.
sdk=$(/usr/libexec/PlistBuddy -c "Print :DTSDKName" "$RUNNER_TEMP"/ipa/Payload/*.app/Info.plist)
echo "Built with $sdk"
lowest=$(printf '%s\n%s\n' "${sdk#iphoneos}" "$MIN_IOS_SDK" | sort -V | head -1)
if [ "$lowest" != "$MIN_IOS_SDK" ]; then echo "::error::Built with $sdk; the release needs the iOS $MIN_IOS_SDK SDK or later"; exit 1; fi
(cd "$RUNNER_TEMP/ipa" && zip -qry "$RUNNER_TEMP/out/$IPA_NAME" Payload)
size=$(stat -f %z "$RUNNER_TEMP/out/$IPA_NAME")
echo "$IPA_NAME: $((size / 1048576)) MB"
# A GitHub release asset is at most 2 GiB.
if [ "$size" -ge 2147483648 ]; then echo "::error::$IPA_NAME is over the 2 GiB release asset limit"; exit 1; fi
(cd "$RUNNER_TEMP/out" && shasum -a 256 "$IPA_NAME" > "$IPA_NAME.sha256")
