# Global Intelligence Atlas live-data

Machine-written snapshots for https://normansrule.github.io/global-intelligence-atlas/app/ — rebuilt every ~4 minutes by `.github/workflows/live.yml` on the main branch. Nothing here is edited by hand; each run replaces the whole branch.

Last run: 2026-12-12T12:40:19.838Z

- **flights**: ok — 8025 aircraft from OpenSky Network (worldwide, API client), 6945 with a known type, 626 KB
- **gdacs**: ok — 100 events
- **launches**: ok — upcoming + previous
- **tle**: ok — stations, visual, weather, gps-ops, geo, starlink
- **news**: ok — top 189, conflict 26, climate 1 places via event export
- **fires**: ok — 12708 hotspots from VIIRS NOAA-20 (FIRMS area API), 413 KB
- **spread**: ok — 150 fires from 331523 hotspots (VIIRS NOAA-20, global 7 days), 1165 KB
- **ships**: ok — 10311 vessels (4413 reports in 60 s), 670 KB
- **air**: failed — ENOENT: no such file or directory, open '/home/runner/work/global-intelligence-atlas/global-intelligence-atlas/site/app/data/cities.json'
- **nws**: ok — 519 of 704 alerts with an outline
- **lightning**: ok — 43 KB image for 2026-12-12T12:30:00.000Z
- **nhc**: ok — 0 active storms, 0 with a cone
- **perimeters**: ok — 45 fire outlines, 200 KB
- **airspace**: ok — 569 prohibited and restricted areas, 306 KB
- **gnss**: ok — 316 cells from 4275 aircraft in 19 regions, 40 with poor GPS

Data: OpenSky Network / airplanes.live / adsb.lol (flights), NASA FIRMS (fire hotspots), AISStream (ships), The Space Devs (launches), GDACS (disaster alerts), CelesTrak (orbits), The GDELT Project (news), Open-Meteo / CAMS (air quality), US National Weather Service (weather warnings), NOAA nowCOAST (lightning density), NHC (hurricane forecasts), NIFC WFIGS (fire perimeters), FAA (special use airspace), adsb.lol (GPS integrity). See docs/REFERENCES.md on main for licences.
