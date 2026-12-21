#!/usr/bin/env bash
# Build and align only. Production invocation: tools/android-shell.sh PATH_TO_WEB_ROOT
# The optional --self-test builds a temporary fixture and never replaces lab/shell.apk.
set -euo pipefail
umask 077
if [[ $# -ne 1 ]]; then
  printf 'usage: %s ASSET_ROOT | --self-test\n' "$0" >&2
  exit 2
fi
source "$(cd "$(dirname "$0")" && pwd)/emu.env"
build="$ANDROID_SDK_ROOT/android-15"
platform="$ANDROID_SDK_ROOT/android-35/android.jar"
app="$DUO/android"
mkdir -p "$TMPDIR"
scratch="$(mktemp -d "$TMPDIR/android-shell.XXXXXXXX")"
cleanup() {
  if [[ "$scratch" == "$TMPDIR"/android-shell.???????? ]]; then
    rm -rf -- "$scratch"
  fi
}
trap cleanup EXIT
mkdir -p "$scratch"/{gen,classes,dex}
if [[ "$1" == --self-test ]]; then
  assets="$scratch/assets"
  mkdir -p "$assets"
  printf '%s\n' '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>智齿组合</title><script src="./app.js" type="module"></script></html>' > "$assets/index.html"
  printf '%s\n' 'window.duoBack=()=>window.Duo.exit()' > "$assets/app.js"
else
  assets="$(cd -- "$1" && pwd -P)"
fi
if [[ ! -f "$assets/index.html" ]]; then
  printf 'Missing index.html in the supplied assets directory.\n' >&2
  exit 1
fi
if [[ "$assets" == "$app" || "$assets" == "$app/private" || "$assets" == "$app/private/"* ]]; then
  printf 'Provide the prepared web root only.\n' >&2
  exit 1
fi
if [[ -n "$(find "$assets" \( -type l -o -iname '*.pem' -o -iname '*.jks' -o -iname '*.key' -o -iname '*.keystore' -o -iname '*.p12' \) -print -quit)" ]]; then
  printf 'Do not include links or key material in the web root.\n' >&2
  exit 1
fi
"$build/aapt2" compile --dir "$app/res" -o "$scratch/res.zip"
"$build/aapt2" link -I "$platform" --manifest "$app/AndroidManifest.xml" \
  -0 ogg -0 webp -0 wasm -0 swf -0 webm -A "$assets" --java "$scratch/gen" -o "$scratch/base.apk" "$scratch/res.zip"
mapfile -d '' java_sources < <(find "$app/src/cn/twoplay/arcade" "$scratch/gen" -type f -name '*.java' -print0)
java -Xmx384M -Djava.io.tmpdir="$scratch" -jar "$DUO/tools/ecj.jar" \
  -source 8 -target 8 -bootclasspath "$platform:$ANDROID_SDK_ROOT/android-15/core-lambda-stubs.jar" -proc:none \
  -encoding UTF-8 -g:none -d "$scratch/classes" "${java_sources[@]}"
mapfile -d '' class_files < <(find "$scratch/classes" -type f -name '*.class' -print0)
"$build/d8" -JXmx384M --release --min-api 26 --lib "$platform" \
  --output "$scratch/dex" "${class_files[@]}"
(cd "$scratch/dex" && zip -q -X -0 "$scratch/base.apk" classes*.dex)
"$build/zipalign" -f -P 16 4 "$scratch/base.apk" "$scratch/shell.apk"
"$build/zipalign" -c -P 16 4 "$scratch/shell.apk"
python3 - "$scratch/shell.apk" <<'PY'
from pathlib import Path
from zipfile import ZipFile
import sys
with ZipFile(Path(sys.argv[1])) as apk:
    entries = set(apk.namelist())
    required = {'AndroidManifest.xml', 'resources.arsc', 'res/raw/duo_ca.pem', 'assets/index.html', 'classes.dex'}
    if required - entries:
        raise SystemExit('Missing required APK entries: ' + repr(required - entries))
    if any(name.startswith('META-INF/') for name in entries):
        raise SystemExit('Expected an unsigned APK.')
    print('Verified an unsigned, aligned APK with',sum(x.startswith('assets/') for x in entries),'assets.')
PY
if [[ "$1" == --self-test ]]; then
  "$build/aapt2" dump badging "$scratch/shell.apk" | grep -E '^(package:|minSdkVersion:|targetSdkVersion:|uses-permission:|application-label:|launchable-activity:)'
else
  mkdir -p "$DUO/lab"
  mv -f -- "$scratch/shell.apk" "$DUO/lab/shell.apk"
  printf '%s\n' "$DUO/lab/shell.apk"
fi
