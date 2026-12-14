# Aircraft models: credits and licence

These 39 models are from the Flightradar24 3D view set, [github.com/Flightradar24/fr24-3d-models](https://github.com/Flightradar24/fr24-3d-models) (commit dd53267, January 2020), which made them from the [FlightGear](https://www.flightgear.org/) aircraft in the [FGMEMBERS](https://github.com/FGMEMBERS) repositories. They are licensed under the **GNU General Public License version 2** ([`LICENSES/fr24-3d-models-GPL-2.0.txt`](../../../../LICENSES/fr24-3d-models-GPL-2.0.txt)); that licence, not the atlas's AGPL-3.0, applies to these files.

**Changes made** (v2.50, December 2026, by `tools/build-aircraft-models.mjs`): converted from glTF 1.0 to glTF 2.0, geometry quantized (KHR_mesh_quantization) and textures re-encoded as WebP at most 1,024 pixels wide. Shapes, liveries (the makers' house colours) and names are otherwise unchanged. The landing gear seen in the atlas is drawn by `site/app/js/planemodels.js`, not part of these files. The source of each model is the FGMEMBERS repository named below, as listed in the Flightradar24 README.

| File | Aircraft | FGMEMBERS source |
|---|---|---|
| `a318.glb` | Airbus A318 | [FGMEMBERS/A320-family](https://github.com/FGMEMBERS/A320-family) |
| `a319.glb` | Airbus A319 | [FGMEMBERS/A320-family](https://github.com/FGMEMBERS/A320-family) |
| `a320.glb` | Airbus A320 | [FGMEMBERS/A320-family](https://github.com/FGMEMBERS/A320-family) |
| `a321.glb` | Airbus A321 | [FGMEMBERS/A320-family](https://github.com/FGMEMBERS/A320-family) |
| `a332.glb` | Airbus A330-200 | [FGMEMBERS/A330-200](https://github.com/FGMEMBERS/A330-200) |
| `a333.glb` | Airbus A330-300 | [FGMEMBERS/A330-300](https://github.com/FGMEMBERS/A330-300) |
| `a343.glb` | Airbus A340-300 | [FGMEMBERS/A340-313X](https://github.com/FGMEMBERS/A340-313X) |
| `a346.glb` | Airbus A340-600 | [FGMEMBERS/A340-600HGW](https://github.com/FGMEMBERS/A340-600HGW) |
| `a359.glb` | Airbus A350-900 | [FGMEMBERS/A350XWB](https://github.com/FGMEMBERS/A350XWB) |
| `a380.glb` | Airbus A380 | [FGMEMBERS/A380-omega](https://github.com/FGMEMBERS/A380-omega) |
| `an225.glb` | Antonov An-225 Mriya | [FGMEMBERS/AN-225-Mrija](https://github.com/FGMEMBERS/AN-225-Mrija) |
| `ask21.glb` | Schleicher ASK 21 glider | [FGMEMBERS/ASK21](https://github.com/FGMEMBERS/ASK21) |
| `atr42.glb` | ATR 42 | [FGMEMBERS/ATR-42-500](https://github.com/FGMEMBERS/ATR-42-500) |
| `b736.glb` | Boeing 737-600 | [FGMEMBERS/737NG](https://github.com/FGMEMBERS/737NG) |
| `b737.glb` | Boeing 737-700 | [FGMEMBERS/737NG](https://github.com/FGMEMBERS/737NG) |
| `b738.glb` | Boeing 737-800 | [FGMEMBERS/737-800](https://github.com/FGMEMBERS/737-800) |
| `b739.glb` | Boeing 737-900 | [FGMEMBERS/737NG](https://github.com/FGMEMBERS/737NG) |
| `b744.glb` | Boeing 747-400 | [FGMEMBERS/747-400](https://github.com/FGMEMBERS/747-400) |
| `b748.glb` | Boeing 747-8 | [FGMEMBERS/747-8i](https://github.com/FGMEMBERS/747-8i) |
| `b752.glb` | Boeing 757-200 | [FGMEMBERS/757-200](https://github.com/FGMEMBERS/757-200) |
| `b753.glb` | Boeing 757-300 | [FGMEMBERS/757-200](https://github.com/FGMEMBERS/757-200) |
| `b762.glb` | Boeing 767-200 | [FGMEMBERS/767](https://github.com/FGMEMBERS/767) |
| `b763.glb` | Boeing 767-300 | [FGMEMBERS/767-300](https://github.com/FGMEMBERS/767-300) |
| `b764.glb` | Boeing 767-400 | [FGMEMBERS/767](https://github.com/FGMEMBERS/767) |
| `b772.glb` | Boeing 777-200 | [FGMEMBERS/777](https://github.com/FGMEMBERS/777) |
| `b773.glb` | Boeing 777-300 | [FGMEMBERS/777](https://github.com/FGMEMBERS/777) |
| `b788.glb` | Boeing 787-8 | [FGMEMBERS/787-8](https://github.com/FGMEMBERS/787-8) |
| `b789.glb` | Boeing 787-9 | [FGMEMBERS/787-9](https://github.com/FGMEMBERS/787-9) |
| `bae146.glb` | BAe 146 / Avro RJ | [FGMEMBERS/Jumbolino](https://github.com/FGMEMBERS/Jumbolino) |
| `beluga.glb` | Airbus A300-600ST Beluga | [FGMEMBERS/A300-600ST](https://github.com/FGMEMBERS/A300-600ST) |
| `citation.glb` | Cessna Citation II | [FGMEMBERS/Citation](https://github.com/FGMEMBERS/Citation) |
| `crj700.glb` | Bombardier CRJ700 | [FGMEMBERS/CRJ700-family](https://github.com/FGMEMBERS/CRJ700-family) |
| `crj900.glb` | Bombardier CRJ900 | [FGMEMBERS/CRJ700-family](https://github.com/FGMEMBERS/CRJ700-family) |
| `cs300.glb` | Airbus A220-300 (Bombardier CS300) | [FGMEMBERS/CSeries](https://github.com/FGMEMBERS/CSeries) |
| `e170.glb` | Embraer 170 | [FGMEMBERS/E-jet-family](https://github.com/FGMEMBERS/E-jet-family) |
| `e190.glb` | Embraer 190 | [FGMEMBERS/E-jet-family](https://github.com/FGMEMBERS/E-jet-family) |
| `heli.glb` | Eurocopter EC135 | [FGMEMBERS/ec135](https://github.com/FGMEMBERS/ec135) |
| `pa28.glb` | Piper PA-28 | [FGMEMBERS/Piper-PA-28](https://github.com/FGMEMBERS/Piper-PA-28) |
| `q400.glb` | De Havilland Canada Dash 8-400 | [FGMEMBERS/Q400](https://github.com/FGMEMBERS/Q400) |

Left out of the set: the Bombardier CS100 (its texture shows as noise once compressed; the A220-100 is drawn with the CS300 model at its own length), and two non-aircraft models (one is CC BY 4.0, the other under the 3D Warehouse licence).

## Helicopters (v2.64)

These 7 helicopter models were converted by `tools/build-heli-models.py` (v2.64, December 2026) straight from the FlightGear aircraft in the FGMEMBERS repositories below, each licensed under the **GNU General Public License version 2** (the `COPYING` file in each repository; the same licence text as [`LICENSES/fr24-3d-models-GPL-2.0.txt`](../../../../LICENSES/fr24-3d-models-GPL-2.0.txt)); that licence, not the atlas's AGPL-3.0, applies to these files.

**Changes made:** the AC3D models and their XML sub-models (main and tail rotors, doors) were joined into one glTF 2.0 file; the cockpit interior, instruments, pilots, lights and effects were left out; flat shading; geometry quantized and textures re-encoded as WebP (at most 1,024 pixels, 512 for the H125, AW139 and Huey). Shapes and paint (each repository's default livery) are otherwise unchanged. The rotors do not turn.

| File | Helicopter | FGMEMBERS source |
|---|---|---|
| `h-r44.glb` | Robinson R44 | [FGMEMBERS/R44](https://github.com/FGMEMBERS/R44) (commit 68543ec) |
| `h-b206.glb` | Bell 206 JetRanger | [FGMEMBERS/Bell-206](https://github.com/FGMEMBERS/Bell-206) (commit 5d67c2b) |
| `h-as350.glb` | Airbus H125 (AS350 Écureuil) | [FGMEMBERS/AS350](https://github.com/FGMEMBERS/AS350) (commit d52b1d8) |
| `h-ec145.glb` | Airbus H145 (EC145) | [FGMEMBERS/EC145](https://github.com/FGMEMBERS/EC145) (commit 1bbb40f) |
| `h-aw139.glb` | Leonardo AW139 | [FGMEMBERS/AW139](https://github.com/FGMEMBERS/AW139) (commit 2d281aa) |
| `h-uh60.glb` | Sikorsky UH-60 Black Hawk | [FGMEMBERS/UH-60](https://github.com/FGMEMBERS/UH-60) (commit fb5d383) |
| `h-uh1.glb` | Bell UH-1 Iroquois (Huey) | [FGMEMBERS/UH-1](https://github.com/FGMEMBERS/UH-1) (commit 8401740) |
