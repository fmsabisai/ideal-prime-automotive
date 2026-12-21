#!/usr/bin/env bash
# Builds the signed Android app. Run in Git Bash: bash android/build.sh
# For an update, first raise appVersionCode by 1 (and appVersionName) in android/twa-manifest.json.
# The signing key and its password live outside this repo, in ~/android-build.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; base="$HOME/android-build"; work="$base/twa-idealprime"; bt="$base/sdk/build-tools/36.1.0"
jdk="$(ls -d "$base"/jdk/jdk-17*)"; export JAVA_HOME="$(cygpath -m "$jdk")" ANDROID_HOME="$(cygpath -m "$base/sdk")"
export KP="$(sed -n 's/^store and key password: //p' "$base/KEYSTORE-INFO-idealprime.txt")"; key="$base/idealprime-release.keystore"
mkdir -p "$work"; cp "$here/twa-manifest.json" "$work/"; cd "$work"
node "$base/bw/node_modules/@bubblewrap/cli/bin/bubblewrap.js" update --skipVersionUpgrade --manifest=./twa-manifest.json < /dev/null
./gradlew --quiet assembleRelease bundleRelease
"$bt/zipalign.exe" -f -p 4 app/build/outputs/apk/release/app-release-unsigned.apk aligned.apk
"$jdk/bin/java" -jar "$bt/lib/apksigner.jar" sign --ks "$key" --ks-key-alias idealprime --ks-pass env:KP --out "$here/ideal-prime-automotive.apk" --v4-signing-enabled false aligned.apk
"$jdk/bin/jarsigner" -sigalg SHA256withRSA -digestalg SHA-256 -keystore "$key" -storepass:env KP -signedjar "$base/ideal-prime-automotive.aab" app/build/outputs/bundle/release/app-release.aab idealprime > /dev/null
"$jdk/bin/java" -jar "$bt/lib/apksigner.jar" verify --print-certs "$here/ideal-prime-automotive.apk" | grep 'SHA-256 digest' | head -1
"$jdk/bin/jarsigner" -verify "$base/ideal-prime-automotive.aab" | head -2
"$bt/aapt.exe" dump badging "$here/ideal-prime-automotive.apk" | grep -E '^package|targetSdk'
