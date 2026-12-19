# Global Intelligence Atlas live-data

Machine-written snapshots for https://normansrule.github.io/global-intelligence-atlas/app/ — rebuilt every ~4 minutes by `.github/workflows/live.yml` on the main branch. Nothing here is edited by hand; each run replaces the whole branch.

Last run: 2026-12-19T14:00:21.208Z

- **flights**: ok — 10209 aircraft from OpenSky Network (worldwide, API client), 8708 with a known type, 797 KB
- **gdacs**: failed — fetch failed
- **launches**: ok — upcoming + previous
- **tle**: failed — CelesTrak answered for no group (the previous orbits are kept)
- **news**: failed — GDELT unreachable
- **fires**: ok — 14393 hotspots from VIIRS NOAA-20 (FIRMS area API), 458 KB
- **spread**: ok — 150 fires from 400616 hotspots (VIIRS NOAA-20, global 7 days), 1332 KB
- **neo**: ok — 78 close approaches, 78 orbits (3 new), 17 KB
- **exoplanets**: ok — 6488 planets, 929 KB
- **ships**: ok — 11602 vessels (5268 reports in 60 s), 754 KB
- **air**: failed — ENOENT: no such file or directory, open '/home/runner/work/global-intelligence-atlas/global-intelligence-atlas/site/app/data/cities.json'
- **nws**: ok — 466 of 614 alerts with an outline
- **lightning**: ok — 43 KB image for 2026-12-19T13:45:00.000Z
- **nhc**: ok — 0 active storms, 0 with a cone
- **perimeters**: ok — 32 fire outlines, 134 KB
- **airspace**: ok — 569 prohibited and restricted areas, 306 KB
- **gnss**: ok — 346 cells from 4594 aircraft in 20 regions, 35 with poor GPS

Data: OpenSky Network / airplanes.live / adsb.lol (flights), NASA FIRMS (fire hotspots), AISStream (ships), The Space Devs (launches), GDACS (disaster alerts), CelesTrak (orbits), The GDELT Project (news), Open-Meteo / CAMS (air quality), US National Weather Service (weather warnings), NOAA nowCOAST (lightning density), NHC (hurricane forecasts), NIFC WFIGS (fire perimeters), FAA (special use airspace), adsb.lol (GPS integrity). See docs/REFERENCES.md on main for licences.
