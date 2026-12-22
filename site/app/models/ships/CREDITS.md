# Ship models: credits and licences

The detailed 3D ships in this folder come from FlightGear's base data package, fgdata
(https://gitlab.com/flightgear/fgdata, branch `next`, commit `6da063069809cb53f2674fa309fbf38e8aeeea54`, downloaded with
the GitLab API as `Models/Maritime` and `Models/Geometry` archives). `tools/build-ship-models.py` converts them.

fgdata's README says: "The FlightGear base package is licensed under the GNU GPL. For more information, see the
[license](LICENSE.md)." Its LICENSE.md is the GNU General Public License, version 2. Four of the models were converted
by FlightGear from the Naval Postgraduate School's SAVAGE archive (https://savage.nps.edu/Savage/), and the
`readme.savage` files next to them carry the SAVAGE notice, quoted in full at the end of this file.

| File | What it is | Source (fgdata, commit `6da06306`) | Author, where stated | Licence |
| --- | --- | --- | --- | --- |
| `carrier-nimitz.glb` | Nimitz-class aircraft carrier, USS Harry S. Truman (CVN-75), with four aircraft parked on deck | `Models/Geometry/Nimitz/truman.ac`, `truman-parks-and-objects.ac` (the FA-18 and A-6 deck park only) and their textures | Vivian Meazza, Alexis Bory, Michael Habarta (`truman.xml`); "based on the work of user karla, who gave permission to use it for FG"; streamlined by Thorsten Renk, 2017 | GNU GPL (fgdata; its LICENSE.md is the version 2 text) |
| `cruiser-ticonderoga.glb` | Ticonderoga-class guided-missile cruiser, USS Lake Champlain (CG-57) | `Models/Maritime/Military/CG-57-high-detail/CG-57.ac` and textures | Not named in fgdata (history before 2015 not kept) | GNU GPL (fgdata; its LICENSE.md is the version 2 text) |
| `frigate-perry.glb` | Oliver Hazard Perry-class frigate, FFG-7 | `Models/Maritime/Military/OliverPerryFFG.ac`, `OliverPerryFFG.png` | Alexis Bory ("Model: Alexis Bory, released under GPL license", `Military/README`); `readme.savage` also lists an `OliverPerryFFG.ac` among the SAVAGE conversions | GNU GPL (fgdata; version 2 text), stated as GPL in `Military/README`; SAVAGE notice also kept |
| `lpd-sanantonio.glb` | San Antonio-class amphibious transport dock, USS San Antonio (LPD-17) | `Models/Maritime/Military/LPD17.ac`, `lpd17_1.png`, `lpd17_2.png` | Naval Postgraduate School SAVAGE project, converted by FlightGear (`Military/readme.savage`); no person named | SAVAGE three-clause BSD notice; GNU GPL (fgdata; version 2 text) |
| `sail-sloop.glb` | Cruising sloop of about 11 m under mainsail and jib | `Models/Maritime/Civilian/SailBoatUnderSail.ac` and texture | Naval Postgraduate School SAVAGE project, converted by FlightGear (`Civilian/readme.savage`) | SAVAGE three-clause BSD notice; GNU GPL (fgdata; version 2 text) |
| `cruise-generic.glb` | Generic cruise ship of about 215 m (a 1990s design) | `Models/Maritime/Civilian/CruiseShip.ac`, `MAPTEST.png` | Naval Postgraduate School SAVAGE project, converted by FlightGear (`Civilian/readme.savage`) | SAVAGE three-clause BSD notice; GNU GPL (fgdata; version 2 text) |
| `trawler-large.glb` | Large stern trawler of about 70 m | `Models/Maritime/Civilian/LargeTrawler.ac`, `L_TRAWL.png` | Naval Postgraduate School SAVAGE project, converted by FlightGear (`Civilian/readme.savage`) | SAVAGE three-clause BSD notice; GNU GPL (fgdata; version 2 text) |

## Changes made

- Converted from AC3D to glTF 2.0 by `tools/build-ship-models.py`: turned into one frame (+X to the bow, +Y up, +Z to
  starboard, metres, the origin amidships at the waterline), smooth normals worked out as AC3D does, the sloop
  brought to its 11.4 m length.
- Left out everything that is not the vessel: wakes and bow waves, smoke and steam, light cones, landing aids, flags,
  crew figures and collision shapes; on the carrier, every parked aircraft but two FA-18s and two A-6s.
- `carrier-nimitz.glb`: also left out FlightGear's flat lime "walk" surfaces (`hangar-walk`, `deck-walk`, `PriFly-walk`,
  `Bridge-walk`, lines and markers in that one colour), helpers for walking about the ship in the simulator.
- `cruiser-ticonderoga.glb`: simplified from 180,059 to 102,117 triangles (`--simplify-error 0.0004`) to stay under 4 MB.
- `cruise-generic.glb`: the texture is changed so that the stand-in carries no real company's markings. A holiday
  company's sun emblem on the funnel is painted out (the funnel is now plain white with a black top) and the company's
  name amidships on the hull is painted out in white.
- Optimised with glTF-Transform 4 (`optimize --compress quantize --texture-compress webp --texture-size 1024`), then
  normals stored as signed bytes and texture coordinates as 16-bit numbers (`--pack`). No Draco or meshopt.
- The app scales each model to the length the ship broadcasts and, by no more than 15% narrower or 20% wider, to its
  broadcast beam, and says on screen that it is a stand-in, not that exact ship.

The changed files are distributed under the same terms as their sources. The sources are in fgdata at the commit above.

## The SAVAGE notice (`Models/Maritime/Civilian/readme.savage` and `Models/Maritime/Military/readme.savage`)

> Copyright (c) 1995-2007 held by the author(s).  All rights reserved.
>
> Redistribution and use in source and binary forms, with or without
> modification, are permitted provided that the following conditions
> are met:
>
>     * Redistributions of source code must retain the above copyright
>       notice, this list of conditions and the following disclaimer.
>     * Redistributions in binary form must reproduce the above copyright
>       notice, this list of conditions and the following disclaimer
>       in the documentation and/or other materials provided with the
>       distribution.
>     * Neither the names of the Naval Postgraduate School (NPS)
>       Modeling Virtual Environments and Simulation (MOVES) Institute
>       (http://www.nps.edu and http://www.MovesInstitute.org)
>       nor the names of its contributors may be used to endorse or
>       promote products derived from this software without specific
>       prior written permission.
>
> THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
> "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
> LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS
> FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE
> COPYRIGHT OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT,
> INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING,
> BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES;
> LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
> CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT
> LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN
> ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE
> POSSIBILITY OF SUCH DAMAGE.
