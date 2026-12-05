# Global Intelligence Atlas live-data

Machine-written snapshots for https://normansrule.github.io/global-intelligence-atlas/app/ — rebuilt every ~4 minutes by `.github/workflows/live.yml` on the main branch. Nothing here is edited by hand; each run replaces the whole branch.

Last run: 2026-12-05T22:21:17.753Z

- **flights**: ok — 9136 aircraft from OpenSky Network (worldwide, API client), 6681 with a known type, 710 KB
- **gdacs**: ok — 100 events
- **launches**: ok — upcoming + previous
- **tle**: ok — stations, visual, weather, gps-ops, geo, starlink
- **news**: ok — disaster 4, conflict 28, climate 0 places via event export
- **fires**: ok — 36715 hotspots from VIIRS NOAA-20 (FIRMS area API), 1178 KB
- **spread**: ok — 150 fires from 326109 hotspots (VIIRS NOAA-20, global 7 days), 1124 KB
- **ships**: ok — 10823 vessels (4039 reports in 60 s), 702 KB
- **air**: failed — ENOENT: no such file or directory, open '/home/runner/work/global-intelligence-atlas/global-intelligence-atlas/site/app/data/cities.json'
- **nws**: ok — 171 of 576 alerts with an outline
- **lightning**: ok — 50 KB image for 2026-12-05T22:00:00.000Z
- **nhc**: ok — 0 active storms, 0 with a cone
- **perimeters**: ok — 33 fire outlines, 205 KB
- **airspace**: ok — 569 prohibited and restricted areas, 306 KB
- **gnss**: ok — 187 cells from 2429 aircraft in 18 regions, 5 with poor GPS

Data: OpenSky Network / airplanes.live / adsb.lol (flights), NASA FIRMS (fire hotspots), AISStream (ships), The Space Devs (launches), GDACS (disaster alerts), CelesTrak (orbits), The GDELT Project (news), Open-Meteo / CAMS (air quality), US National Weather Service (weather warnings), NOAA nowCOAST (lightning density), NHC (hurricane forecasts), NIFC WFIGS (fire perimeters), FAA (special use airspace), adsb.lol (GPS integrity). See docs/REFERENCES.md on main for licences.
