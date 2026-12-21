#!/usr/bin/env bash
# Build and align a private APK from the prepared UI and a local BT release.
set -euo pipefail
umask 077
if [[ $# -ne 2 ]]; then
    printf 'usage: %s ASSET_ROOT BT_0.9.45_UNIVERSAL_APK\n' "$0" >&2
    exit 2
fi
source "$(cd "$(dirname "$0")" && pwd)/emu.env"
assets="$(cd -- "$1" && pwd -P)"
tv="$(realpath -e -- "$2")"
cd "$DUO"
platform="$ANDROID_SDK_ROOT/android-35/android.jar"
if [[ ! -f "$assets/index.html" || "$assets" == "$DUO/android" || "$assets" == "$DUO/android/private"* ]]; then
    echo 'Provide only the prepared web root.' >&2
    exit 1
fi
if [[ -n "$(find "$assets" \( -type l -o -iname '*.pem' -o -iname '*.jks' -o -iname '*.key' -o -iname '*.keystore' -o -iname '*.p12' -o -iname '*.apk' \) -print -quit)" ]]; then
    echo 'Unexpected private material, APK or link in the web root.' >&2
    exit 1
fi
mkdir -p "$DUO/lab/btpack"
scratch="$(mktemp -d "$DUO/lab/btpack/build.XXXXXXXX")"
cleanup() {
   if [[ "$scratch" == "$DUO"/lab/btpack/build.???????? ]]; then
       rm -rf -- "$scratch"
   fi
}
trap cleanup EXIT
mkdir "$scratch"/{gen,classes,dex}
aapt2 compile --dir android/res -o "$scratch/res.zip"
aapt2 link -I "$platform" --manifest android/AndroidManifest.xml --emit-ids "$scratch/original.ids" \
    -o "$scratch/original.apk" "$scratch/res.zip"
python3 -I tools/bt/package.py prepare "$scratch" "$tv"
aapt2 link -I "$platform" -I "$tv" --rename-manifest-package cn.twoplay.arcade.watch --manifest "$scratch/AndroidManifest.xml" --stable-ids "$scratch/stable.ids" \
    -0 ogg -0 webp -0 wasm -0 swf -0 webm -A "$assets" --java "$scratch/gen" -o "$scratch/app.apk" "$scratch/res.zip"
mapfile -d '' sources < <(find android/src/cn/twoplay/arcade "$scratch/gen" -type f -name '*.java' -print0)
java -Xmx384M -Djava.io.tmpdir="$scratch" -jar tools/ecj.jar -source 8 -target 8 -bootclasspath "$platform:$ANDROID_SDK_ROOT/android-15/core-lambda-stubs.jar" \
    -proc:none -encoding UTF-8 -g:none -d "$scratch/classes" tools/bt/CinemaApplication.java "${sources[@]}"
mapfile -d '' classes < <(find "$scratch/classes" -type f -name '*.class' -print0)
d8 -JXmx384M --release --min-api 26 --lib "$platform" --output "$scratch/dex" "${classes[@]}"
python3 -I tools/bt/package.py assemble "$scratch" "$tv"
zipalign -f -P 16 4 "$scratch/combined.apk" "$scratch/aligned.apk"
zipalign -c -P 16 4 "$scratch/aligned.apk"
python3 -I tools/bt/package.py verify "$scratch" "$tv"
mv -f -- "$scratch/aligned.apk" "$DUO/lab/bt-shell.apk"
printf '%s\n' "$DUO/lab/bt-shell.apk"
