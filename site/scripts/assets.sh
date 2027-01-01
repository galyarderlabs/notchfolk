#!/usr/bin/env bash
# Copies Notchfolk's icons and typeface from the repository this site lives in into public/, and cuts the demo's album
# covers and shelf pictures from Ubuntu's wallpapers (see CREDITS.md). The sources are only read.
# Needs pyftsubset (pip install fonttools brotli), ffmpeg and cwebp.
set -euo pipefail

SITE="$(cd "$(dirname "$0")/.." && pwd)"
REPO="${REPO:-$SITE/..}"
WALLPAPERS="${WALLPAPERS:-/usr/share/backgrounds}"

cp "$REPO"/gnome-extension/icons/*.svg "$SITE/public/icons/"
TAHOE="$REPO/gnome-extension/appearance/icons/MacTahoe"
mkdir -p "$SITE/public/dock"
while read -r icon source; do
  cp -L "$TAHOE/$source.svg" "$SITE/public/dock/$icon.svg"
done <<'DOCK'
files apps/scalable/org.gnome.Nautilus
apps apps/scalable/view-app-grid
terminal apps/scalable/org.gnome.Console
music apps/scalable/org.gnome.Music
calendar apps/scalable/org.gnome.Calendar
monitor apps/scalable/org.gnome.SystemMonitor
weather apps/scalable/org.gnome.Weather
reminders apps/scalable/org.gnome.Todo
camera apps/scalable/org.gnome.Snapshot
downloads places/scalable/folder-download
trash places/scalable/user-trash
DOCK
cp "$REPO"/gnome-extension/appearance/licenses/MacTahoe-icon-{AUTHORS,COPYING} "$SITE/public/dock/"
mkdir -p "$SITE/public/sounds"
cp "$REPO"/gnome-extension/sounds/{open,close,tab}.wav "$SITE/public/sounds/"
cp "$REPO/data/fonts/Inter-LICENSE.txt" "$SITE/public/fonts/"
# Only the characters the page writes: 64 KB instead of 880.
pyftsubset "$REPO/data/fonts/InterVariable.ttf" --flavor=woff2 --output-file="$SITE/public/fonts/Inter.woff2" \
  --unicodes="U+0020-007E,U+00A0-00FF,U+0130-0131,U+0152-0153,U+2000-206F,U+20AC,U+2122,U+2190-2193,U+2212,U+2713" \
  --layout-features='kern,liga,calt,ccmp,locl,mark,mkmk,tnum,case'

# picture WALLPAPER NAME CROP (ffmpeg's width:height:x:y) SIZE
picture() {
  ffmpeg -v error -i "$WALLPAPERS/$1" -vf "crop=$3,scale=$4:flags=lanczos" -frames:v 1 -f image2pipe -c:v png - |
    cwebp -quiet -q 84 -m 6 -sharp_yuv -o "$SITE/public/pictures/$2.webp" -- -
}
mkdir -p "$SITE/public/pictures"
cp "$REPO/gnome-extension/data/about-desktop.png" "$SITE/public/pictures/"
picture Northan_lights_by_mizuno.webp aurora "ih*0.86:ih*0.86:iw*0.10:ih*0.10" 640:640
picture Monument_valley_by_orbitelambda.jpg valley "ih*0.86:ih*0.86:iw*0.17:ih*0.02" 640:640
picture Clouds_by_Tibor_Mokanszki.jpg clouds "ih*0.62:ih*0.62:iw*0.46:ih*0.12" 640:640
picture Fuji_san_by_amaral.png fuji "ih*1.0:ih*0.757:iw*0.22:ih*0.10" 420:318
picture mendhak-Red_Acer.jpg acer "ih*1.0:ih*0.757:iw*0.26:ih*0.12" 420:318
