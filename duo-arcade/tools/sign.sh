#!/bin/bash
set -euo pipefail
source tools/emu.env
umask 077
mkdir -p android/private release
chmod 700 android/private
key=android/private/duo-app.p12
pw=android/private/duo-app.pass
if ! test -f "$key";then
 test ! -f "$pw"
 openssl rand -hex 32 >"$pw"
 keytool -genkeypair -keystore "$key" -storetype pkcs12 -storepass:file "$pw" -alias duo-arcade -keyalg RSA -keysize 3072 -validity 12000 -dname 'CN=Two Play Android, O=Two Play, C=CN'
fi
dest=${1:-lab/DuoPlay.apk}
apksigner sign --ks "$key" --ks-key-alias duo-arcade --ks-pass "file:$pw" --min-sdk-version 26 --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true --v4-signing-enabled false --out "$dest" "${2:-lab/shell.apk}"
apksigner verify -v --print-certs "$dest" |grep -E 'Verified using|certificate SHA-256'
sha256sum "$dest"
