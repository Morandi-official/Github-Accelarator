#!/usr/bin/env bash
# Package the Windows x64 client from a clean checkout.
set -euo pipefail
cd "$(dirname "$0")/.."
root=$PWD
export TZ=UTC LC_ALL=C
version=$(go run . version | awk '{print $2}')
[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || exit 1
dest=${DIST:-$root/dist}
mkdir -p "$dest"
dest=$(cd "$dest" && pwd)
stage=$(mktemp -d)
trap 'rm -rf -- "$stage"' EXIT
cp README.md NOTICE.md LICENSE "$stage"
mkdir "$stage/docs"
cp docs/dashboard.png docs/pin.png docs/bootstrap.md docs/pin-dns.md docs/browser-mode.md "$stage/docs/"
cp "$(go env GOROOT)/LICENSE" "$stage/Go-LICENSE.txt"
printf 'https://github.com/Morandi-official/Github-Accelarator/tree/v%s\n' "$version" > "$stage/SOURCE.txt"
exe=ga.exe
GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -buildvcs=false -ldflags="-s -w -X main.version=$version" -o "$stage/$exe" .
name="Github-Accelarator-v$version-windows-amd64"
(
    cd "$stage"
    files=(LICENSE Go-LICENSE.txt NOTICE.md README.md SOURCE.txt docs/*)
    chmod 644 "${files[@]}"
    chmod 755 "$exe"
    touch -t 200001010000 "$exe" "${files[@]}"
    zip -qX -9 "$name.zip" "$exe" "${files[@]}"
    unzip -tq "$name.zip"
    mv "$name.zip" "$dest/"
)
