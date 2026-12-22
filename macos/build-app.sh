#!/bin/zsh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
MACOS_DIR="$ROOT/macos"
OUT_APP="$MACOS_DIR/明鉴 Adverica.app"

echo "1) Rebuilding single-file HTML..."
(cd "$ROOT" && node build.cjs)

echo "2) Generating AppIcon.icns..."
cd "$MACOS_DIR"
swift make_icon.swift icon_1024.png
rm -rf AppIcon.iconset AppIcon.icns
mkdir AppIcon.iconset
for s in 16 32 128 256 512; do
  sips -z $s $s icon_1024.png --out "AppIcon.iconset/icon_${s}x${s}.png" >/dev/null
  s2=$((s * 2))
  sips -z $s2 $s2 icon_1024.png --out "AppIcon.iconset/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns AppIcon.iconset -o AppIcon.icns

echo "3) Compiling native macOS WKWebView app..."
swiftc -O -framework Cocoa -framework WebKit main.swift -o Adverica

echo "4) Assembling app bundle..."
rm -rf "$OUT_APP"
mkdir -p "$OUT_APP/Contents/MacOS" "$OUT_APP/Contents/Resources/app"
cp Adverica "$OUT_APP/Contents/MacOS/Adverica"
chmod +x "$OUT_APP/Contents/MacOS/Adverica"
cp Info.plist "$OUT_APP/Contents/Info.plist"
cp AppIcon.icns "$OUT_APP/Contents/Resources/AppIcon.icns"
rsync -a --exclude='.DS_Store' --exclude='.git' --exclude='.github' --exclude='macos' --exclude='明鉴本地档案' --exclude='*.sqlite*' --exclude='.env*' --exclude='node_modules' --exclude='verify*.cjs' --exclude='verify*.mjs' "$ROOT/" "$OUT_APP/Contents/Resources/app/"
node -e "
const fs = require('fs');
const p = '$OUT_APP/Contents/Resources/app/archive.mjs';
const s = fs.readFileSync(p, 'utf8');
fs.writeFileSync(p, s.replace(
  \"export const library=fileURLToPath(new URL('../明鉴本地档案/',import.meta.url))\",
  \"export const library=process.env.MINGJIAN_ARCHIVE||fileURLToPath(new URL('../明鉴本地档案/',import.meta.url))\"
));
"
codesign --force --deep --sign - "$OUT_APP"
rm -rf AppIcon.iconset AppIcon.icns icon_1024.png Adverica
echo "Done: $OUT_APP"
