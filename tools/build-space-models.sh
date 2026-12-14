#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-only
# Build NASA's spacecraft models and renderings for the machine cards (v2.64, site/app/js/nasamedia.js).
# Source: NASA 3D Resources (github.com/nasa/NASA-3D-Resources), "free and without copyright". Each glTF model is
# re-compressed (Draco geometry, decoded in the browser by the JavaScript decoder, no WebAssembly; WebP textures at
# most 1,024 px) and each PNG rendering becomes a JPEG at most 900 px on black.
#   bash tools/build-space-models.sh /tmp/nasa3d     (needs git, node with npx, python3 with Pillow)
set -euo pipefail
WORK="${1:-/tmp/nasa3d}"; ROOT="$(cd "$(dirname "$0")/.." && pwd)"
mkdir -p "$WORK" "$ROOT/site/app/models/space" "$ROOT/site/app/img/space"
if [ ! -d "$WORK/repo" ]; then git clone --depth 1 --filter=blob:none --sparse https://github.com/nasa/NASA-3D-Resources.git "$WORK/repo"; fi
# slug | folder/file (without extension) under "3D Models"
MAP='perseverance|Mars 2020 Perseverance Rover/Mars 2020 Perseverance Rover
curiosity|Curiosity Rover (MSL)/Curiosity Rover (MSL) (Clean)
ingenuity|Ingenuity Mars Helicopter/Ingenuity Mars Helicopter
insight|InSight Cruise Lander/InSight Cruise Lander (panels deployed)
mer|Mars Exploration Rover - Spirit and Opportunity/Mars Exploration Rover - Spirit and Opportunity
viking|Viking Lander/Viking Lander
apollo-lm|Apollo Lunar Module/Apollo Lunar Module
voyager|Voyager Probe (A)/Voyager Probe (A)
juno|Juno (A)/Juno (A)
cassini|Cassini-Huygens (A)/Cassini-Huygens (A)
hubble|Hubble Space Telescope (A)/Hubble Space Telescope (A)
jwst|James Webb Space Telescope (A)/James Webb Space Telescope (A)
landsat8|Landsat 8/Landsat 8
parker|Parker Solar Probe/Parker Solar Probe
lro|Lunar Reconnaissance Orbiter (A)/Lunar Reconnaissance Orbiter (A)
mro|Mars Reconnaissance Orbiter (MRO) (A)/Mars Reconnaissance Orbiter (MRO) (A)
terra|Terra/Terra
aqua|Aqua (A)/Aqua (A)
tdrs|Tracking and Data Relay Satellites (TDRS) (A)/Tracking and Data Relay Satellites (TDRS) (A)
dawn|Dawn/Dawn
osiris-rex|Origins, Spectral Interpretation, Resource Identification, and Security - Regolith Explorer (OSIRIS-REx)/OSIRIS-REx'
( cd "$WORK/repo" && echo "$MAP" | while IFS='|' read -r _ f; do printf '/3D Models/%s.glb\n/3D Models/%s.png\n' "$f" "$f"; done | git sparse-checkout set --no-cone --stdin && git checkout -q )
echo "$MAP" | while IFS='|' read -r slug f; do
  src="$WORK/repo/3D Models/$f"
  # Terra's glTF points at textures that are not in the repository: it keeps its rendering only
  if [ -f "$src.glb" ] && [ "$slug" != terra ]; then npx --yes @gltf-transform/cli@4 optimize "$src.glb" "$ROOT/site/app/models/space/$slug.glb" --compress draco --texture-compress webp --texture-size 1024; fi
  python3 -I - "$src.png" "$ROOT/site/app/img/space/$slug.jpg" <<'PY'
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGBA'); bg = Image.new('RGB', im.size, (0, 0, 0)); bg.paste(im, mask=im.split()[3])
bg.thumbnail((900, 900)); bg.save(sys.argv[2], quality=82)
PY
done
