#!/usr/bin/env bash
# Checks the APK build-apk.sh made and writes its .sha256 and the fingerprint of its certificate beside it (docs/releasing.md, Android key). With
# EXPECTED_CERT (ANDROID_CERT_SHA256) set and SIGNED true, an APK signed with any other key fails here, before a release that could not install over the last one is published.
# Usage: verify-apk.sh <name>
set -euo pipefail

APK_NAME=$1
apk="$RUNNER_TEMP/out/$APK_NAME"
size=$(stat -c %s "$apk")
echo "$APK_NAME: $((size / 1048576)) MB"
# A GitHub release asset is at most 2 GiB.
if [ "$size" -ge 2147483648 ]; then echo "::error::$APK_NAME is over the 2 GiB release asset limit"; exit 1; fi
apksigner=$(ls -d "$ANDROID_HOME"/build-tools/*/ | sort -V | tail -1)apksigner
"$apksigner" verify --print-certs "$apk" | tee "$RUNNER_TEMP/certs.txt"
grep -m1 'SHA-256 digest' "$RUNNER_TEMP/certs.txt" | awk '{print $NF}' > "$RUNNER_TEMP/out/certificate.sha256"
cert=$(cat "$RUNNER_TEMP/out/certificate.sha256")
expected=$(echo "$EXPECTED_CERT" | tr -d ': ' | tr '[:upper:]' '[:lower:]')
if [ "$SIGNED" != "true" ]; then :
elif [ -z "$expected" ]; then
  echo "::warning::ANDROID_CERT_SHA256 is not set; set it to $cert so a release signed with another key fails (docs/releasing.md, Android key)."
elif [ "$cert" != "$expected" ]; then
  echo "::error::The APK is signed with certificate $cert, not ANDROID_CERT_SHA256 ($expected): players could not update over the last release."
  exit 1
fi
(cd "$RUNNER_TEMP/out" && sha256sum "$APK_NAME" > "$APK_NAME.sha256")
