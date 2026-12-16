#!/bin/bash
set -eu
cd "$(dirname "$0")"
mkdir -p win-build
if [ ! -f win-build/node_modules/node-win-x64/bin/node.exe ]; then
 npm install --prefix win-build --ignore-scripts --force node-win-x64@22.24.0
fi
if [ ! -s win-build/ffmpeg.exe ]; then
 curl -fLsS --retry 2 https://github.com/eugeneware/ffmpeg-static/releases/download/b6.0/ffmpeg-win32-x64.gz -o win-build/ffmpeg.gz
 gzip -dc win-build/ffmpeg.gz > win-build/ffmpeg.exe
fi
stage="$(mktemp -d)/Hanzi-Studio"
mkdir -p "$stage/runtime" "$stage/node_modules/lucide-static/icons"
cp win-build/node_modules/node-win-x64/bin/node.exe win-build/ffmpeg.exe "$stage/runtime"
cp -R Build-EXE.bat windows public server.cjs speech.ps1 Mo-Hanzi-Studio.bat README.md package*.json "$stage/"
for dir in node_modules/*; do
 case "$dir" in node_modules/prettier|node_modules/playwright-core|node_modules/lucide-static) continue;; esac
 cp -R "$dir" "$stage/node_modules/"
done
cp node_modules/lucide-static/LICENSE* "$stage/node_modules/lucide-static/"
for i in $(grep -Eo 'data-i="[a-z0-9-]+"' public/index.html | cut -d '"' -f2) pause chevron-down; do
 cp "node_modules/lucide-static/icons/$i.svg" "$stage/node_modules/lucide-static/icons/"
done
archive="$PWD/Hanzi-Studio-Windows-x64.zip"
cd "$stage/.."
zip -q -r -3 release.zip Hanzi-Studio
mv release.zip "$archive"
unzip -tq "$archive"
