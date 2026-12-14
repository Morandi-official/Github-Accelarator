#!/usr/bin/env bash
# Run with a JDK 17+ and Go on Linux or macOS. Requires a free local port 17891.
set -euo pipefail
root=$(cd "$(dirname "$0")/../../.." && pwd)
cd "$root"
build=$(mktemp -d)
trap 'rm -rf -- "$build"' EXIT
src=android/src/java/io/github/morandiofficial/accelarator
javac --release 8 -Xlint:-options -encoding UTF-8 -d "$build" \
    "$src"/{Targets,LocalProxy,ReleaseTransfer}.java android/src/test/{ClientTest,TransferTest}.java
go build -o "$build/libga.so" .
cd "$build"
java io.github.morandiofficial.accelarator.ClientTest
