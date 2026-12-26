#!/usr/bin/env bash
# Builds the arm64 release APK from the generated android/ folder into $RUNNER_TEMP/out/<name> (release.yml and full.yml, docs/releasing.md,
# Jobs). Signed with the release key when KEYSTORE (base64), KEYSTORE_PASSWORD, KEY_ALIAS and KEY_PASSWORD are set, else with the debug key.
# Usage: build-apk.sh <name>
set -euo pipefail

APK_NAME=$1
signing=()
if [ -n "$KEYSTORE" ]; then
  echo "$KEYSTORE" | base64 --decode > "$RUNNER_TEMP/release.jks"
  signing=(
    "-Pandroid.injected.signing.store.file=$RUNNER_TEMP/release.jks"
    "-Pandroid.injected.signing.store.password=$KEYSTORE_PASSWORD"
    "-Pandroid.injected.signing.key.alias=$KEY_ALIAS"
    "-Pandroid.injected.signing.key.password=$KEY_PASSWORD"
  )
fi
# The disk space and the NDK started in the background; each gets ten minutes.
for marker in disk sdk; do
  for _ in $(seq 600); do if [ -e "$RUNNER_TEMP/$marker.done" ]; then break; fi; sleep 1; done
done
tail -n 3 "$RUNNER_TEMP/sdk.log" || true
ccache --zero-stats > /dev/null
cd android
./gradlew assembleRelease --no-daemon -PreactNativeArchitectures=arm64-v8a "${signing[@]}"
ccache --show-stats
mkdir -p "$RUNNER_TEMP/out"
mv app/build/outputs/apk/release/app-release.apk "$RUNNER_TEMP/out/$APK_NAME"
rm -f "$RUNNER_TEMP/release.jks"
