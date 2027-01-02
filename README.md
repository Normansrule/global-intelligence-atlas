# Global Intelligence Atlas live-data

Machine-written snapshots for https://normansrule.github.io/global-intelligence-atlas/app/ — rebuilt every ~4 minutes by `.github/workflows/live.yml` on the main branch. Nothing here is edited by hand; each run replaces the whole branch.

Last run: 2027-01-02T11:33:11.412Z

- **flights**: ok — 7111 aircraft from OpenSky Network (worldwide, API client), 6134 with a known type, 555 KB, 0 of 138 company jets in the feed, 0 new arrivals
- **gdacs**: ok — 100 events
- **launches**: ok — upcoming + previous
- **tle**: ok — stations, visual, weather, gps-ops, geo, starlink
- **news**: ok — science 14, disaster 2, top 162 places via event export
- **fires**: ok — 11122 hotspots from VIIRS NOAA-20 (FIRMS area API), 361 KB
- **spread**: ok — 150 fires from 294285 hotspots (VIIRS NOAA-20, global 7 days), 1052 KB
- **neo**: ok — 63 close approaches, 63 orbits (3 new), 13 KB
- **exoplanets**: ok — 6488 planets, 929 KB
- **ships**: failed — AISStream connection failed: getaddrinfo ENOTFOUND stream.aisstream.io
- **air**: ok — 420 places
- **nws**: ok — 290 of 612 alerts with an outline
- **lightning**: ok — 41 KB image for 2027-01-02T11:15:00.000Z
- **nhc**: ok — 0 active storms, 0 with a cone
- **perimeters**: ok — 15 fire outlines, 45 KB
- **airspace**: ok — 571 prohibited and restricted areas, 307 KB
- **gnss**: ok — 296 cells from 3752 aircraft in 10 regions, 37 with poor GPS
- **outlook**: ok — 506 forecasts (polymarket 329, manifold 86, metaculus 1, views 60, imf 27, elections failed, swpc 3)
- **parking**: ok — 873 car parks, 292 counted live, usual level learned for 379
- **faa**: ok — 6 programs at 5 airports (FAA Sat Jan 2 11:32:37 2027 GMT)
- **rivers**: ok — 12207 gauges, 59 in flood now, 3 boxes kept from the last run

Data: OpenSky Network / airplanes.live / adsb.lol (flights), NASA FIRMS (fire hotspots), AISStream (ships), The Space Devs (launches), GDACS (disaster alerts), CelesTrak (orbits), The GDELT Project (news), Open-Meteo / CAMS (air quality), US National Weather Service (weather warnings), NOAA nowCOAST (lightning density), NHC (hurricane forecasts), NIFC WFIGS (fire perimeters), FAA (special use airspace), adsb.lol (GPS integrity), Polymarket, Manifold, Metaculus, VIEWS, IMF, Wikidata and NOAA SWPC (the Outlook's forecasts, v2.85), ParkAPI, MobiData BW, Hong Kong Transport Department, Stad Gent and Eurométropole de Strasbourg (car parks, v2.87), FAA (airport delays, v2.89), NOAA National Water Prediction Service and USGS (river gauges, v2.90). See docs/REFERENCES.md on main for licences.
