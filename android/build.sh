#!/usr/bin/env bash
# Builds the signed Android app. Run in Git Bash:
#   bash android/build.sh          makes docs/downloads/ideal-prime-test.apk, to try on a phone first
#   bash android/build.sh release  makes the public APK and the Play Store bundle
# For an update, first raise versionCode by 1 (and versionName) in android/app/build.gradle.
# The signing key and its password live outside this repo, in ~/android-build.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; base="$HOME/android-build"; bt="$base/sdk/build-tools/36.1.0"; key="$base/idealprime-release.keystore"
jdk="$(ls -d "$base"/jdk/jdk-17*)"; export JAVA_HOME="$(cygpath -m "$jdk")" ANDROID_HOME="$(cygpath -m "$base/sdk")"
export KP="$(sed -n 's/^store and key password: //p' "$base/KEYSTORE-INFO-idealprime.txt")"
release=${1:-test}; apk="$here/../docs/downloads/ideal-prime-test.apk"; tasks=assembleRelease
[ "$release" = release ] && { apk="$here/../docs/downloads/ideal-prime-automotive.apk"; tasks="assembleRelease bundleRelease"; }
cd "$here"; ./gradlew --quiet $tasks
aligned="$here/app/build/aligned.apk"; "$bt/zipalign.exe" -f -p 4 app/build/outputs/apk/release/app-release-unsigned.apk "$(cygpath -w "$aligned")"
"$jdk/bin/java" -jar "$bt/lib/apksigner.jar" sign --ks "$(cygpath -m "$key")" --ks-key-alias idealprime --ks-pass env:KP --out "$(cygpath -m "$apk")" --v4-signing-enabled false "$(cygpath -m "$aligned")"
"$jdk/bin/java" -jar "$bt/lib/apksigner.jar" verify --print-certs "$(cygpath -m "$apk")" | grep 'SHA-256 digest' | head -1
"$bt/aapt.exe" dump badging "$(cygpath -w "$apk")" | grep -E '^package|targetSdk|launchable'
if [ "$release" = release ]; then
  "$jdk/bin/jarsigner" -sigalg SHA256withRSA -digestalg SHA-256 -keystore "$key" -storepass:env KP -signedjar "$base/ideal-prime-automotive.aab" app/build/outputs/bundle/release/app-release.aab idealprime > /dev/null
  "$jdk/bin/jarsigner" -verify "$base/ideal-prime-automotive.aab" | head -2
fi
