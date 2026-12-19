#!/bin/bash
set -eu
fetch() {
  curl -fLsS --retry 2 --max-time 420 "https://dl.google.com/android/repository/$1.zip" -o "$1.zip" && unzip -qo "$1.zip" -d sdk
}
fetch build-tools_r35_linux &
fetch platform-35_r02 &
fetch platform-tools-latest-linux &
wait
ls -l sdk
du -sh *
