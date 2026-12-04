# take-shots.sh — render the four screenshot scenes in headless Chromium
# and convert them to JPEGs that fit the 256 KiB cap.
#!/bin/sh
set -e
CHROME="$HOME/.cache/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-linux64/chrome-headless-shell"
BASE="http://localhost:8123/index.html"
OUT="$HOME/workspace/makefun/space-game-entry/screenshots"
TMP="$(mktemp -d)"
mkdir -p "$OUT"
for scene in cover sector discovery complete; do
  "$CHROME" --headless --disable-gpu --no-sandbox --hide-scrollbars \
    --window-size=1280,800 --virtual-time-budget=6000 \
    --screenshot="$TMP/$scene.png" "$BASE?shot=$scene&seed=7" >/dev/null 2>&1
  ffmpeg -y -loglevel error -i "$TMP/$scene.png" -q:v 4 "$OUT/$scene.jpg"
  echo "$scene: $(stat -c%s "$OUT/$scene.jpg") bytes"
done
# rename into the ordered hand-in names (first by name is the cover)
cd "$OUT"
mv cover.jpg 1-cover.jpg; mv sector.jpg 2-sector.jpg
mv discovery.jpg 3-discovery.jpg; mv complete.jpg 4-complete.jpg
ls -la
