// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.56: runs the outbreak model (outbreakmath.js) off the main thread, so the globe keeps
// turning while 18 months of an outbreak are worked out. Messages: {net, countryPop} once, then {id, params}.
import { prepare, simulate } from './outbreakmath.js';

let net = null;
self.onmessage = (e) => {
  const m = e.data;
  if (m.net) { net = prepare(m.net, m.countryPop); self.postMessage({ ready: true, N: net.N, people: net.people }); return; }
  if (!net) return;
  const res = simulate(net, m.params); const base = m.compare ? simulate(net, { ...m.params, levers: {} }, { light: true }) : null;
  const buf = [res.active, res.cum, res.dead, res.vax, res.cities, res.nations, res.rt, res.hist, res.first, res.via].map((a) => a.buffer);
  self.postMessage({ id: m.id, res, base: base && { totals: base.totals, active: base.active, dead: base.dead, cum: base.cum } }, buf);
};
