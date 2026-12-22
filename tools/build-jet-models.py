#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-only
"""Build the real business-jet models (site/app/models/aircraft/j-*.glb) from FlightGear's aircraft (v2.71).

Alek (19 December 2026): the private jets looked like old-fashioned aircraft. The close-up drew most business jets as a
generic shape and the Citation 550 as its 1970s self. These are modern business jets from FlightGear (GPL-2.0, as the
planes of v2.50 and the helicopters of v2.64), converted with the same code as the helicopters (build-heli-models.py):
the outside of the aircraft only, each part at its place, plain materials and its own textures.

    # GitHub (FGMEMBERS): GulfstreamG550, Challenger650, Falcon-50
    for r in GulfstreamG550 Challenger650 Falcon-50; do git clone --depth 1 https://github.com/FGMEMBERS/$r /tmp/fg/$r; done
    # FlightGear's own aircraft repository (fgaddon, sourceforge.net): Pilatus-PC-24, Embraer-Phenom-100, CitationX
    #   each file from https://sourceforge.net/p/flightgear/fgaddon/HEAD/tree/trunk/Aircraft/<name>/...?format=raw
    python3 tools/build-jet-models.py /tmp/fg            # writes /tmp/fg/out/j-*.glb
    npx @gltf-transform/cli@4 optimize /tmp/fg/out/j-g550.glb site/app/models/aircraft/j-g550.glb \
        --compress quantize --texture-compress webp --texture-size 1024     (each file)
"""
import importlib.util, os, sys
spec = importlib.util.spec_from_file_location('heli', os.path.join(os.path.dirname(__file__), 'build-heli-models.py'))
heli = importlib.util.module_from_spec(spec); spec.loader.exec_module(heli)

# file, folder under the base, top model (XML, or the AC3D file itself), what it is
JETS = [
    ('j-g550', 'GulfstreamG550', 'Models/GulfstreamG550.xml', 'Gulfstream G550'),
    ('j-cl650', 'Challenger650', 'Models/Challenger.xml', 'Bombardier Challenger 650'),
    ('j-pc24', 'Pilatus-PC-24', 'Models/pc24.xml', 'Pilatus PC-24'),
    ('j-phenom', 'Embraer-Phenom-100', 'Models/phenom.xml', 'Embraer Phenom 100'),
    ('j-c750', 'CitationX', 'Models/Citation-X.xml', 'Cessna Citation X'),
    ('j-fa50', 'Falcon-50', 'Models/falcon50.xml', 'Dassault Falcon 50'),
]

# The landing gear is left out (the atlas adds its own gear to scale, shown only on the ground, as for the airliners),
# and so are the cockpit's insides that show through the windscreen. Baranger's models name parts in French: roue
# (wheel), axe (leg), frein (brake), articule (torque link), verin (jack), porte A/D/G (nose, right and left gear doors).
GEAR = r'|^roue|^axe|^contreaxe|^frein|^articule|^verin|^porte[ADG]|wheel|strut|geardoor|^gear|shock|tarm|glareshield|fdeck|bezel|^ap\.|' \
       r'mstr\.|throttle|pitchwheel|speedbrk|enggauge|afdled|recog|^sw\.|doorint|damper|landing_cone|light_?cone|lightvol|^cone'
heli.SKIP = heli.re.compile(heli.SKIP.pattern + GEAR, heli.re.I)

def plain_falcon(root):
    """The Falcon 50's stock paint carries the FlightGear project's logos and its other liveries are air forces' or
    owners'. The atlas shows types, not owners, so its texture is the 'basic' livery with every coloured mark (the
    roundels and the cheat line) taken out: plain white, panel lines and shading kept. The swatches along the bottom
    of the sheet (tyre, metal) are left as they are."""
    from PIL import Image
    import numpy as np
    src = os.path.join(root, 'Models/Liveries/2048x2048/basic.png'); dst = os.path.join(root, 'Models/texture.png')
    if not os.path.exists(src): return
    keep = os.path.join(root, 'Models/texture.stock.png')
    if not os.path.exists(keep): os.replace(dst, keep)
    a = np.asarray(Image.open(src).convert('RGB')).astype(np.float32); h = a.shape[0]
    mx = a.max(2); mn = a.min(2); sat = (mx - mn) / np.maximum(mx, 1)
    m = sat > 0.18; m[int(h * 0.86):] = False; m[:int(h * 0.05)] = False
    grey = np.clip(mx * 0.25 + 180, 0, 238)
    for c in range(3): a[..., c] = np.where(m, grey, a[..., c])
    a[:int(h * 0.05)] = a[int(h * 0.06), 4]  # the sheet's caption
    Image.fromarray(a.astype(np.uint8)).save(dst)


if __name__ == '__main__':
    base = sys.argv[1] if len(sys.argv) > 1 else '/tmp/fg'
    only = set(sys.argv[2:])
    for name, repo, top, label in JETS:
        if only and name not in only: continue
        root = os.path.join(base, repo)
        if not os.path.exists(os.path.join(root, top)): print(f'{name}: {top} not found'); continue
        if name == 'j-fa50': plain_falcon(root)
        heli.build(name, root, top, label, os.path.join(base, 'out'))
