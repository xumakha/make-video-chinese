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
desktop=win-build/electron-v45.7.0-win32-x64.zip
if [ ! -s "$desktop" ]; then
 curl -fLsS --retry 3 https://github.com/electron/electron/releases/download/v45.7.0/electron-v45.7.0-win32-x64.zip -o "$desktop"
fi
echo "911cf1d9f6f0af55971f53a3e316b5c22706eaba6c54095f976446932c3cfd82  $desktop" | shasum -a 256 -c -
stage="$(mktemp -d)/Hanzi-Studio"
mkdir -p "$stage/runtime" "$stage/node_modules/lucide-static/icons"
cp win-build/node_modules/node-win-x64/bin/node.exe win-build/ffmpeg.exe "$stage/runtime"
cp "$desktop" "$stage/runtime/desktop.zip"
cp -R ai.cjs desktop.cjs preload.cjs Build-EXE.bat windows public server.cjs speech.ps1 Mo-Hanzi-Studio.bat README.md package*.json "$stage/"
npm ci --prefix "$stage" --omit=dev --ignore-scripts --no-audit --no-fund --prefer-offline
mv "$stage/node_modules/lucide-static" "$stage/../lucide-full"
mkdir -p "$stage/node_modules/lucide-static/icons"
cp node_modules/lucide-static/LICENSE* "$stage/node_modules/lucide-static/"
for i in $(grep -Eo 'data-i="[a-z0-9-]+"' public/index.html | cut -d '"' -f2) pause chevron-down; do
 cp "node_modules/lucide-static/icons/$i.svg" "$stage/node_modules/lucide-static/icons/"
done
archive="$PWD/Hanzi-Studio-Windows-x64.zip"
cd "$stage/.."
zip -q -r -3 -n .zip release.zip Hanzi-Studio
mv release.zip "$archive"
unzip -tq "$archive"
