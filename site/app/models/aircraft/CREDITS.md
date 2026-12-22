# Aircraft models: credits and licence

This folder holds 183 model files: the 39 aircraft of the Flightradar24 set (v2.50) just below, 33 helicopters with turning rotors (v2.74), 6 business jets (v2.71) and 105 more aeroplanes (v2.74), each section with its source and licence. `heli.glb`, the v2.50 EC135, is no longer shown (the H135 of v2.74 replaced it) but stays credited while it is in the folder.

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

## Helicopters with turning rotors (v2.74)

These 33 helicopter models were converted by `tools/build-heli-models.py` (v2.74, December 2026) straight from the
FlightGear aircraft in the FGMEMBERS repositories below (the 7 of v2.64 were rebuilt with it). Each repository is
licensed under the **GNU General Public License version 2** (the same licence text as
[`LICENSES/fr24-3d-models-GPL-2.0.txt`](../../../../LICENSES/fr24-3d-models-GPL-2.0.txt)), except where the table
says otherwise; that licence, not the atlas's AGPL-3.0, applies to these files.

| File | Helicopter | FGMEMBERS source | Licence |
|---|---|---|---|
| `h-r44.glb` | Robinson R44 | [FGMEMBERS/R44](https://github.com/FGMEMBERS/R44) (commit 68543ec) | GPL-2.0 (`COPYING`) |
| `h-b206.glb` | Bell 206 JetRanger | [FGMEMBERS/Bell-206](https://github.com/FGMEMBERS/Bell-206) (commit 5d67c2b) | GPL-2.0 (`COPYING`) |
| `h-as350.glb` | Airbus H125 (AS350) | [FGMEMBERS/AS350](https://github.com/FGMEMBERS/AS350) (commit d52b1d8) | GPL-2.0 (`COPYING`) |
| `h-ec145.glb` | Airbus H145 (EC145) | [FGMEMBERS/EC145](https://github.com/FGMEMBERS/EC145) (commit 1bbb40f) | GPL-2.0 (`COPYING`) |
| `h-aw139.glb` | Leonardo AW139 | [FGMEMBERS/AW139](https://github.com/FGMEMBERS/AW139) (commit 2d281aa) | GPL-2.0 (`COPYING`) |
| `h-uh60.glb` | Sikorsky UH-60 Black Hawk | [FGMEMBERS/UH-60](https://github.com/FGMEMBERS/UH-60) (commit fb5d383) | GPL-2.0 (`COPYING`) |
| `h-uh1.glb` | Bell UH-1 Iroquois | [FGMEMBERS/UH-1](https://github.com/FGMEMBERS/UH-1) (commit 8401740) | GPL-2.0 (`COPYING`) |
| `h-r22.glb` | Robinson R22 | [FGMEMBERS/R22](https://github.com/FGMEMBERS/R22) (commit 501dcf7) | GPL-2.0 or later (licence header in `R22-set.xml` and `Models/R22.xml`) |
| `h-b407.glb` | Bell 407 | [FGMEMBERS/bell407](https://github.com/FGMEMBERS/bell407) (commit 934e469) | GPL-2.0 (`COPYING`) |
| `h-b430.glb` | Bell 430 | [FGMEMBERS/bell430](https://github.com/FGMEMBERS/bell430) (commit 3d202bd) | GPL-2.0 (`COPYING`) |
| `h-b412.glb` | Bell 412 | [FGMEMBERS/UH-1](https://github.com/FGMEMBERS/UH-1) (commit 8401740) | GPL-2.0 (`COPYING`) |
| `h-b212.glb` | Bell 212 Twin Huey | [FGMEMBERS/UH-1](https://github.com/FGMEMBERS/UH-1) (commit 8401740) | GPL-2.0 (`COPYING`) |
| `h-bo105.glb` | MBB Bo 105 | [FGMEMBERS/bo105](https://github.com/FGMEMBERS/bo105) (commit 42e171a) | GPL-2.0 (`COPYING`) |
| `h-bk117.glb` | MBB/Kawasaki BK 117 | [FGMEMBERS/BK117](https://github.com/FGMEMBERS/BK117) (commit c2411d5) | GPL-2.0 (`COPYING`) |
| `h-ec130.glb` | Airbus EC130 B4 | [FGMEMBERS/ec130](https://github.com/FGMEMBERS/ec130) (commit bde8dff) | GPL-2.0 (`COPYING`) |
| `h-ec135.glb` | Airbus H135 (EC135 P2) | [FGMEMBERS/ec135](https://github.com/FGMEMBERS/ec135) (commit 6c649b3) | GPL-2.0 (`LICENSE`) |
| `h-as365.glb` | Airbus AS365 Dauphin | [FGMEMBERS/Dauphin](https://github.com/FGMEMBERS/Dauphin) (commit 42c330b) | GPL-2.0 (`COPYING`) |
| `h-as332.glb` | Airbus AS332 Super Puma | [FGMEMBERS/AS332](https://github.com/FGMEMBERS/AS332) (commit 0e2bc46) | GPL-2.0 (`README.txt`, `as332-set.xml`) |
| `h-gazelle.glb` | Aerospatiale SA 342 Gazelle | [FGMEMBERS/Gazelle](https://github.com/FGMEMBERS/Gazelle) (commit d86b460) | GPL-2.0 (`COPYING`) |
| `h-alo2.glb` | Sud Aviation Alouette II | [FGMEMBERS/Alouette-II](https://github.com/FGMEMBERS/Alouette-II) (commit ca3a0bb) | GPL-2.0 (`COPYING`) |
| `h-alo3.glb` | Sud Aviation Alouette III | [FGMEMBERS/Alouette-III](https://github.com/FGMEMBERS/Alouette-III) (commit ecf8e08) | GPL-2.0 (`COPYING`) |
| `h-s76.glb` | Sikorsky S-76C | [FGMEMBERS/Sikorsky-76C](https://github.com/FGMEMBERS/Sikorsky-76C) (commit 32029a9) | GPL (FlightGear's FGAddon aircraft repository, which takes GPL aircraft only; no licence file of its own, see docs/ASSUMPTIONS.md, v2.74) |
| `h-s58.glb` | Sikorsky S-58 | [FGMEMBERS/Sikorsky-S58](https://github.com/FGMEMBERS/Sikorsky-S58) (commit 0eceb62) | GPL-2.0 (`COPYING`) |
| `h-ch47.glb` | Boeing CH-47 Chinook | [FGMEMBERS/ch47](https://github.com/FGMEMBERS/ch47) (commit 872e39e) | GPL (FlightGear's FGAddon aircraft repository, which takes GPL aircraft only; no licence file of its own, see docs/ASSUMPTIONS.md, v2.74) |
| `h-ch53.glb` | Sikorsky CH-53E Super Stallion | [FGMEMBERS/ch53e](https://github.com/FGMEMBERS/ch53e) (commit 494b69e) | GPL-2.0 (`COPYING`) |
| `h-ah64.glb` | Boeing AH-64 Apache | [FGMEMBERS/AH-64_Apache](https://github.com/FGMEMBERS/AH-64_Apache) (commit 5166edf) | GPL-2.0 (`COPYING`) |
| `h-mi24.glb` | Mil Mi-24 | [FGMEMBERS/Mil-Mi-24](https://github.com/FGMEMBERS/Mil-Mi-24) (commit 2f8d876) | GPL-2.0 (`COPYING`) |
| `h-ka50.glb` | Kamov Ka-50 | [FGMEMBERS/Ka-50](https://github.com/FGMEMBERS/Ka-50) (commit b537f6a) | GPL-2.0 (`COPYING`) |
| `h-oh1.glb` | Kawasaki OH-1 | [FGMEMBERS/OH-1](https://github.com/FGMEMBERS/OH-1) (commit acc24d5) | GPL-2.0 (`OH-1-set.xml`) |
| `h-md500.glb` | Hughes OH-6 Cayuse (MD 500 family) | [FGMEMBERS/OH-6](https://github.com/FGMEMBERS/OH-6) (commit 73589af) | GPL-2.0 (`COPYING`) |
| `h-v22.glb` | Bell Boeing V-22 Osprey | [FGMEMBERS/V22-Osprey](https://github.com/FGMEMBERS/V22-Osprey) (commit c7205d5) | GPL-2.0 (`COPYING`) |
| `h-tiger.glb` | Airbus Tiger | [FGMEMBERS/Tigre](https://github.com/FGMEMBERS/Tigre) (commit f001898) | GPL-2.0 (`COPYING`) |
| `h-md900.glb` | MD 902 Explorer | [FGMEMBERS/MD900](https://github.com/FGMEMBERS/MD900) (commit 1e187c1) | GPL-2.0 (`COPYING`) |

Changes made: the build reads each model's XML files, keeps only the outside of the machine (it leaves out cockpits
and instruments where they are separate parts, pilots and crew, lights and their glows, ground equipment, optional
kit such as winches, floats and searchlights, and FlightGear's painted "blurred disc" stand-ins for a turning rotor),
places every part by its offsets, picks one paint scheme, and writes one glTF 2.0 file per helicopter. Each rotor is
a separate part with its hub at the origin and its axis, its normal speed (turns a minute) and its radius stored with
it, so the atlas can turn it. Blades that FlightGear fans out by animation are placed at their angles. Six models'
main-rotor blades (UH-1, Bell 212, Mi-24, Ka-50, OH-1, Alouette II) are lengthened to the real rotor diameter, as
their bodies are to scale but their blades are drawn short. The V-22's folded blades are spread. The Bell 430's
tie-down strap is removed. The CH-53E's points closer than 3 cm are merged and its mesh lightly simplified. Then the
files are optimised with glTF-Transform (numbers quantised, pictures converted to WebP at up to 1,024 pixels).

## Business jets (v2.71)

These 6 business-jet models were converted by `tools/build-jet-models.py` (v2.71, December 2026) straight from FlightGear aircraft, each licensed under the **GNU General Public License version 2** (the same licence text as [`LICENSES/fr24-3d-models-GPL-2.0.txt`](../../../../LICENSES/fr24-3d-models-GPL-2.0.txt)); that licence, not the atlas's AGPL-3.0, applies to these files. Three come from FGMEMBERS repositories with a `COPYING` or README that says so; three come from FlightGear's own aircraft repository (FGAddon), which accepts aircraft under the GPL only (the Citation X folder carries no licence file of its own; see docs/ASSUMPTIONS.md, v2.71).

**Changes made:** the AC3D models and their XML sub-models were joined into one glTF 2.0 file; the landing gear (the atlas draws its own, to scale, on the ground only), the cockpit interior, instruments, landing-light cones, lights and effects were left out; flat shading; geometry quantized and textures re-encoded as WebP (at most 1,024 pixels). The Falcon 50's texture is its "basic" livery with every coloured marking removed (plain white). Shapes and the other models' default paint are otherwise unchanged.

| File | Business jet | Author(s) | Source |
|---|---|---|---|
| `j-g550.glb` | Gulfstream G550 | xsaint | [FGMEMBERS/GulfstreamG550](https://github.com/FGMEMBERS/GulfstreamG550) (commit f9d8999) |
| `j-cl650.glb` | Bombardier Challenger 650 | Ryan Miller, Henning S., D-ECHO | [FGMEMBERS/Challenger650](https://github.com/FGMEMBERS/Challenger650) (commit 42da7da) |
| `j-fa50.glb` | Dassault Falcon 50 | Emmanuel Baranger (livery sheet modified by Gary Brown) | [FGMEMBERS/Falcon-50](https://github.com/FGMEMBERS/Falcon-50) (commit 6f8fa21) |
| `j-pc24.glb` | Pilatus PC-24 | Emmanuel Baranger | [FGAddon, Aircraft/Pilatus-PC-24](https://sourceforge.net/p/flightgear/fgaddon/HEAD/tree/trunk/Aircraft/Pilatus-PC-24/) (December 2026) |
| `j-phenom.glb` | Embraer Phenom 100 | Emmanuel Baranger | [FGAddon, Aircraft/Embraer-Phenom-100](https://sourceforge.net/p/flightgear/fgaddon/HEAD/tree/trunk/Aircraft/Embraer-Phenom-100/) (December 2026) |
| `j-c750.glb` | Cessna Citation X | Syd Adams | [FGAddon, Aircraft/CitationX](https://sourceforge.net/p/flightgear/fgaddon/HEAD/tree/trunk/Aircraft/CitationX/) (December 2026) |

## More aircraft (v2.74)

105 more aeroplanes, converted from FlightGear aircraft (AC3D models) to glTF by `tools/build-more-aircraft.py`, then optimised with glTF-Transform (quantised geometry, WebP textures of at most 1024 pixels). Each file names its source and licence in its own `asset.copyright`. All are GNU General Public License version 2 (GPL-2.0), the licence of each repository.

| file | aircraft | source repository (commit) | licence |
|---|---|---|---|
| `p-a10.glb` | Fairchild Republic A-10 Thunderbolt II | https://github.com/FGMEMBERS/A-10 (`89a5e6f5f23dcc68d35b030b946d8406cb412dc3`) | GPL-2.0 |
| `p-a124.glb` | Antonov An-124 Ruslan | https://github.com/FGMEMBERS/An-124 (`4633cc1c2a414598c498c7d0bd89d2b3047d539e`) | GPL-2.0 |
| `p-a306.glb` | Airbus A300-600 | https://github.com/FGMEMBERS/A300-600 (`ddcb7ecbecf8f46bdf2b7a36ed5c31396f106dc0`) | GPL-2.0 |
| `p-a310.glb` | Airbus A310 | https://github.com/FGMEMBERS/A310 (`33700b4580f17601e4c436d31bf531bc7ec2e6d4`) | GPL-2.0 |
| `p-a4.glb` | Douglas A-4 Skyhawk | https://github.com/FGMEMBERS/a4 (`b98c23fcdf2218b6e3eb44314342fbf0381ca311`) | GPL-2.0 |
| `p-a400.glb` | Airbus A400M Atlas | https://github.com/FGMEMBERS/A400M (`9afb7547648050c551df09152f5b2d113613a8c5`) | GPL-2.0 |
| `p-aest.glb` | Piper Aerostar 700 | https://github.com/FGMEMBERS/Aerostar-700 (`3b5d35e0cb6cf7fa81804ff40642f396ad2664f9`) | GPL-2.0 |
| `p-ajet.glb` | Dassault/Dornier Alpha Jet | https://github.com/FGMEMBERS/Alphajet (`e0862454d94a4f859edf82f5f587785eb2e9e029`) | GPL-2.0 |
| `p-an12.glb` | Antonov An-12 | https://github.com/FGMEMBERS/Antonov-An-12 (`8926b7deb83750572833b11b9c7c629306851b58`) | GPL-2.0 |
| `p-an2.glb` | Antonov An-2 | https://github.com/FGMEMBERS/an2 (`f82fcc3082d79268d0dd5979ded473f8a78f260b`) | GPL-2.0 |
| `p-b1.glb` | Rockwell B-1B Lancer | https://github.com/FGMEMBERS/B-1B (`b3c3292579cfd5c8831fe9fc15c5c20e9df34085`) | GPL-2.0 |
| `p-b190.glb` | Beechcraft 1900D | https://github.com/FGMEMBERS/B1900D (`677e8b6c16da64905823757dd57f98f497ea9b37`) | GPL-2.0 |
| `p-b2.glb` | Northrop B-2 Spirit | https://github.com/FGMEMBERS/B-2 (`7c82ca7f00efab7988b43fad49c4bc2bf71d3ada`) | GPL-2.0 |
| `p-b350.glb` | Beechcraft King Air 350 | https://github.com/FGMEMBERS/KingAir-350 (`e13255f4c965b033b0d85dfe48490d942bd07f7c`) | GPL-2.0 |
| `p-b52.glb` | Boeing B-52 Stratofortress | https://github.com/FGMEMBERS/B-52F (`344df48dcb8231742615ef5f17bfb5a24b06f9cf`) | GPL-2.0 |
| `p-b703.glb` | Boeing 707-320C | https://github.com/FGMEMBERS/707-320 (`c5e583dac2c918ac65117af6a9094ea2fe603abe`) | GPL-2.0 |
| `p-b717.glb` | Boeing 717-200 | https://github.com/FGMEMBERS/717 (`5232761c52ca3673b055ecbdd0474c1bcb466e42`) | GPL-2.0 |
| `p-b722.glb` | Boeing 727-200 | https://github.com/FGMEMBERS/727-230 (`ba983e8ef20ec363bd7d56c6fbc9aa24ea329375`) | GPL-2.0 |
| `p-b732.glb` | Boeing 737-200 | https://github.com/FGMEMBERS/737-200 (`fe8e7bf298520df997a2288a93a2e06d0876c313`) | GPL-2.0 |
| `p-b733.glb` | Boeing 737-300 | https://github.com/FGMEMBERS/737-300 (`832d6691a7b210afd4b90ac046e838a1bade2e1f`) | GPL-2.0 |
| `p-b735.glb` | Boeing 737-500 | https://github.com/FGMEMBERS/737-500 (`295beeb9107265ca6c956ed31f6671cc6544b0d5`) | GPL-2.0 |
| `p-b74s.glb` | Boeing 747SP | https://github.com/FGMEMBERS/747SP (`a215d642f6cc28cc7677ec0395386155e9a995cf`) | GPL-2.0 |
| `p-be20.glb` | Beechcraft King Air | https://github.com/FGMEMBERS/Beechcraft-King-Air (`c97350b25423e6881262d4c10f999b4085736e4b`) | GPL-2.0 |
| `p-bn2.glb` | Britten-Norman BN-2 Islander | https://github.com/FGMEMBERS/BN-2 (`7041aa58ab2d001f670442df28e178b4b6be1538`) | GPL-2.0 |
| `p-c130.glb` | Lockheed C-130 Hercules | https://github.com/FGMEMBERS/C130 (`bbacb7a22c59932e19f4074e4b21232a0f53e727`) | GPL-2.0 |
| `p-c152.glb` | Cessna 152 | https://github.com/FGMEMBERS/c152 (`b8286b92050c4b77050ea262f6d2dedcc587b219`) | GPL-2.0 |
| `p-c160.glb` | Transall C-160 | https://github.com/FGMEMBERS/C-160-Transall (`c4ef6d11cf9c2e6083f8aadf11c113330bd155eb`) | GPL-2.0 |
| `p-c17.glb` | Boeing C-17 Globemaster III | https://github.com/FGMEMBERS/C-17 (`c5e85f7b510b0a0f123554336b5539aa020faee2`) | GPL-2.0 |
| `p-c172.glb` | Cessna 172P Skyhawk | https://github.com/c172p-team/c172p (`66ae50bd092ab2487caea3f53fbee7640920cdb9`) | GPL-2.0 |
| `p-c182.glb` | Cessna 182S Skylane | https://github.com/FGMEMBERS/c182s (`ef35ae89b422b4f78c0f6125035681b0eb41dd3c`) | GPL-2.0 |
| `p-c2.glb` | Grumman C-2A Greyhound | https://github.com/FGMEMBERS/C-2A (`60124379374c1b2ff7ee4c525f775d456acc94f7`) | GPL-2.0 |
| `p-c208.glb` | Cessna 208 Caravan | https://github.com/FGMEMBERS/Cessna-208-Caravan (`bef8825540ff63fae760993211243e08493d9544`) | GPL-2.0 |
| `p-c337.glb` | Cessna 337 Skymaster | https://github.com/FGMEMBERS/Cessna337 (`893e5a04f90c12ba631e87f748e1a4c9bfa49d5f`) | GPL-2.0 |
| `p-c421.glb` | Cessna 421 Golden Eagle | https://github.com/FGMEMBERS/Cessna-421-Golden-Eagle (`7ed263927c6536e34910c48defdea6e7026e0452`) | GPL-2.0 |
| `p-c5.glb` | Lockheed C-5 Galaxy | https://github.com/FGMEMBERS/C-5 (`33ec1e31edba664cabd01b759be07501206ad0f4`) | GPL-2.0 |
| `p-cat.glb` | Consolidated PBY-5A Catalina | https://github.com/FGMEMBERS/PBY-Catalina (`aaca79a83c9feadc8f52de497d64876636889b9e`) | GPL-2.0 |
| `p-cl2t.glb` | Canadair CL-415 | https://github.com/FGMEMBERS/Bombardier-415 (`0ecb1a95d5a3c02c6196f3eeb2a9341988067e34`) | GPL-2.0 |
| `p-cons.glb` | Lockheed L-1049 Super Constellation | https://github.com/FGMEMBERS/Lockheed1049h (`6a990b3f99b3764d6c1323689fb6618313ac4fab`) | GPL-2.0 |
| `p-cp10.glb` | Mudry CAP 10 | https://github.com/FGMEMBERS/Cap10B (`23b9e3c9f5c1c86289c1b172b63b34fdcedc8dad`) | GPL-2.0 |
| `p-crj2.glb` | Bombardier CRJ200 | https://github.com/FGMEMBERS/CRJ200 (`4ae57306711bb54757b7c0767b53edc2b5e6bc46`) | GPL-2.0 |
| `p-d228.glb` | Dornier 228 | https://github.com/FGMEMBERS/Do-228 (`502b22e1c55ea28d9668e088fea25fbabf6171fc`) | GPL-2.0 |
| `p-d328.glb` | Dornier 328 | https://github.com/FGMEMBERS/Do328 (`852026b6b0f113c3636260e520e228c799892bcb`) | GPL-2.0 |
| `p-da40.glb` | Diamond DA40 | https://github.com/FGMEMBERS/Diamond-DA40 (`1b1223fde49dfcc19ef81f65d039e10d56bd4689`) | GPL-2.0 |
| `p-da42.glb` | Diamond DA42 Twin Star | https://github.com/FGMEMBERS/Diamond-DA42 (`e698a26d51e71b20f34548879bea080156454b99`) | GPL-2.0 |
| `p-dc10.glb` | McDonnell Douglas DC-10-30 | https://github.com/FGMEMBERS/DC-10-30 (`ed4c5ee72c5b9d51efef510f876ab5786b731cb5`) | GPL-2.0 |
| `p-dc3.glb` | Douglas DC-3 | https://github.com/FGMEMBERS/Douglas-DC3 (`ba1072891af6a16066578f11c880ce115cff07d0`) | GPL-2.0 |
| `p-dc6.glb` | Douglas DC-6B | https://github.com/FGMEMBERS/DC6 (`93b85a97efa5274cca16849c72aea5367e309ca2`) | GPL-2.0 |
| `p-dh8c.glb` | De Havilland Canada Dash 8-300 | https://github.com/FGMEMBERS/DHC8 (`37ed47c80200d7879ebcd11a3139abbb026d8498`) | GPL-2.0 |
| `p-dhc1.glb` | De Havilland Canada DHC-1 Chipmunk | https://github.com/FGMEMBERS/dhc1 (`f507260d6d5f260c938ea930e7e3cbc19bcfa9b6`) | GPL-2.0 |
| `p-dhc2.glb` | De Havilland Canada DHC-2 Beaver | https://github.com/FGMEMBERS/dhc2 (`440dfacd2e01bbaa87f6f9459d2443566e8a91cd`) | GPL-2.0 |
| `p-dhc3.glb` | De Havilland Canada DHC-3 Otter | https://github.com/FGMEMBERS/dhc3 (`55f740eae78e192e3ed95aa9bb2477cbba74ada7`) | GPL-2.0 |
| `p-dhc4.glb` | De Havilland Canada DHC-4 Caribou | https://github.com/FGMEMBERS/dhc4 (`4b03db5e6e99459b6a98e5a55656214f12f72170`) | GPL-2.0 |
| `p-dhc6.glb` | De Havilland Canada DHC-6 Twin Otter | https://github.com/FGMEMBERS/dhc6 (`ed826b950acfe9aed737808f24ddb26a4f9a8c78`) | GPL-2.0 |
| `p-dr40.glb` | Robin DR400 | https://github.com/FGMEMBERS/DR400 (`0e6a9d2a576b5ec8001971e00f9e94dfa42af505`) | GPL-2.0 |
| `p-dv20.glb` | Diamond DA20 Katana | https://github.com/FGMEMBERS/Katana (`fbdbfb8f3a5fb9d812be79d91e78ed6333f46ee6`) | GPL-2.0 |
| `p-e145.glb` | Embraer ERJ 145 | https://github.com/FGMEMBERS/Embraer-ERJ-145 (`6bb8e16db9772e5b9a6012de7c955e064c6550e1`) | GPL-2.0 |
| `p-e2.glb` | Grumman E-2C Hawkeye | https://github.com/FGMEMBERS/E-2C (`99d023a66de39ea1c04e862646851c3c7ca0b9be`) | GPL-2.0 |
| `p-e3.glb` | Boeing E-3 Sentry | https://github.com/FGMEMBERS/E3B (`cce46d4f6505bde34c63cbf3f537f1341d18c3dd`) | GPL-2.0 |
| `p-eufb.glb` | Eurofighter Typhoon | https://github.com/FGMEMBERS/EF2000 (`2dfebe9614fe186e99d3c213139b42c224de4fa8`) | GPL-2.0 |
| `p-f100.glb` | Fokker 100 | https://github.com/FGMEMBERS/fokker100 (`f302c725ef7c29946b882f727c6234434011cb50`) | GPL-2.0 |
| `p-f14.glb` | Grumman F-14 Tomcat | https://github.com/FGMEMBERS/F-14B (`685f1efa4a8bd35eb1e85ec7d2255ef03e85cfb4`) | GPL-2.0 |
| `p-f15.glb` | McDonnell Douglas F-15C Eagle | https://github.com/FGMEMBERS/F-15 (`ec74a747b5aac8b0f80d194b604d51c915168afd`) | GPL-2.0 |
| `p-f16.glb` | General Dynamics F-16 Fighting Falcon | https://github.com/FGMEMBERS/f16 (`01f1d26b728ab328a47a42a09e866223b3d62758`) | GPL-2.0 |
| `p-f18.glb` | McDonnell Douglas F/A-18 Hornet | https://github.com/FGMEMBERS/f18 (`d4b736d4d990c83fe98598278bfc3db6d34af720`) | GPL-2.0 |
| `p-f22.glb` | Lockheed Martin F-22 Raptor | https://github.com/FGMEMBERS/F-22 (`da046fba441d9fb513b981905bcee80fd61e6706`) | GPL-2.0 |
| `p-f35.glb` | Lockheed Martin F-35B Lightning II | https://github.com/FGMEMBERS/F-35B (`2726b3bdf3c7c54ea09a5d4a248e86a739604ca7`) | GPL-2.0 |
| `p-g115.glb` | Grob G 115 | https://github.com/FGMEMBERS/Grob-G115 (`cfb733084c81e725c2865f7cc8acb4eeab795a79`) | GPL-2.0 |
| `p-hawk.glb` | BAE Systems Hawk T2 | https://github.com/FGMEMBERS/BAe-Hawk (`ae03ac7038d5970ae0abba2b5719da5b1fe1656a`) | GPL-2.0 |
| `p-il76.glb` | Ilyushin Il-76 | https://github.com/FGMEMBERS/Il-76 (`9fb7222c86bcfdaa39bb9c258c47b9be14b4dd26`) | GPL-2.0 |
| `p-j3.glb` | Piper J-3 Cub | https://github.com/FGMEMBERS/J3Cub (`5eb867236222cd1c143af580c02fcc4398f410ba`) | GPL-2.0 |
| `p-k35r.glb` | Boeing KC-135 Stratotanker | https://github.com/FGMEMBERS/KC135 (`a5ce4e384158e88820ede7d55838044cbf74f7f6`) | GPL-2.0 |
| `p-l101.glb` | Lockheed L-1011 TriStar | https://github.com/FGMEMBERS/L1011 (`1c81ca158e04c7cd1ae104bbaec35bf42233fe6e`) | GPL-2.0 |
| `p-l159.glb` | Aero L-159 ALCA | https://github.com/FGMEMBERS/L-159 (`715db8c58d83e4901c70e681ea728f92ad211f8e`) | GPL-2.0 |
| `p-l39.glb` | Aero L-39 Albatros | https://github.com/FGMEMBERS/L39 (`db4e20d88a78b3af2c8fb01f3078efb1220a6364`) | GPL-2.0 |
| `p-l410.glb` | Let L-410 Turbolet | https://github.com/FGMEMBERS/Let-L410 (`dc653f62189fc43c37a8bd3736690df97b35097b`) | GPL-2.0 |
| `p-md11.glb` | McDonnell Douglas MD-11 | https://github.com/FGMEMBERS/MD-11 (`63ba452c1f001d283babeb9887446290a40609d8`) | GPL-2.0 |
| `p-mg21.glb` | Mikoyan-Gurevich MiG-21bis | https://github.com/FGMEMBERS/MiG-21bis (`e311484c897339337c464f9f0cacd458ade68962`) | GPL-2.0 |
| `p-mg29.glb` | Mikoyan MiG-29 | https://github.com/FGMEMBERS/MiG-29 (`646e9f9d6b958773e69cbde74602642c91fcfcaf`) | GPL-2.0 |
| `p-mir2.glb` | Dassault Mirage 2000-5 | https://github.com/FGMEMBERS/Mirage-2000 (`abecc6ebce2b15dcd96b611884ab68b612a566b4`) | GPL-2.0 |
| `p-p06t.glb` | Tecnam P2006T | https://github.com/FGMEMBERS/Tecnam-P2006T (`6cfddb684fdb2cce6f57a01e13f58a76f9aff27d`) | GPL-2.0 |
| `p-p92.glb` | Tecnam P92 Echo | https://github.com/FGMEMBERS/Tecnam-P92 (`cd9557ce56543aedc79098882a78e8cca106bf62`) | GPL-2.0 |
| `p-pa22.glb` | Piper PA-22 Tri-Pacer | https://github.com/FGMEMBERS/pa22 (`c60a48bed21167e27c927a4e1375d58d9f48926b`) | GPL-2.0 |
| `p-pa24.glb` | Piper PA-24 Comanche | https://github.com/FGMEMBERS/pa24-250 (`402a20d45e407a5bfabc11e16a01e2c6124b53ab`) | GPL-2.0 |
| `p-pa34.glb` | Piper PA-34 Seneca II | https://github.com/FGMEMBERS/SenecaII (`dd6b839bc9c7f559c0c156db1c963546c2035da2`) | GPL-2.0 |
| `p-pc12.glb` | Pilatus PC-12 | https://github.com/FGMEMBERS/PC-12 (`f53d372adc5d1d78e4f13a41586f4955588e4a02`) | GPL-2.0 |
| `p-pc21.glb` | Pilatus PC-21 | https://github.com/FGMEMBERS/PC-21 (`bffe975944451b3e732c0e32962837b1aa2b592b`) | GPL-2.0 |
| `p-pc6.glb` | Pilatus PC-6 Porter | https://github.com/FGMEMBERS/PC-6 (`e4b5776dde5b041171fb5a5ab641e92edc81ec7f`) | GPL-2.0 |
| `p-pc7.glb` | Pilatus PC-7 | https://github.com/FGMEMBERS/pc7 (`6b4d4f418cd2e6604036e7c2cec048db779ec644`) | GPL-2.0 |
| `p-pts1.glb` | Pitts S-1 Special | https://github.com/FGMEMBERS/PittsS1C (`299db7cc25acf8e430a4540b7f4507ddb065a233`) | GPL-2.0 |
| `p-s210.glb` | Sud Aviation Caravelle | https://github.com/FGMEMBERS/Caravelle (`aeb2c6c942fa99209c3b6af77ed2f0bc23e1561b`) | GPL-2.0 |
| `p-sb37.glb` | Saab 37 Viggen | https://github.com/FGMEMBERS/JA37 (`29bd9e51475df2120697acc3b9c3657a43992518`) | GPL-2.0 |
| `p-sb39.glb` | Saab JAS 39 Gripen | https://github.com/FGMEMBERS/JAS39-Gripen (`cd4cd2f42a8d8495abccaedaffca080b5b3d476c`) | GPL-2.0 |
| `p-sc7.glb` | Short SC.7 Skyvan | https://github.com/FGMEMBERS/Skyvan (`48716b45adec5ff24b1bced59d460c88f6d6c25c`) | GPL-2.0 |
| `p-sr22.glb` | Cirrus SR22 | https://github.com/FGMEMBERS/Cirrus-SR22 (`08eb5bfde7b59b5a4e0659b2594d2184d914737e`) | GPL-2.0 |
| `p-st75.glb` | Boeing Stearman | https://github.com/FGMEMBERS/Stearman (`db57b5b2c33eac5463c1b0ace6804ea1c265e306`) | GPL-2.0 |
| `p-su27.glb` | Sukhoi Su-27 | https://github.com/FGMEMBERS/Su-27 (`a9c4863886a5835dfa4406698dd4557fbf72a3aa`) | GPL-2.0 |
| `p-t134.glb` | Tupolev Tu-134 | https://github.com/FGMEMBERS/Tu-134 (`89c70241bacbcffd8ed4a488c669571b2d07a102`) | GPL-2.0 |
| `p-t154.glb` | Tupolev Tu-154B | https://github.com/FGMEMBERS/tu154b (`5a44bbfbf999a13f2272b8579dd2b711122476b8`) | GPL-2.0 |
| `p-t38.glb` | Northrop T-38 Talon | https://github.com/FGMEMBERS/T38 (`22ef0585687a963b6635d7881e827ef89cc94a4b`) | GPL-2.0 |
| `p-t6.glb` | Beechcraft T-6 Texan II | https://github.com/FGMEMBERS/T-6 (`15837eeccf087353a1636992ded82585f87d5dbb`) | GPL-2.0 |
| `p-tor.glb` | Panavia Tornado | https://github.com/FGMEMBERS/Tornado (`11c8cca2bc18f8be62f6a02d59b2ad6aef77ebc2`) | GPL-2.0 |
| `p-tu95.glb` | Tupolev Tu-95 | https://github.com/FGMEMBERS/TU-95 (`e8a7e6d1282ae591def2657e5aae9b90ba014f82`) | GPL-2.0 |
| `p-yk18.glb` | Yakovlev Yak-18T | https://github.com/FGMEMBERS/Yak-18T (`f618387dc1cc978a0ee2f835c4047834ec3761d8`) | GPL-2.0 |
| `p-ys11.glb` | NAMC YS-11 | https://github.com/FGMEMBERS/YS-11 (`7924e018b2872bbc90e3954fbec05a6a3d412c7a`) | GPL-2.0 |
| `p-z50.glb` | Zlin Z-50 | https://github.com/FGMEMBERS/Zlin-50lx (`d93046ce7ae65d8ce4fd2cbce1f87be79597c5b3`) | GPL-2.0 |

### Changes made

- **Left out**: cockpit interiors, crew and pilots, passengers, weapons, drop tanks and pylons for weapons, effects (lights, smoke, exhaust, propeller discs), and FlightGear logos. Engine pylons, cockpit glass and doors were kept where a general rule would have hidden them (707, E-3, C-5, MD-11, 717, 737-300/-500, CRJ200, E-2 rotodome, B-2 glass, PA-34 cabin door).
- **Landing gear**: 80 models keep their own gear, posed down (where it retracts on the real aeroplane it is a separate part, which the atlas hides in the In flight view; the cabin doors of the DC-3, Yak-18T, P2006T and King Air 350 and the MiG-29's intake louvres are kept with the airframe); 25 airliners whose gear was animated in a way that could not be posed cleanly have it left out, and the atlas adds simple gear under them.
- **Liveries**: the plainest livery each repository offers, debranded (logos and registrations painted over) where only an operator's livery exists. The BN-2 uses its plain default (not the Army Air Corps scheme); the F-14 a US Navy squadron scheme (not NASA); the Hawk a Royal Air Force 100 Squadron black scheme (not the display-team flag scheme). Military types keep their national markings. The Zlin Z-50 keeps its display-team colours and the CL-415 its Sécurité Civile colours (no plainer livery exists); the Yak-18T's Aeroflot name and badge and the registrations of the Cessna 337, PA-34 and YS-11 are painted out (v2.75).
- **Colours**: the untextured An-2 and Dash 8 had garish placeholder colours (lime green, purple, yellow glass); these were replaced with plain olive, dark grey and dark glass.
- **Attitude**: tail-draggers are turned nose up about their main wheels until the tail wheel touches (7.9 to 12.1 degrees; the atlas turns them back level in the In flight view); 20 nose-wheel aeroplanes whose legs are drawn at different extensions are tilted (0.3 to 5.1 degrees) so all wheels touch.
