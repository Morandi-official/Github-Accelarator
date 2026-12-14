#!/usr/bin/env bash
# Linux, Go, JDK 17/21, Android SDK Platform 35 + Build Tools 35.0.1, curl, zip, unzip.
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
src=$root/android/src
sdk=${ANDROID_HOME:-${ANDROID_SDK_ROOT:?Set ANDROID_HOME to the Android SDK directory}}
tools=$sdk/build-tools/${BUILD_TOOLS_VERSION:-35.0.1}
platform=$sdk/platforms/android-35/android.jar
export PATH=${JAVA_HOME:+$JAVA_HOME/bin:}$PATH
export LC_ALL=C TZ=UTC
version=$(sed -n 's/.*android:versionName="\([A-Za-z0-9.+-]*\)".*/\1/p' "$src/AndroidManifest.xml")
: "${version:?Expected a versionName in AndroidManifest.xml}"
out=${OUT:-$root/build/android}
mkdir -p "$out/deps"
out=$(cd "$out" && pwd)
stage=$(mktemp -d "$out/stage.XXXXXX")
trap 'rm -rf -- "$stage"' EXIT
mkdir -p "$stage"/{classes,assets,gen,lib/arm64-v8a}
cp -R "$src/res" "$stage/res"

# Revalidate cached artifacts on every build.
artifact() {
    local path=$1 sha=$2 file="$out/deps/${1##*/}"
    if [[ ! -f $file ]]; then
        curl --fail --silent --show-error --location --proto '=https' --retry 2 \
            "https://dl.google.com/dl/android/maven2/androidx/$path" -o "$stage/download"
        echo "$sha  $stage/download" | sha256sum --check --status
        mv "$stage/download" "$file"
    fi
    echo "$sha  $file" | sha256sum --check
}
artifact webkit/webkit/1.12.1/webkit-1.12.1.aar 18a0a51ad129e0c8563f031d46c8a7e61169f56ae84e562a0d75686941262111
artifact core/core/1.1.0/core-1.1.0.aar 76c7cfbe596fe3c09a6983bf1c89e889299c08ac9a3b52ce5182a088d056647e
# Pure Java @RestrictTo annotation for javac diagnostics only. Not included in the APK.
artifact annotation/annotation/1.3.0/annotation-1.3.0.jar 97dc45afefe3a1e421da42b8b6e9f90491477c45fc6178203e3a5e8a05ee8553
webkit="$out/deps/webkit-1.12.1.aar"
unzip -p "$webkit" classes.jar > "$stage/webkit.jar"
unzip -p "$out/deps/core-1.1.0.aar" classes.jar > "$stage/core.jar"
# Pair is the only runtime reference to AndroidX Core from this WebKit release.
unzip -q "$stage/core.jar" androidx/core/util/{Pair,ObjectsCompat}.class -d "$stage/classes"
{
    echo "AndroidX WebKit 1.12.1 and AndroidX Core 1.1.0 (Pair, ObjectsCompat)"
    echo "Copyright The Android Open Source Project"
    unzip -p "$webkit" META-INF/androidx/webkit/webkit/LICENSE.txt
} > "$stage/assets/AndroidX-LICENSE.txt"
cp "$root/LICENSE" "$stage/assets/LICENSE.txt"
cp "$root/NOTICE.md" "$stage/assets/NOTICE.md"
cp "$(go env GOROOT)/LICENSE" "$stage/assets/Go-LICENSE.txt"
echo "https://github.com/Morandi-official/Github-Accelarator/tree/v$version" > "$stage/assets/SOURCE.txt"

# The app executes the PIE from nativeLibraryDir. Never download code at runtime.
(
    cd "$root"
    go run . hosts | awk '
        BEGIN { print "<resources><string-array name=\"allowed_hosts\">" }
        !/^[a-z0-9.-]+$/ { exit 1 }
        { print "<item>" $0 "</item>" }
        END { if (!NR) exit 1; print "</string-array></resources>" }
    ' > "$stage/res/values/hosts.xml"
    GOOS=android GOARCH=arm64 CGO_ENABLED=0 go build -trimpath -buildvcs=false \
        -ldflags="-s -w -X main.version=$version" -o "$stage/lib/arm64-v8a/libga.so" .
)
"$tools/aapt2" compile --dir "$stage/res" -o "$stage/resources.zip"
"$tools/aapt2" link --manifest "$src/AndroidManifest.xml" -I "$platform" \
    -A "$stage/assets" --java "$stage/gen" -o "$stage/base.apk" "$stage/resources.zip"
mapfile -d '' sources < <(find "$stage/gen" "$src/java" -type f -name '*.java' -print0)
javac -encoding UTF-8 -source 8 -target 8 -Xlint:-options \
    -bootclasspath "$tools/core-lambda-stubs.jar:$platform" \
    -classpath "$stage/webkit.jar:$out/deps/annotation-1.3.0.jar" \
    -d "$stage/classes" "${sources[@]}"
jar cf "$stage/app.jar" -C "$stage/classes" .
"$tools/d8" --release --min-api 29 --lib "$platform" --output "$stage" \
    "$stage/webkit.jar" "$stage/app.jar"
(
    cd "$stage"
    touch -t 200001010000 classes.dex lib/arm64-v8a/libga.so
    zip -q -X -0 base.apk classes.dex lib/arm64-v8a/libga.so
)
unsigned=$out/github-accelarator-unsigned.apk
"$tools/zipalign" -f -P 16 4 "$stage/base.apk" "$unsigned"
"$tools/zipalign" -c -P 16 4 "$unsigned"
echo "Unsigned APK: $unsigned"

if [[ -n ${KEYSTORE:-} ]]; then
    : "${KEY_ALIAS:?Set KEY_ALIAS}" "${KS_PASS:?Set KS_PASS}"
    export KEY_PASS=${KEY_PASS:-$KS_PASS}
    signed=$out/github-accelarator.apk
    "$tools/apksigner" sign --ks "$KEYSTORE" --ks-key-alias "$KEY_ALIAS" \
        --ks-pass env:KS_PASS --key-pass env:KEY_PASS --v4-signing-enabled false \
        --out "$signed" "$unsigned"
    "$tools/apksigner" verify --verbose --print-certs "$signed"
    echo "Signed APK: $signed"
fi
