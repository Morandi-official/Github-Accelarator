#!/usr/bin/env bash
# Package portable Windows and Termux clients from a clean checkout.
set -euo pipefail
cd "$(dirname "$0")/.."
root=$PWD
export TZ=UTC LC_ALL=C
version=$(go run . version | awk '{print $2}')
[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || exit 1
grep -q "android:versionName=\"$version\"" android/src/AndroidManifest.xml
dest=${DIST:-$root/dist}
mkdir -p "$dest"
dest=$(cd "$dest" && pwd)
stage=$(mktemp -d)
trap 'rm -rf -- "$stage"' EXIT
cp README.md NOTICE.md LICENSE "$stage"
mkdir "$stage/docs"
cp docs/dashboard.png "$stage/docs/"
cp "$(go env GOROOT)/LICENSE" "$stage/Go-LICENSE.txt"
printf 'https://github.com/Morandi-official/Github-Accelarator/tree/v%s\n' "$version" > "$stage/SOURCE.txt"
printf '%s\r\n' '@echo off' 'chcp 65001 >nul' '"%~dp0ga.exe" open -mode flclash -flclash-port 7890' 'if errorlevel 1 pause' > "$stage/FlClash.cmd"
printf '%s\r\n' '@echo off' 'chcp 65001 >nul' '"%~dp0ga.exe" open -mode direct' 'if errorlevel 1 pause' > "$stage/Campus.cmd"
for target in windows-amd64 android-arm64; do
    os=${target%-*}
    arch=${target#*-}
    exe=ga
    files=(LICENSE Go-LICENSE.txt NOTICE.md README.md SOURCE.txt docs/dashboard.png)
    if [[ $os == windows ]]; then
        exe=ga.exe
        files+=(FlClash.cmd Campus.cmd)
    fi
    GOOS=$os GOARCH=$arch CGO_ENABLED=0 go build -trimpath -buildvcs=false -ldflags="-s -w -X main.version=$version" -o "$stage/$exe" .
    name="Github-Accelarator-v$version-$target"
    if [[ $os == android ]]; then name="$name-termux"; fi
    (
        cd "$stage"
        chmod 644 "${files[@]}"
        chmod 755 "$exe"
        touch -t 200001010000 "$exe" "${files[@]}"
        zip -qX -9 "$name.zip" "$exe" "${files[@]}"
        unzip -tq "$name.zip"
        mv "$name.zip" "$dest/"
    )
done
