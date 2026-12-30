/* node tests/check.js : rules, openings, lessons and coach text. No dependencies. */
const fs = require('fs'), He = require('../js/he.js');
const E = require('../js/engine.js'), B = require('../js/book.js'), { LESSONS } = require('../js/lessons.js'), C = require('../js/coach.js');
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } };
const perft = (p, d) => { let t = 0; for (const m of p.legal()) { if (d === 1) { t++; continue; } p.make(m); t += perft(p, d - 1); p.undo(); } return t; };
for (const [f, d, x] of [[E.START, 3, 8902], ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 3, 97862], ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 4, 43238]]) ok(perft(new E.Pos(f), d) === x, 'perft ' + f);
const run = (m, name) => { const p = new E.Pos(); for (const s of m) { const x = p.parse(s); if (!x || p.san(x).replace(/[+#]/g, '') !== s.replace(/[+#]/g, '')) { ok(false, `${name}: ${s}`); return null; } p.make(x); } ok(true); return p; };
for (const l of B.LINES) run(l.m, l.n);
for (const c of B.CHOICES) { const p = run(c.m, c.name), a = E.analyse({ fen: p.fen(), time: 60 }).lines[0]; ok(Math.abs(a.score) < 130, `${c.name} ends at ${a.score}`); }
const ids = new Set(LESSONS.map(l => l.id)); ok(ids.size === LESSONS.length, 'duplicate lesson id');
for (const k in C.KINDS) ok(ids.has(C.KINDS[k].lesson), 'no lesson for ' + k);
for (const l of LESSONS) l.steps.forEach((s, i) => {
  const at = `${l.id} step ${i + 1}`;
  if (s.t === 'line') { const m = s.m.split(' '); run(m, at); for (const k in s.notes) ok(+k === m.length || +k % 2 === s.side, `${at} note ${k}`); for (let j = s.side; j < m.length; j += 2) ok(s.notes[j], `${at} no note at ${j}`); return; }
  const p = new E.Pos(s.fen); ok(p.fen().split(' ')[0] === s.fen.split(' ')[0], at + ' fen');
  if (s.t === 'stars') { /* breadth-first: every star reachable */
    const left = new Set(s.stars), seen = new Set(); let q = [s.fen]; let steps = 0;
    while (q.length && left.size && steps++ < 6) { const nx = []; for (const f of q) { const z = new E.Pos(f); for (const m of z.gen()) { z.make(m); left.delete(E.sqName(E.to(m))); const y = z.fen().replace(/ b /, ' w '); z.undo(); if (!seen.has(y.split(' ')[0])) { seen.add(y.split(' ')[0]); nx.push(y); } } } q = nx.slice(0, 4000); }
    ok(!left.size, `${at} unreachable ${[...left]}`); return;
  }
  if (s.t === 'find') {
    const all = p.legal().map(m => [p.san(m), m]), clean = x => x.replace(/[+#]/g, ''), a = E.analyse({ fen: s.fen, time: 150, multi: 1 }).lines[0];
    if (s.ok === 'any') return ok(all.length, at);
    if (s.ok === 'mate') return ok(all.some(([x]) => x.endsWith('#')), at + ' has no mate');
    for (const o of s.ok) { const m = all.find(([x]) => clean(x) === clean(o)); ok(m, `${at} ${o} illegal`); if (!m) continue;
      const g = E.analyse({ fen: s.fen, time: 150, only: [E.uci(m[1])] }).lines[0]; ok(C.grade(a, g) !== 'mistake' || ['castle', 'king'].includes(l.id), `${at} ${o} scores ${g.score}, best ${a.move} ${a.score}`); }
  }
});
/* Hebrew: every sentence on screen, opening, level and lesson step has a translation, and the coach never falls back to English */
const src = fs.readFileSync(__dirname + '/../js/app.js', 'utf8'), latin = s => String(s).replace(/<[^>]+>/g, '').replace(/\{\d\}/g, '').replace(/O-O(-O)?|\b[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](=[QRBN])?[+#]?|\b[a-h]\b|PGN|\bEN\b/g, '').match(/[A-Za-z]{2,}/);
const has = (k, at) => { ok(He.ui[k], `${at}: no Hebrew for "${k}"`); if (He.ui[k]) { ok(!latin(He.ui[k]), `English left in "${He.ui[k]}"`); ok((k.match(/\{\d\}/g) || []).sort().join() === (He.ui[k].match(/\{\d\}/g) || []).sort().join(), `parts differ in "${k}"`); } };
/* sentences in app.js: anything quoted that is not code; a new one without Hebrew shows up here */
const quoted = [...src.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g)].map(m => m[1] || m[2] || '').filter(q => /^[A-Z{][^<>=$`]*$/.test(q) && /[a-z]{2}/.test(q) && !/^(Escape|Tab|Enter|Event|Site|Date|Round|Result|You|English|Alfil game|AudioContext)$/.test(q));
for (const q of new Set(quoted)) has(q, 'app.js');
for (const l of E.LEVELS) { has(l.name, 'level'); has(l.note, 'level'); }
for (const l of B.LINES) has(l.n, 'opening'); for (const c of B.CHOICES) has(c.name, 'opening choice');
for (const l of LESSONS) {
  const h = He.lessons[l.id]; has(l.ch, 'chapter'); ok(h && h.length === l.steps.length + 2, `${l.id}: Hebrew steps`); if (!h) continue;
  l.steps.forEach((s, i) => { const x = h[i + 2]; if (s.t === 'line') ok(Object.keys(x).join() === Object.keys(s.notes).join(), `${l.id}: Hebrew notes`); else ok(x[0] && !!x[1] === !!s.done, `${l.id} step ${i + 1}: Hebrew`); });
  for (const t of h.flatMap(x => typeof x === 'object' ? Object.values(x) : x)) ok(!latin(t), `${l.id}: English left in "${t}"`);
}
const same = (a, b, at) => { for (const k of Object.keys(a)) { ok(k in b && typeof a[k] === typeof b[k], `words ${at}${k}`); if (a[k] && typeof a[k] === 'object' && !Array.isArray(a[k])) same(a[k], b[k], at + k + '.'); } };
const W = require('../js/words.js'); same(W.en, W.he, ''); C.use('he');
for (let g = 0; g < 3; g++) { const p = new E.Pos(); let r = g * 7 + 3; for (let i = 0; i < 60 && !p.result(); i++) {
  const ms = p.legal(); r = (r * 1103515245 + 12345) & 0x7fffffff; const m = ms[r % ms.length], a = E.analyse({ fen: p.fen(), time: 15, min: 2 }).lines[0], z = E.analyse({ fen: p.fen(), time: 15, min: 2, only: [E.uci(m)] }).lines[0];
  const said = [C.whyBad(p, m, a, z).text, C.hint(p, a, 1).text, C.hint(p, a, 2).text, C.mine('fil', p, m).text, C.praise('roc', 'slip', p, m, a).text];
  for (const t of said) ok(!latin(t) && !/undefined|NaN/.test(t), 'Hebrew coach: ' + t); ok(!/[A-Z]/.test(C.spoken(said[0])), 'spoken: ' + C.spoken(said[0])); p.make(m); } }
C.use('en');
console.log(`${n - bad} of ${n} checks passed`); process.exit(bad ? 1 : 0);
