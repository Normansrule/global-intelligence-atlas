// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas: what a flight tracker knows about a plane from its broadcast alone.
// An aircraft broadcasts only its 24-bit ICAO address and a callsign (BAW117). Offline tables built from Virtual
// Radar Server's standing data (public domain, tools/build-flightdb.py) turn those into the airline and flight
// number (British Airways BA 117), the scheduled route (London Heathrow to New York JFK), the full model name from
// the ICAO type code (Boeing 777-300ER) and the country the aircraft is registered in (from its address block, which
// also flags military blocks). Nothing here needs a network call to a flight tracker, so it works on the website.
import { getLocal } from './feeds.js';

const BASE = 'data/flightdb/';
let tables = null;
/** Load the small tables once (about 600 kB, cached by the browser). */
export function loadFlightDb() {
  tables ??= Promise.all(['airlines', 'types', 'blocks', 'countries', 'airports'].map((n) => getLocal(`${BASE}${n}.json`).catch(() => null)))
    .then(([airlines, types, blocks, countries, airports]) => {
      const byIata = {}; for (const [icao, [, iata]] of Object.entries(airlines ?? {})) if (iata && !byIata[iata]) byIata[iata] = icao;
      T = { airlines: airlines ?? {}, byIata, types: types ?? {}, blocks: blocks ?? [], countries: countries ?? {}, airports: airports?.rows ?? [] };
      return T;
    });
  return tables;
}
let T = null; // the loaded tables; the lookups below return null until they arrive

// Typical figures from the manufacturers' published specifications, for the airliners seen most often.
// seats: a typical two-class layout (airlines vary) · range: with a full passenger load · first: first flight
export const SPECS = {
  A318: { name: 'Airbus A318', seats: '107–132', range: 5750, length: 31.4, span: 34.1, first: 2002 },
  A319: { name: 'Airbus A319', seats: '124–156', range: 6850, length: 33.8, span: 34.1, first: 1995 },
  A320: { name: 'Airbus A320', seats: '150–180', range: 6150, length: 37.6, span: 34.1, first: 1987 },
  A321: { name: 'Airbus A321', seats: '185–220', range: 5950, length: 44.5, span: 34.1, first: 1993 },
  A19N: { name: 'Airbus A319neo', seats: '120–150', range: 6850, length: 33.8, span: 35.8, first: 2017 },
  A20N: { name: 'Airbus A320neo', seats: '150–180', range: 6300, length: 37.6, span: 35.8, first: 2014 },
  A21N: { name: 'Airbus A321neo', seats: '180–220', range: 7400, length: 44.5, span: 35.8, first: 2016 },
  BCS1: { name: 'Airbus A220-100', seats: '100–120', range: 6300, length: 35.0, span: 35.1, first: 2013 },
  BCS3: { name: 'Airbus A220-300', seats: '120–150', range: 6300, length: 38.7, span: 35.1, first: 2015 },
  A332: { name: 'Airbus A330-200', seats: '220–260', range: 13450, length: 58.8, span: 60.3, first: 1997 },
  A333: { name: 'Airbus A330-300', seats: '250–290', range: 11750, length: 63.7, span: 60.3, first: 1992 },
  A339: { name: 'Airbus A330-900', seats: '260–300', range: 13300, length: 63.7, span: 64.0, first: 2017 },
  A359: { name: 'Airbus A350-900', seats: '300–350', range: 15000, length: 66.8, span: 64.8, first: 2013 },
  A35K: { name: 'Airbus A350-1000', seats: '350–410', range: 16100, length: 73.8, span: 64.8, first: 2016 },
  A388: { name: 'Airbus A380', seats: '470–575', range: 15000, length: 72.7, span: 79.8, first: 2005 },
  B712: { name: 'Boeing 717', seats: '106', range: 3800, length: 37.8, span: 28.4, first: 1998 },
  B737: { name: 'Boeing 737-700', seats: '126–149', range: 6370, length: 33.6, span: 35.8, first: 1997 },
  B738: { name: 'Boeing 737-800', seats: '162–189', range: 5400, length: 39.5, span: 35.8, first: 1997 },
  B739: { name: 'Boeing 737-900', seats: '177–215', range: 5000, length: 42.1, span: 35.8, first: 2000 },
  B38M: { name: 'Boeing 737 MAX 8', seats: '162–189', range: 6570, length: 39.5, span: 35.9, first: 2016 },
  B39M: { name: 'Boeing 737 MAX 9', seats: '178–193', range: 6570, length: 42.2, span: 35.9, first: 2017 },
  B744: { name: 'Boeing 747-400', seats: '416', range: 13450, length: 70.6, span: 64.4, first: 1988 },
  B748: { name: 'Boeing 747-8', seats: '410', range: 14320, length: 76.3, span: 68.4, first: 2010 },
  B752: { name: 'Boeing 757-200', seats: '200', range: 7250, length: 47.3, span: 38.1, first: 1982 },
  B763: { name: 'Boeing 767-300', seats: '218–269', range: 11070, length: 54.9, span: 47.6, first: 1986 },
  B772: { name: 'Boeing 777-200', seats: '313', range: 13080, length: 63.7, span: 60.9, first: 1994 },
  B77L: { name: 'Boeing 777-200LR', seats: '317', range: 15840, length: 63.7, span: 64.8, first: 2005 },
  B77W: { name: 'Boeing 777-300ER', seats: '396', range: 13650, length: 73.9, span: 64.8, first: 2003 },
  B788: { name: 'Boeing 787-8 Dreamliner', seats: '248', range: 13530, length: 56.7, span: 60.1, first: 2009 },
  B789: { name: 'Boeing 787-9 Dreamliner', seats: '296', range: 14010, length: 62.8, span: 60.1, first: 2013 },
  B78X: { name: 'Boeing 787-10 Dreamliner', seats: '336', range: 11730, length: 68.3, span: 60.1, first: 2017 },
  E170: { name: 'Embraer 170', seats: '70–78', range: 3900, length: 29.9, span: 26.0, first: 2002 },
  E75L: { name: 'Embraer 175', seats: '76–88', range: 4000, length: 31.7, span: 26.0, first: 2003 },
  E75S: { name: 'Embraer 175', seats: '76–88', range: 4000, length: 31.7, span: 26.0, first: 2003 },
  E190: { name: 'Embraer 190', seats: '96–114', range: 4500, length: 36.2, span: 28.7, first: 2004 },
  E195: { name: 'Embraer 195', seats: '100–124', range: 4250, length: 38.7, span: 28.7, first: 2004 },
  E290: { name: 'Embraer 190-E2', seats: '97–114', range: 5300, length: 36.2, span: 33.7, first: 2016 },
  E295: { name: 'Embraer 195-E2', seats: '120–146', range: 4800, length: 41.5, span: 35.1, first: 2017 },
  CRJ7: { name: 'Bombardier CRJ700', seats: '66–78', range: 3000, length: 32.5, span: 23.2, first: 1999 },
  CRJ9: { name: 'Bombardier CRJ900', seats: '76–90', range: 2900, length: 36.2, span: 24.9, first: 2001 },
  AT72: { name: 'ATR 72', seats: '68–78', range: 1400, length: 27.2, span: 27.1, first: 1988 },
  AT75: { name: 'ATR 72-500', seats: '68–74', range: 1500, length: 27.2, span: 27.1, first: 1996 },
  AT76: { name: 'ATR 72-600', seats: '68–78', range: 1400, length: 27.2, span: 27.1, first: 2009 },
  DH8D: { name: 'De Havilland Dash 8-400', seats: '68–90', range: 2000, length: 32.8, span: 28.4, first: 1998 },
  MD11: { name: 'McDonnell Douglas MD-11', seats: '298', range: 12455, length: 61.6, span: 51.7, first: 1990 },
  A343: { name: 'Airbus A340-300', seats: '250–290', range: 13500, length: 63.7, span: 60.3, first: 1992 },
  A346: { name: 'Airbus A340-600', seats: '320–380', range: 14450, length: 75.4, span: 63.5, first: 2001 },
  B762: { name: 'Boeing 767-200', seats: '181–224', range: 7200, length: 48.5, span: 47.6, first: 1981 },
  B764: { name: 'Boeing 767-400ER', seats: '245', range: 10415, length: 61.4, span: 51.9, first: 1999 },
  B753: { name: 'Boeing 757-300', seats: '243', range: 6295, length: 54.4, span: 38.1, first: 1998 },
  B77F: { name: 'Boeing 777 Freighter', seats: 'cargo', range: 9200, length: 63.7, span: 64.8, first: 2008 },
  B74F: { name: 'Boeing 747-400 Freighter', seats: 'cargo', range: 8230, length: 70.6, span: 64.4, first: 1993 },
  A306: { name: 'Airbus A300-600', seats: '247', range: 7500, length: 54.1, span: 44.8, first: 1983 },
  CRJ2: { name: 'Bombardier CRJ200', seats: '50', range: 3150, length: 26.8, span: 21.2, first: 1991 },
  E145: { name: 'Embraer ERJ 145', seats: '50', range: 2870, length: 29.9, span: 20.0, first: 1995 },
  AT45: { name: 'ATR 42-500', seats: '48', range: 1300, length: 22.7, span: 24.6, first: 1995 },
  DH8C: { name: 'De Havilland Canada Dash 8-300', seats: '50', range: 1700, length: 25.7, span: 27.4, first: 1987 },
  SF34: { name: 'Saab 340', seats: '34', range: 1700, length: 19.7, span: 21.4, first: 1983 },
  C130: { name: 'Lockheed C-130 Hercules', seats: 'military transport', range: 3800, length: 29.8, span: 40.4, first: 1954 },
  C30J: { name: 'Lockheed Martin C-130J Super Hercules', seats: 'military transport', range: 3300, length: 29.8, span: 40.4, first: 1996 },
  C17: { name: 'Boeing C-17 Globemaster III', seats: 'military transport', range: 4480, length: 53.0, span: 51.8, first: 1991 },
  A400: { name: 'Airbus A400M Atlas', seats: 'military transport', range: 3300, length: 45.1, span: 42.4, first: 2009 },
  K35R: { name: 'Boeing KC-135 Stratotanker', seats: 'air-to-air tanker', range: 2400, length: 41.5, span: 39.9, first: 1956 },
  GLF6: { name: 'Gulfstream G650', seats: '11–18', range: 12960, length: 30.4, span: 30.4, first: 2009 },
  GL7T: { name: 'Bombardier Global 7500', seats: '17–19', range: 14260, length: 33.8, span: 31.7, first: 2016 },
  GLF5: { name: 'Gulfstream G550 (G-V family)', seats: '14–19', range: 12500, length: 29.4, span: 28.5, first: 1995 }, // v2.71
  GLF4: { name: 'Gulfstream G450 (G-IV family)', seats: '12–19', range: 7800, length: 26.9, span: 23.7, first: 1985 }, // v2.71
  GLEX: { name: 'Bombardier Global Express / 6000', seats: '13–19', range: 11100, length: 30.3, span: 28.7, first: 1996 }, // v2.71
  CL60: { name: 'Bombardier Challenger 604 / 650', seats: '9–12', range: 7400, length: 20.9, span: 19.6, first: 1978 }, // v2.71
  G280: { name: 'Gulfstream G280', seats: '8–10', range: 6700, length: 20.3, span: 19.2, first: 2009 }, // v2.71
  FA7X: { name: 'Dassault Falcon 7X', seats: '12–16', range: 11000, length: 23.2, span: 26.2, first: 2005 }, // v2.71
  FA8X: { name: 'Dassault Falcon 8X', seats: '12–16', range: 11900, length: 24.5, span: 26.3, first: 2015 }, // v2.71
  F900: { name: 'Dassault Falcon 900', seats: '12–19', range: 7400, length: 20.2, span: 19.3, first: 1984 }, // v2.71
  FA50: { name: 'Dassault Falcon 50', seats: '9', range: 5700, length: 18.5, span: 18.9, first: 1976 }, // v2.71
  PC24: { name: 'Pilatus PC-24', seats: '6–10', range: 3600, length: 16.9, span: 17.0, first: 2015 }, // v2.71
  E50P: { name: 'Embraer Phenom 100', seats: '4–6', range: 2180, length: 12.8, span: 12.3, first: 2007 }, // v2.71
  C750: { name: 'Cessna Citation X', seats: '8–12', range: 6000, length: 22.0, span: 19.4, first: 1993 }, // v2.71
  C680: { name: 'Cessna Citation Sovereign', seats: '8–12', range: 5900, length: 19.4, span: 22.0, first: 2002 }, // v2.71
  C56X: { name: 'Cessna Citation Excel / XLS', seats: '7–9', range: 3400, length: 15.8, span: 17.2, first: 1996 }, // v2.71
  C25A: { name: 'Cessna Citation CJ2', seats: '6–7', range: 2800, length: 14.5, span: 15.1, first: 1999 }, // v2.71
  LJ45: { name: 'Learjet 45', seats: '8–9', range: 3600, length: 17.7, span: 14.6, first: 1995 }, // v2.71
  CL35: { name: 'Bombardier Challenger 350', seats: '8–10', range: 5900, length: 20.9, span: 21.0, first: 2013 },
  C68A: { name: 'Cessna Citation Latitude', seats: '8–9', range: 5000, length: 18.97, span: 22.05, first: 2014 },
  E55P: { name: 'Embraer Phenom 300', seats: '6–10', range: 3650, length: 15.9, span: 16.2, first: 2008 },
  PC12: { name: 'Pilatus PC-12', seats: '6–9', range: 3400, length: 14.4, span: 16.3, first: 1991 },
  C208: { name: 'Cessna 208 Caravan', seats: '9–14', range: 1700, length: 11.5, span: 15.9, first: 1982 },
  C172: { name: 'Cessna 172 Skyhawk', seats: '4', range: 1185, length: 8.3, span: 11.0, first: 1955 },
  C919: { name: 'COMAC C919', seats: '158–168', range: 4075, length: 38.9, span: 35.8, first: 2017 },
};
// v2.74 Helicopters, from the makers' published figures. overall: length with the rotors turning (metres) · rotor: main
// rotor diameter · height: to the top of the rotor head or tail, whichever the maker quotes · range: typical, standard
// fuel. They use `overall` and `rotor`, not `length` and `span`, so nothing calls a rotor a wingspan. Figures differ a
// little between versions of one type; where no trustworthy overall length was to hand it is left out and the 3D model
// is shown at its own size.
const H = (name, seats, range, overall, rotor, height, first) => ({ name, seats, ...(range ? { range } : {}), ...(overall ? { overall } : {}), rotor, ...(height ? { height } : {}), first, heli: true });
export const HELI_SPECS = {
  R22: H('Robinson R22', '2', 390, 8.76, 7.67, 2.72, 1975),
  R44: H('Robinson R44', '4', 560, 11.66, 10.06, 3.28, 1990),
  R66: H('Robinson R66', '5', 650, 11.66, 10.06, 3.48, 2007),
  B06: H('Bell 206 JetRanger', '5', 690, 11.9, 10.16, 2.9, 1966),
  B06T: H('Bell 206L LongRanger', '7', 600, 13.02, 11.28, 3.14, 1974),
  B505: H('Bell 505 Jet Ranger X', '5', 570, 12.95, 11.28, 3.25, 2014),
  B407: H('Bell 407', '7', 600, 12.7, 10.67, 3.56, 1995),
  B429: H('Bell 429', '8', 760, 13.11, 10.97, 4.04, 2007),
  B430: H('Bell 430', '9', 600, 15.3, 12.8, 4.0, 1994),
  B230: H('Bell 230', '9', 700, 15.38, 12.8, 3.6, 1991),
  B222: H('Bell 222', '8–9', 600, 15.1, 12.12, 3.56, 1976),
  UH1: H('Bell UH-1 Iroquois (Huey)', '13', 510, 17.4, 14.63, 4.4, 1956),
  HUEY: H('Bell UH-1 Iroquois (Huey)', '13', 510, 17.4, 14.63, 4.4, 1956),
  B212: H('Bell 212 Twin Huey', '15', 440, 17.43, 14.64, 3.83, 1968),
  UH1N: H('Bell UH-1N Twin Huey', '15', 440, 17.43, 14.64, 3.83, 1968),
  B412: H('Bell 412', '15', 700, 17.1, 14.02, 4.6, 1979),
  UH1Y: H('Bell UH-1Y Venom', '10', null, 17.78, 14.88, 4.45, 2001),
  AS50: H('Airbus H125 (AS350 Écureuil)', '6', 660, 12.94, 10.69, 3.14, 1974),
  H125: H('Airbus H125 (AS350 Écureuil)', '6', 660, 12.94, 10.69, 3.14, 1974),
  AS55: H('Airbus AS355 Écureuil 2', '6', 700, 12.94, 10.69, 3.14, 1979),
  EC30: H('Airbus H130 (EC130)', '7–8', 610, 12.64, 10.69, 3.34, 1999),
  H130: H('Airbus H130 (EC130)', '7–8', 610, 12.64, 10.69, 3.34, 1999),
  EC20: H('Airbus H120 (EC120 Colibri)', '5', 710, 11.52, 10.0, 3.4, 1995),
  EC35: H('Airbus H135 (EC135)', '7–8', 635, 12.16, 10.2, 3.51, 1994),
  EC45: H('Airbus H145 (EC145)', '9–10', 680, 13.03, 11.0, 3.45, 1999),
  H145: H('Airbus H145', '10–11', 650, 13.64, 11.0, 4.0, 2010),
  BK17: H('MBB/Kawasaki BK 117', '8–10', 540, 13.0, 11.0, 3.85, 1979),
  B105: H('MBB Bo 105', '5', 575, 11.86, 9.84, 3.0, 1967),
  AS65: H('Airbus AS365 Dauphin', '12', 830, 13.73, 11.94, 4.06, 1975),
  EC55: H('Airbus H155 (EC155)', '13', 790, 14.3, 12.6, 4.35, 1997),
  AS32: H('Airbus AS332 Super Puma', '19–24', 840, 18.7, 15.6, 4.92, 1978),
  EC25: H('Airbus H225 (EC225 Super Puma)', '19–24', 860, 19.5, 16.2, 4.97, 2000),
  PUMA: H('Aérospatiale SA 330 Puma', '16–20', 580, 18.15, 15.0, 5.14, 1965),
  A139: H('Leonardo AW139', '15', 1060, 16.66, 13.8, 4.98, 2001),
  A109: H('Leonardo AW109', '7', 930, 13.04, 11.0, 3.5, 1971),
  A119: H('Leonardo AW119 Koala', '7', 950, 13.01, 10.83, 3.77, 1995),
  A169: H('Leonardo AW169', '8–10', 820, 14.65, 12.12, 4.5, 2012),
  A189: H('Leonardo AW189', '16–19', null, 17.6, 14.6, 5.06, 2011),
  S76: H('Sikorsky S-76', '12–13', 760, 16.0, 13.41, 4.42, 1977),
  S92: H('Sikorsky S-92', '19', 1000, 20.88, 17.17, 4.71, 1998),
  H60: H('Sikorsky UH-60 Black Hawk', '11–14', 590, 19.76, 16.36, 5.13, 1974),
  UH60: H('Sikorsky UH-60 Black Hawk', '11–14', 590, 19.76, 16.36, 5.13, 1974),
  S70: H('Sikorsky S-70 Black Hawk', '11–14', 590, 19.76, 16.36, 5.13, 1974),
  NH90: H('NHIndustries NH90', '20', 800, 19.56, 16.3, 5.31, 1995),
  S58P: H('Sikorsky S-58', '16–18', 290, 17.28, 17.07, 4.85, 1954),
  S58T: H('Sikorsky S-58T', '16–18', null, 17.28, 17.07, 4.85, 1970),
  WESX: H('Westland Wessex', '16', null, 20.07, 17.07, 4.93, 1958),
  H47: H('Boeing CH-47 Chinook', '33–55', 740, 30.14, 18.29, 5.68, 1961),
  H46: H('Boeing Vertol CH-46 Sea Knight', '25', null, 25.7, 15.5, 5.1, 1962),
  H53: H('Sikorsky CH-53 Sea Stallion', '38', null, 26.97, 22.01, 7.6, 1964),
  H53S: H('Sikorsky CH-53E Super Stallion', '37–55', 1000, 30.2, 24.08, 8.46, 1974),
  V22: H('Bell Boeing V-22 Osprey', '24', 1600, null, 11.61, 6.73, 1989),
  H64: H('Boeing AH-64 Apache', '2', 480, 17.73, 14.63, 3.87, 1975),
  TIGR: H('Airbus Tiger', '2', 800, 15.8, 13.0, 3.83, 1991),
  MI24: H('Mil Mi-24', '2 crew + 8', 450, null, 17.3, null, 1969),
  KA50: H('Kamov Ka-50', '1', null, 16.0, 14.5, 4.93, 1982),
  KA52: H('Kamov Ka-52', '2', null, 16.0, 14.5, 4.93, 1997),
  OH1: H('Kawasaki OH-1', '2', null, null, 11.6, null, 1996),
  ALO2: H('Aérospatiale Alouette II', '5', 565, 12.05, 10.2, 2.75, 1955),
  LAMA: H('Aérospatiale SA 315B Lama', '5', 515, 12.91, 11.02, 3.09, 1969),
  ALO3: H('Aérospatiale Alouette III', '7', 540, 12.84, 11.02, 3.0, 1959),
  GAZL: H('Aérospatiale Gazelle', '5', 670, 11.97, 10.5, 3.19, 1967),
  H500: H('MD Helicopters MD 500', '5', 430, 9.4, 8.05, 2.67, 1963),
  EXPL: H('MD Helicopters MD 900 Explorer', '8', 540, 11.84, 10.34, 3.66, 1992),
};
Object.assign(SPECS, HELI_SPECS);
// v2.74 More aeroplanes with a real 3D model (planemodels-more.js): the full name, and the length and wingspan from the
// makers' published figures where they were to hand (rounded; versions of one type differ a little). A type drawn
// with a close relative's model always has its own length here, so the model is scaled to it. first: first flight.
const P = (name, length, span, first) => ({ name, ...(length ? { length, span } : {}), ...(first ? { first } : {}) });
export const MORE_SPECS = {
  C152: P('Cessna 152', 7.3, 10.1, 1977), C150: P('Cessna 150', 7.3, 10.1, 1957), C72R: P('Cessna 172RG Cutlass', 8.2, 10.9, 1979),
  C182: P('Cessna 182 Skylane', 8.8, 11.0, 1956), C82R: P('Cessna R182 Skylane RG', 8.8, 11.0, 1977),
  SR22: P('Cirrus SR22', 7.9, 11.7), SR20: P('Cirrus SR20', 7.9, 11.7, 1995), S22T: P('Cirrus SR22T', 7.9, 11.7),
  DA40: P('Diamond DA40 Diamond Star', 8.0, 11.9, 1997), DA42: P('Diamond DA42 Twin Star', 8.6, 13.4, 2002), DV20: P('Diamond DV20 Katana'),
  J3: P('Piper J-3 Cub', 6.8, 10.7, 1938), PA22: P('Piper PA-22 Tri-Pacer'), PA24: P('Piper PA-24 Comanche'), PA34: P('Piper PA-34 Seneca', 8.7, 11.9),
  DR40: P('Robin DR400', 7.0, 8.7, 1972), G115: P('Grob G 115'), P06T: P('Tecnam P2006T', 8.7, 11.4, 2007), ECHO: P('Tecnam P92 Echo'),
  AEST: P('Piper Aerostar'), C337: P('Cessna 337 Skymaster'), C421: P('Cessna 421 Golden Eagle'), Y18T: P('Yakovlev Yak-18T', 8.4, 11.2, 1967),
  ST75: P('Boeing-Stearman Model 75 Kaydet', 7.5, 9.8, 1934), DHC1: P('de Havilland Canada DHC-1 Chipmunk', 7.8, 10.5, 1946), Z50: P('Zlin Z-50'),
  PTS1: P('Pitts S-1 Special', 4.7, 5.3, 1944), PTS2: P('Pitts S-2 Special', 5.4, 6.1), CP10: P('Mudry CAP 10', 7.2, 8.1, 1968), AN2: P('Antonov An-2', 12.4, 18.2, 1947),
  PC6T: P('Pilatus PC-6 Turbo Porter', 10.9, 15.9), DHC2: P('de Havilland Canada DHC-2 Beaver', 9.2, 14.6, 1947), DHC3: P('de Havilland Canada DHC-3 Otter', 12.8, 17.7, 1951),
  DHC6: P('de Havilland Canada DHC-6 Twin Otter', 15.8, 19.8, 1965), BN2P: P('Britten-Norman BN-2 Islander', 10.9, 14.9, 1965), BN2T: P('Britten-Norman BN-2T Turbine Islander', 10.9, 14.9),
  SC7: P('Short SC.7 Skyvan', 12.2, 19.8, 1963), D228: P('Dornier 228', 16.6, 17.0, 1981), L410: P('Let L-410 Turbolet', 14.4, 20.0, 1969),
  B190: P('Beechcraft 1900', 17.6, 17.7, 1982), BE20: P('Beechcraft King Air 200', 13.3, 16.6, 1972), B350: P('Beechcraft King Air 350', 14.2, 17.7), BE30: P('Beechcraft Super King Air 300', 14.2, 16.6),
  D328: P('Dornier 328', 21.1, 21.0, 1991), DH8A: P('de Havilland Canada Dash 8-100', 22.3, 25.9, 1983), DH8B: P('de Havilland Canada Dash 8-200', 22.3, 25.9),
  YS11: P('NAMC YS-11', 26.3, 32.0, 1962), DHC4: P('de Havilland Canada DHC-4 Caribou', 22.1, 29.2, 1958),
  CL2T: P('Canadair CL-415', 19.8, 28.6, 1993), CL2P: P('Canadair CL-215', 19.8, 28.6, 1967), CAT: P('Consolidated PBY Catalina (Canso)', 19.5, 31.7, 1935),
  DC91: P('Douglas DC-9-10', 31.8, 27.3, 1965), DC92: P('Douglas DC-9-20', 31.8, 28.5), DC93: P('McDonnell Douglas DC-9-30', 36.4, 28.5), DC94: P('McDonnell Douglas DC-9-40', 38.3, 28.5),
  DC95: P('McDonnell Douglas DC-9-50', 40.7, 28.5), MD81: P('McDonnell Douglas MD-81', 45.1, 32.9, 1979), MD82: P('McDonnell Douglas MD-82', 45.1, 32.9),
  MD83: P('McDonnell Douglas MD-83', 45.1, 32.9), MD87: P('McDonnell Douglas MD-87', 39.8, 32.9), MD88: P('McDonnell Douglas MD-88', 45.1, 32.9), MD90: P('McDonnell Douglas MD-90', 46.5, 32.9, 1993),
  B732: P('Boeing 737-200', 30.5, 28.4, 1967), B731: P('Boeing 737-100', 28.7, 28.4, 1967), B733: P('Boeing 737-300', 33.4, 28.9, 1984), B734: P('Boeing 737-400', 36.4, 28.9, 1988),
  B735: P('Boeing 737-500', 31.0, 28.9, 1989), B722: P('Boeing 727-200', 46.7, 32.9, 1967), B721: P('Boeing 727-100', 40.6, 32.9, 1963),
  B703: P('Boeing 707-320', 46.6, 44.4, 1959), B701: P('Boeing 707-100', 44.2, 39.9, 1957), B720: P('Boeing 720', 41.3, 39.9, 1959),
  B74S: P('Boeing 747SP', 56.3, 59.6, 1975), B741: P('Boeing 747-100', 70.7, 59.6, 1969), B742: P('Boeing 747-200', 70.7, 59.6, 1970), B743: P('Boeing 747-300', 70.7, 59.6, 1982),
  B74R: P('Boeing 747SR', 70.7, 59.6, 1973), B74D: P('Boeing 747-400 (domestic, no winglets)', 70.7, 59.6),
  A30B: P('Airbus A300B4', 53.6, 44.8, 1972), A310: P('Airbus A310', 46.7, 43.9, 1982), DC10: P('McDonnell Douglas DC-10', 55.5, 50.4, 1970), L101: P('Lockheed L-1011 TriStar', 54.2, 47.3, 1970),
  CRJ1: P('Bombardier CRJ100', 26.8, 21.2, 1991), E135: P('Embraer ERJ 135', 26.3, 20.0, 1998), E35L: P('Embraer Legacy 600', 26.3, 21.2, 2001),
  F100: P('Fokker 100', 35.5, 28.1, 1986), F70: P('Fokker 70', 30.9, 28.1, 1993), S210: P('Sud Aviation Caravelle', null, null, 1955),
  T134: P('Tupolev Tu-134', 37.1, 29.0, 1963), T154: P('Tupolev Tu-154', 47.9, 37.6, 1968),
  DC3: P('Douglas DC-3', 19.7, 29.0, 1935), DC6: P('Douglas DC-6', 32.2, 35.8, 1946), DC4: P('Douglas DC-4', 28.6, 35.8, 1942), CONI: P('Lockheed L-1049 Super Constellation', 34.6, 37.5, 1950),
  C160: P('Transall C-160', 32.4, 40.0, 1963), C5: P('Lockheed C-5 Galaxy', 75.3, 67.9, 1968), C5M: P('Lockheed Martin C-5M Super Galaxy', 75.3, 67.9),
  AN12: P('Antonov An-12', 33.1, 38.0, 1957), IL76: P('Ilyushin Il-76', 46.6, 50.5, 1971), A124: P('Antonov An-124 Ruslan', 69.0, 73.3, 1982),
  C2: P('Grumman C-2 Greyhound', 17.3, 24.6, 1964), E2: P('Northrop Grumman E-2 Hawkeye', 17.6, 24.6, 1960),
  K35E: P('Boeing KC-135E Stratotanker', 41.5, 39.9), C135: P('Boeing C-135', 41.5, 39.9), R135: P('Boeing RC-135', 41.5, 39.9),
  E3TF: P('Boeing E-3 Sentry', 46.6, 44.4), E3CF: P('Boeing E-3 Sentry (CFM56 engines)', 46.6, 44.4),
  B52: P('Boeing B-52 Stratofortress', 48.5, 56.4, 1952), B1: P('Rockwell B-1B Lancer', 44.5, 41.8, 1974), B2: P('Northrop B-2 Spirit', 21.0, 52.4, 1989), TU95: P('Tupolev Tu-95', 46.2, 50.1, 1952),
  PC7: P('Pilatus PC-7', 9.8, 10.4, 1978), PC9: P('Pilatus PC-9', 10.1, 10.1, 1984), PC21: P('Pilatus PC-21', 11.2, 9.1, 2002), TEX2: P('Beechcraft T-6 Texan II', 10.2, 10.2, 1998),
  T38: P('Northrop T-38 Talon', 14.1, 7.7, 1959), HAWK: P('BAE Systems Hawk', 12.4, 9.9, 1974), AJET: P('Dassault/Dornier Alpha Jet', 13.2, 9.1, 1973),
  L39: P('Aero L-39 Albatros', 12.1, 9.5, 1968), L159: P('Aero L-159 ALCA', 12.7, 9.5, 1997), A4: P('Douglas A-4 Skyhawk', 12.2, 8.4, 1954),
  A10: P('Fairchild Republic A-10 Thunderbolt II', 16.3, 17.5, 1972), F14: P('Grumman F-14 Tomcat', 19.1, 19.6, 1970), F15: P('McDonnell Douglas F-15 Eagle', 19.4, 13.1, 1972),
  F16: P('General Dynamics F-16 Fighting Falcon', 15.1, 10.0, 1974), F18: P('McDonnell Douglas F/A-18 Hornet', 17.1, 12.3, 1978), F18S: P('Boeing F/A-18E/F Super Hornet or EA-18G Growler', 18.3, 13.6, 1995),
  F22: P('Lockheed Martin F-22 Raptor', 18.9, 13.6, 1997), F35: P('Lockheed Martin F-35 Lightning II', 15.7, 10.7, 2006), EUFI: P('Eurofighter Typhoon', 16.0, 11.0, 1994),
  TOR: P('Panavia Tornado', 16.7, 13.9, 1974), MIR2: P('Dassault Mirage 2000', 14.4, 9.1, 1978), SB37: P('Saab 37 Viggen', 16.4, 10.6, 1967), SB39: P('Saab JAS 39 Gripen', 14.1, 8.4, 1988),
  MG21: P('Mikoyan-Gurevich MiG-21'), MG29: P('Mikoyan MiG-29', 17.3, 11.4, 1977), SU27: P('Sukhoi Su-27 family', 21.9, 14.7, 1977),
};
for (const [k, v] of Object.entries(MORE_SPECS)) SPECS[k] ??= v; // the airliner rows above stay as they are
const ENGINE ={ J: 'jet', T: 'turboprop', P: 'piston', E: 'electric', R: 'rocket' };
const WAKE = { H: 'heavy (wide-body)', M: 'medium', L: 'light', 'L/M': 'light to medium', 'M/H': 'medium to heavy', J: 'super (A380)' };

/** "BAW117" -> { code: 'BAW', number: '117', airline: 'British Airways', iata: 'BA', flight: 'BA 117' } (or null). */
export function decodeCall(call) {
  const m = /^([A-Z]{3})(\d[A-Z0-9]{0,4})$/.exec((call ?? '').trim().toUpperCase()); if (!m || !T) return null;
  const al = T.airlines[m[1]]; if (!al) return null;
  const n = m[2].replace(/^0+(?=\d)/, '');
  return { code: m[1], number: m[2], airline: al[0], iata: al[1], flight: /^\d+[A-Z]?$/.test(n) ? `${al[1] || m[1]} ${n}` : null };
}
/** The full model and typical figures for an ICAO type designator (B77W). */
export function model(type) {
  if (!type || !T) return null;
  const t = T.types[type]; const s = SPECS[type];
  if (!t && !s) return null;
  const [maker, mdl, eng, wake, place] = t ?? [];
  const n = eng?.[0]; const kind = ENGINE[eng?.[1]];
  return { type, name: s?.name ?? [maker, mdl].filter(Boolean).join(' '), maker, engines: n && kind ? `${n === 'C' ? 'several' : n} ${kind} engine${n === '1' ? '' : 's'}` : null,
    engineCount: /^\d$/.test(n ?? '') ? +n : null, engineKind: eng?.[1] ?? null, aft: place === 'A', wake: WAKE[wake] ?? null, ...(s ?? {}) };
}
/** Where an aircraft is registered, from the block its 24-bit address was allocated in (and whether it is military). */
export function registeredIn(hex) {
  if (!hex || !T) return null;
  const v = parseInt(hex, 16); if (!Number.isFinite(v)) return null;
  for (const [a, b, cc, mil] of T.blocks) if (v >= a && v <= b) return { cc, country: T.countries[cc] ?? cc, military: !!mil };
  return null;
}
const airportOf = (i) => { const r = T.airports[i]; return r && { icao: r[0], iata: r[1], name: r[2], city: r[3], cc: r[4], lat: r[5], lng: r[6], country: T.countries[r[4]] ?? r[4] }; };
const routeFiles = new Map();
/** The route file of an airline; Windows-reserved names (CON, PRN, AUX, NUL, COM1–9, LPT1–9) carry a leading underscore. */
export const routeFile = (code) => `${/^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])$/i.test(code) ? '_' : ''}${code}.json`;
/** The scheduled route for a callsign: a list of airports (two, or more for a multi-stop flight), or null. */
export async function scheduledRoute(call) {
  const d = decodeCall(call); if (!d) return null;
  if (!routeFiles.has(d.code)) routeFiles.set(d.code, getLocal(`${BASE}routes/${routeFile(d.code)}`).catch(() => null));
  const m = await routeFiles.get(d.code); if (!m) return null;
  const chain = m[d.number] ?? m[d.number.replace(/^0+(?=\d)/, '')]; if (!chain) return null;
  return chain.split('-').map((x) => airportOf(parseInt(x, 16))).filter(Boolean);
}
const fromFiles = new Map();
/** Every scheduled nonstop leg out of an airport (ICAO code), busiest first: { to, flights, airlines: [{ code, name, iata }] }. */
export async function routesFrom(icao) {
  await loadFlightDb(); if (!icao || !T) return null;
  const k = icao[0]; if (!fromFiles.has(k)) fromFiles.set(k, getLocal(`${BASE}from/${k}.json`).catch(() => null));
  const legs = (await fromFiles.get(k))?.[icao]; if (!legs) return null;
  return legs.map(([b, n, al]) => ({ to: airportOf(b), flights: n, airlines: al.split(' ').map((c) => ({ code: c, name: T.airlines[c]?.[0] ?? c, iata: T.airlines[c]?.[1] ?? '' })) })).filter((x) => x.to);
}
/** Airlines whose name or code starts with the query, for search. */
export function findAirlines(q, max = 3) {
  if (!T || q.length < 2) return [];
  const s = q.toLowerCase(); const out = [];
  for (const [icao, [name, iata]] of Object.entries(T.airlines)) {
    if (name.toLowerCase().startsWith(s) || icao.toLowerCase() === s || iata.toLowerCase() === s) out.push({ icao, name, iata });
    if (out.length >= 40) break;
  }
  return out.sort((a, b) => a.name.length - b.name.length).slice(0, max);
}
/** "BA117", "BA 117", "BAW117" or "G-STBA" -> what to match a live flight against. */
export function parseFlightQuery(q) {
  const s = q.trim().toUpperCase().replace(/\s+/g, '');
  let m = /^([A-Z]{3})(\d[A-Z0-9]{0,4})$/.exec(s); if (m && T?.airlines[m[1]]) return { call: s };
  m = /^([A-Z0-9]{2})(\d{1,4}[A-Z]?)$/.exec(s);
  if (m && T?.byIata[m[1]]) return { call: `${T.byIata[m[1]]}${m[2]}`, alt: `${T.byIata[m[1]]}${m[2].replace(/^0+/, '')}` };
  if (/^[A-Z0-9]{1,2}-?[A-Z0-9]{2,5}$/.test(s) && /\d|-/.test(s)) return { reg: s.replace('-', '') };
  return null;
}
