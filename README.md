# Global Intelligence Atlas live-data

Machine-written snapshots for https://normansrule.github.io/global-intelligence-atlas/app/ — rebuilt every ~4 minutes by `.github/workflows/live.yml` on the main branch. Nothing here is edited by hand; each run replaces the whole branch.

Last run: 2026-12-26T16:31:14.804Z

- **flights**: ok — 12008 aircraft from OpenSky Network (worldwide, API client), 10410 with a known type, 941 KB (no company-jet list yet)
- **gdacs**: ok — 100 events
- **launches**: ok — upcoming + previous
- **tle**: ok — stations, visual, weather, gps-ops, geo, starlink
- **news**: failed — GDELT unreachable
- **fires**: ok — 28513 hotspots from VIIRS NOAA-20 (FIRMS area API), 903 KB
- **spread**: ok — 150 fires from 339180 hotspots (VIIRS NOAA-20, global 7 days), 1136 KB
- **neo**: ok — 49 close approaches, 49 orbits (0 new), 10 KB
- **exoplanets**: ok — 6488 planets, 929 KB
- **ships**: ok — 3711 vessels (2762 reports in 60 s), 233 KB
- **air**: ok — 420 places
- **nws**: ok — 425 of 575 alerts with an outline
- **lightning**: ok — 42 KB image for 2026-12-26T16:15:00.000Z
- **nhc**: ok — 0 active storms, 0 with a cone
- **perimeters**: ok — 21 fire outlines, 45 KB
- **airspace**: ok — 571 prohibited and restricted areas, 307 KB
- **gnss**: ok — 256 cells from 2888 aircraft in 20 regions, 10 with poor GPS
- **outlook**: ok — 421 forecasts (polymarket 238, manifold 91, metaculus 1, views 60, imf 27, elections failed, swpc 4)
- **parking**: ok — 981 car parks, 292 counted live, usual level learned for 316
- **faa**: ok — 17 programs at 15 airports (FAA Sat Dec 26 16:36:27 2026 GMT)
- **rivers**: ok — 12230 gauges, 111 in flood now, 7 boxes kept from the last run

Data: OpenSky Network / airplanes.live / adsb.lol (flights), NASA FIRMS (fire hotspots), AISStream (ships), The Space Devs (launches), GDACS (disaster alerts), CelesTrak (orbits), The GDELT Project (news), Open-Meteo / CAMS (air quality), US National Weather Service (weather warnings), NOAA nowCOAST (lightning density), NHC (hurricane forecasts), NIFC WFIGS (fire perimeters), FAA (special use airspace), adsb.lol (GPS integrity), Polymarket, Manifold, Metaculus, VIEWS, IMF, Wikidata and NOAA SWPC (the Outlook's forecasts, v2.85), ParkAPI, MobiData BW, Hong Kong Transport Department, Stad Gent and Eurométropole de Strasbourg (car parks, v2.87), FAA (airport delays, v2.89), NOAA National Water Prediction Service and USGS (river gauges, v2.90). See docs/REFERENCES.md on main for licences.
