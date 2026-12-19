// SPDX-License-Identifier: AGPL-3.0-only
// v2.70 Flight watch (flightwatch.js): what one look at the feed does to a watched flight (squawk, landed, took off,
// lost, back, the height history) and the little height line; and Live from the ISS (isslive.js): no video until Play.
import { step, spark, MAX, LOST_MS, KEEP_MS } from '../../site/app/js/flightwatch.js';
import { FEEDS, embedUrl, watchUrl, issLiveHtml } from '../../site/app/js/isslive.js';
let pass = 0; let fail = 0;
const check = (n, ok, info = '') => { if (ok) pass++; else fail++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}${ok ? '' : ` ${JSON.stringify(info)}`}`); };

const T0 = 1_800_000_000_000;
const w0 = { id: 'abc123', call: '', hist: [] };
const a1 = { lat: 51.5, lng: -0.4, altFt: 35000, kt: 460, trk: 90, ground: false, squawk: '1234', call: 'BAW12 ', type: 'B77W' };
let r = step(w0, a1, T0);
check('first look: position, call sign trimmed, type, one history point, no news', r.w.last.altFt === 35000 && r.w.call === 'BAW12' && r.w.type === 'B77W' && r.w.hist.length === 1 && r.news.length === 0, r);
check('the input is not changed', w0.hist.length === 0 && !w0.last);
r = step(r.w, { ...a1, altFt: 34000 }, T0 + 10_000);
check('history: a new point only after 30 s', r.w.hist.length === 1, r.w.hist);
r = step(r.w, { ...a1, altFt: 33000 }, T0 + 40_000);
check('history: a point 40 s later is kept', r.w.hist.length === 2 && r.w.hist[1][1] === 33000, r.w.hist);
r = step(r.w, { ...a1, squawk: '7700' }, T0 + 50_000);
check('squawk 7700 makes a general-emergency note', r.news.length === 1 && r.news[0].kind === 'squawk' && /7700: general emergency/.test(r.news[0].text), r.news);
r = step(r.w, { ...a1, squawk: '7700' }, T0 + 60_000);
check('the same squawk is not repeated', r.news.length === 0, r.news);
const r75 = step(r.w, { ...a1, squawk: 7500 }, T0 + 61_000);
check('7500 (a number) is read as unlawful interference', r75.news[0]?.kind === 'squawk' && /unlawful interference/.test(r75.news[0].text), r75.news);
const r76 = step(r.w, { ...a1, squawk: '7600' }, T0 + 61_000);
check('7600 is radio failure', /radio failure/.test(r76.news[0]?.text ?? ''), r76.news);
r = step(r.w, { ...a1, squawk: '1234', ground: true, altFt: 0 }, T0 + 120_000);
check('on the ground after flying: landed, history point at 0 ft', r.news.some((n) => n.kind === 'landed') && r.w.hist.at(-1)[1] === 0, r);
r = step(r.w, { ...a1, ground: false, altFt: 1500 }, T0 + 200_000);
check('in the air after the ground: taken off', r.news.some((n) => n.kind === 'airborne'), r.news);
const seen = r.w.last.t;
let q = step(r.w, undefined, seen + LOST_MS - 1000);
check('missing for under 5 minutes: nothing yet', !q.w.lost && q.news.length === 0, q);
q = step(q.w, undefined, seen + LOST_MS + 1000);
check('missing for over 5 minutes: lost, once', q.w.lost && q.news[0]?.kind === 'lost', q.news);
q = step(q.w, undefined, seen + LOST_MS + 60_000);
check('lost is not said twice', q.news.length === 0);
q = step(q.w, a1, seen + LOST_MS + 120_000);
check('seen again: back in the feed', !q.w.lost && q.news[0]?.kind === 'back', q.news);
const old = step({ id: 'x', hist: [[T0 - KEEP_MS - 5000, 30000], [T0 - 1000, 31000]] }, undefined, T0);
check('history older than an hour is dropped', old.w.hist.length === 1 && old.w.hist[0][1] === 31000, old.w.hist);
const never = step({ id: 'y', hist: [] }, undefined, T0 + LOST_MS * 3);
check('a flight never seen is not called lost', !never.w.lost && never.news.length === 0);

const p = spark([[T0 - KEEP_MS, 0], [T0 - KEEP_MS / 2, 45000], [T0, 22500]], 72, 18, T0);
check('spark: three points, oldest on the left at the bottom, top at 45,000 ft, now on the right', p === 'M0.0 17.0 L36.0 1.0 L72.0 9.0', p);
check('spark: empty history makes no path', spark([], 72, 18, T0) === '');
check('spark: heights above 45,000 ft stay inside the box', /M72\.0 1\.0/.test(spark([[T0, 60000]], 72, 18, T0)));
check('up to eight flights', MAX === 8);

check('three ISS streams, each with an id of 11 characters', FEEDS.length === 3 && FEEDS.every((f) => /^[\w-]{11}$/.test(f.video)));
check('embed through youtube-nocookie, muted autoplay', FEEDS.every((f) => embedUrl(f).startsWith('https://www.youtube-nocookie.com/embed/') && /mute=1/.test(embedUrl(f))));
check('watch link to YouTube itself', watchUrl(FEEDS[0]) === `https://www.youtube.com/watch?v=${FEEDS[0].video}`);
const before = issLiveHtml(1, false, 'the Pacific <Ocean>');
check('before Play: no iframe, a play button, the place escaped', !/<iframe/.test(before) && /data-isslive-play="1"/.test(before) && /the Pacific &lt;Ocean&gt;/.test(before), before);
const after = issLiveHtml(1, true);
check('after Play: one iframe with the chosen stream', (after.match(/<iframe/g) || []).length === 1 && after.includes(FEEDS[1].video) && !/data-isslive-play/.test(after));
check('a place near a city reads "it is near …", an ocean "over …"', /it is <b>near Lima, Peru<\/b>/.test(issLiveHtml(0, false, 'near Lima, Peru')) && /it is over <b>the Pacific Ocean<\/b>/.test(issLiveHtml(0, false, 'the Pacific Ocean')));
check('the chosen camera is pressed, the others not', /aria-pressed="true">Earth view/.test(after) && (after.match(/aria-pressed="true"/g) || []).length === 1);

console.log(`SUMMARY ${pass} / ${pass + fail}`);
process.exit(fail ? 1 : 0);
