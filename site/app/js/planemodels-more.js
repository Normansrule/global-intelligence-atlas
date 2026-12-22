// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas: more real 3D aircraft (v2.74).
// Types beyond the airliners of v2.50, the helicopters of v2.64 and the business jets of v2.71, converted from
// FlightGear's own aircraft (GPL-2.0) by tools/build-more-aircraft.py. planemodels.js merges these tables into its own.
// 105 models: light aircraft, turboprops, older airliners, military transports, bombers, trainers and fighters.

/** ICAO type designator -> [model file, the type the model really is (when it is a relative)].
 *  A relative is used only where the shapes are genuinely close, and its type has a length on record (flightdb.js
 *  SPECS), so the model is scaled to the right size and the card can say so truthfully. */
export const REAL_MORE = {
  // light aircraft
  C152: ['p-c152'], C150: ['p-c152', 'Cessna 152'], C172: ['p-c172'], C72R: ['p-c172', 'Cessna 172'], C182: ['p-c182'], C82R: ['p-c182', 'Cessna 182'],
  SR22: ['p-sr22'], SR20: ['p-sr22', 'Cirrus SR22'], S22T: ['p-sr22', 'Cirrus SR22'],
  DA40: ['p-da40'], DA42: ['p-da42'], DV20: ['p-dv20'], J3: ['p-j3'], PA22: ['p-pa22'], PA24: ['p-pa24'], PA34: ['p-pa34'],
  DR40: ['p-dr40'], G115: ['p-g115'], P06T: ['p-p06t'], ECHO: ['p-p92'], AEST: ['p-aest'], C337: ['p-c337'], C421: ['p-c421'],
  Y18T: ['p-yk18'], ST75: ['p-st75'], DHC1: ['p-dhc1'], Z50: ['p-z50'], PTS1: ['p-pts1'], PTS2: ['p-pts1', 'Pitts S-1 Special'], CP10: ['p-cp10'],
  AN2: ['p-an2'],
  // utility aircraft and turboprops
  PC12: ['p-pc12'], PC6T: ['p-pc6'], C208: ['p-c208'], DHC2: ['p-dhc2'], DHC3: ['p-dhc3'], DHC6: ['p-dhc6'], BN2P: ['p-bn2'], BN2T: ['p-bn2', 'Britten-Norman Islander'],
  SC7: ['p-sc7'], D228: ['p-d228'], L410: ['p-l410'], B190: ['p-b190'], BE20: ['p-be20'], B350: ['p-b350'], BE30: ['p-b350', 'King Air 350'],
  D328: ['p-d328'], DH8C: ['p-dh8c'], DH8A: ['p-dh8c', 'Dash 8-300'], DH8B: ['p-dh8c', 'Dash 8-300'], YS11: ['p-ys11'], DHC4: ['p-dhc4'],
  CL2T: ['p-cl2t'], CL2P: ['p-cl2t', 'Canadair CL-415'], CAT: ['p-cat'],
  // older and smaller airliners
  B712: ['p-b717'], DC91: ['p-b717', 'Boeing 717'], DC92: ['p-b717', 'Boeing 717'], DC93: ['p-b717', 'Boeing 717'], DC94: ['p-b717', 'Boeing 717'], DC95: ['p-b717', 'Boeing 717'],
  MD81: ['p-b717', 'Boeing 717'], MD82: ['p-b717', 'Boeing 717'], MD83: ['p-b717', 'Boeing 717'], MD87: ['p-b717', 'Boeing 717'], MD88: ['p-b717', 'Boeing 717'], MD90: ['p-b717', 'Boeing 717'],
  B732: ['p-b732'], B731: ['p-b732', '737-200'], B733: ['p-b733'], B734: ['p-b733', '737-300'], B735: ['p-b735'],
  B722: ['p-b722'], B721: ['p-b722', '727-200'], B703: ['p-b703'], B701: ['p-b703', '707-320'], B720: ['p-b703', '707-320'],
  B74S: ['p-b74s'], B741: ['b744', '747-400'], B742: ['b744', '747-400'], B743: ['b744', '747-400'], B74R: ['b744', '747-400'], B74D: ['b744', '747-400'],
  A306: ['p-a306'], A30B: ['p-a306', 'A300-600'], A310: ['p-a310'], DC10: ['p-dc10'], MD11: ['p-md11'], L101: ['p-l101'],
  CRJ2: ['p-crj2'], CRJ1: ['p-crj2', 'CRJ200'], E145: ['p-e145'], E135: ['p-e145', 'ERJ 145'], E35L: ['p-e145', 'ERJ 145'],
  F100: ['p-f100'], F70: ['p-f100', 'Fokker 100'], S210: ['p-s210'], T134: ['p-t134'], T154: ['p-t154'],
  DC3: ['p-dc3'], DC6: ['p-dc6'], DC4: ['p-dc6', 'Douglas DC-6'], CONI: ['p-cons'],
  // military transports, tankers, patrol and bombers
  C130: ['p-c130'], C30J: ['p-c130', 'C-130 Hercules'], C160: ['p-c160'], A400: ['p-a400'], C17: ['p-c17'], C5: ['p-c5'], C5M: ['p-c5', 'C-5 Galaxy'],
  AN12: ['p-an12'], IL76: ['p-il76'], A124: ['p-a124'], C2: ['p-c2'], E2: ['p-e2'],
  K35R: ['p-k35r'], K35E: ['p-k35r', 'KC-135R'], C135: ['p-k35r', 'KC-135R'], R135: ['p-k35r', 'KC-135R'], E3TF: ['p-e3'], E3CF: ['p-e3', 'E-3 Sentry'],
  B52: ['p-b52'], B1: ['p-b1'], B2: ['p-b2'], TU95: ['p-tu95'],
  // trainers and fighters
  PC7: ['p-pc7'], PC9: ['p-pc7', 'Pilatus PC-7'], PC21: ['p-pc21'], TEX2: ['p-t6'], T38: ['p-t38'], HAWK: ['p-hawk'], AJET: ['p-ajet'], L39: ['p-l39'], L159: ['p-l159'],
  A4: ['p-a4'], A10: ['p-a10'], F14: ['p-f14'], F15: ['p-f15'], F16: ['p-f16'], F18: ['p-f18'], F18S: ['p-f18', 'F/A-18 Hornet'], F22: ['p-f22'], F35: ['p-f35', 'F-35B'],
  EUFI: ['p-eufb'], TOR: ['p-tor'], MIR2: ['p-mir2'], SB37: ['p-sb37'], SB39: ['p-sb39'], MG21: ['p-mg21'], MG29: ['p-mg29'], SU27: ['p-su27'],
};

/** Landing gear per model file, as GEAR in planemodels.js: [track m, wheelbase m, axles per main leg, extra legs].
 *  Only the models whose own gear was left out (the airliners); rounded from the makers' published three-view
 *  drawings and airport planning figures (Approximation, docs/ASSUMPTIONS.md v2.74). */
export const GEAR_MORE = {
  'p-b717': [5.0, 17.6, 1], 'p-b722': [5.7, 19.3, 1], 'p-b732': [5.2, 11.4, 1], 'p-b733': [5.2, 12.4, 1], 'p-b735': [5.2, 11.1, 1],
  'p-b703': [6.7, 18.0, 2], 'p-k35r': [6.7, 14.0, 2], 'p-e3': [6.7, 18.0, 2], 'p-b74s': [11.0, 20.5, 2, [{ track: 3.8, axles: 2, dy: -3.4 }]],
  'p-a306': [9.6, 18.6, 2], 'p-a310': [9.6, 15.2, 2], 'p-l101': [11.0, 21.3, 2],
  'p-dc10': [10.7, 22.1, 2, [{ track: 0, axles: 1, dy: -0.6 }]], 'p-md11': [10.6, 24.6, 2, [{ track: 0, axles: 1, dy: -0.6 }]],
  'p-t154': [11.5, 18.9, 3], 'p-t134': [9.5, 13.9, 2], 'p-s210': [5.2, 12.4, 2],
  'p-crj2': [3.2, 11.4, 1], 'p-e145': [4.1, 14.5, 1], 'p-f100': [5.0, 14.0, 1], 'p-d328': [3.2, 8.0, 1], 'p-dh8c': [7.9, 10.0, 1], 'p-ys11': [8.6, 8.9, 1],
  'p-dc6': [7.5, 9.9, 1], 'p-cons': [8.5, 10.9, 1],
};

/** Model files that carry their own wheels, floats or skids: no gear is added. Every model of this set built with
 *  its gear kept (fixed gear, and retractable gear drawn down as on the ground). */
export const OWN_GEAR_MORE = [
  'p-c152', 'p-c172', 'p-c182', 'p-sr22', 'p-da40', 'p-da42', 'p-dv20', 'p-j3', 'p-pa22', 'p-pa24', 'p-pa34', 'p-dr40', 'p-g115', 'p-p06t', 'p-p92',
  'p-aest', 'p-c337', 'p-c421', 'p-yk18', 'p-st75', 'p-dhc1', 'p-z50', 'p-pts1', 'p-cp10', 'p-an2', 'p-pc12', 'p-pc6', 'p-c208', 'p-dhc2', 'p-dhc3',
  'p-dhc6', 'p-bn2', 'p-sc7', 'p-d228', 'p-l410', 'p-b190', 'p-be20', 'p-b350', 'p-dhc4', 'p-cl2t', 'p-cat', 'p-dc3',
  'p-c130', 'p-c160', 'p-a400', 'p-c17', 'p-c5', 'p-an12', 'p-il76', 'p-a124', 'p-c2', 'p-e2', 'p-b52', 'p-b1', 'p-b2', 'p-tu95',
  'p-pc7', 'p-pc21', 'p-t6', 'p-t38', 'p-hawk', 'p-ajet', 'p-l39', 'p-l159', 'p-a4', 'p-a10', 'p-f14', 'p-f15', 'p-f16', 'p-f18', 'p-f22', 'p-f35',
  'p-eufb', 'p-tor', 'p-mir2', 'p-sb37', 'p-sb39', 'p-mg21', 'p-mg29', 'p-su27',
];

/** Model files already facing the atlas's way (built nose towards -z): the "highest point is the fin" check is skipped.
 *  Every file of this set: tools/build-more-aircraft.py writes them all that way. */
export const ORIENTED = new Set([...new Set(Object.values(REAL_MORE).map((r) => r[0]))].filter((f) => f.startsWith('p-')));

/** How each model is painted, for the card: the plain or makers' colours of most civil types, and the national
 *  markings of a military type's usual service colours. planeview.js may use this in place of its general wording. */
export const LIVERY_MORE = {
  military: ['p-a10', 'p-a4', 'p-ajet', 'p-b1', 'p-b2', 'p-b52', 'p-c130', 'p-c160', 'p-c2', 'p-c5', 'p-cp10', 'p-dhc1', 'p-dhc4', 'p-e2', 'p-e3',
    'p-f14', 'p-f15', 'p-f16', 'p-f18', 'p-f22', 'p-f35', 'p-g115', 'p-hawk', 'p-k35r', 'p-l39', 'p-mg21', 'p-mg29', 'p-pc7', 'p-sb37', 'p-sb39',
    'p-st75', 'p-su27', 'p-t38', 'p-t6', 'p-tor', 'p-tu95'],
};

/** Tail-draggers, built sitting on their tail wheels (tools/build-more-aircraft.py `sit`): how many degrees nose up
 *  each was turned, from the build logs. In the air the atlas turns them back level (planemodels.js `level`). */
export const SIT = {
  'p-an2': 11.8, 'p-dc3': 11.4, 'p-j3': 12.1, 'p-pts1': 11.9, 'p-st75': 10.5, 'p-dhc2': 10.3, 'p-dhc3': 9.4, 'p-dhc1': 8.5,
  'p-pc6': 7.9, 'p-cp10': 9.7, 'p-z50': 7.9,
};
