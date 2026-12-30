/* Turns positions and engine lines into words. Every claim is read off the board or the
   searched line, never guessed: if a fact can't be shown, a plainer sentence is used.
   The sentences themselves are in words.js, one set for each language. */
(function (root) {
'use strict';
const E = root.Engine || require('./engine.js');
const { Pos, VAL, sqName, sqOf, from, to, promo, flag, uci, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, DIRS, CASTLE, EP, MATE } = E;
const PACKS = root.Words || require('./words.js');
let T = PACKS.en;
const typ = (p, s) => p.b[s] & 7, col = (p, s) => p.b[s] >> 3;
const isMate = v => Math.abs(v) > MATE - 200;
const mateIn = v => Math.ceil((MATE - Math.abs(v)) / 2);
const worth = v => v >= 850 ? 0 : v >= 450 ? 1 : v >= 290 ? 2 : v >= 170 ? 3 : 4; /* queen, rook, piece, two pawns, pawn */
const CENTRE = ['d4', 'e4', 'd5', 'e5'].map(sqOf);

/* enemy pieces a piece on s attacks */
function hitsFrom(p, s) { const out = []; for (let q = 0; q < 120; q++) if (!(q & 0x88) && p.b[q] && col(p, q) !== col(p, s) && p.hits(s, q)) out.push(q); return out; }

/* Would taking on t with the piece on s win something? (side of s to move) */
function winsBy(p, s, t) {
  const flip = p.side !== col(p, s); if (flip) p.pass();
  const m = p.gen(true).find(m => from(m) === s && to(m) === t && p.ok(m)), g = m ? p.see(m) : 0;
  if (flip) p.unpass();
  return g;
}
/* The piece on s attacks two things that matter, and can't simply be taken. Called just after the move. */
function forkAt(p, s) {
  if (p.exchange(s) > 0) return null;
  const chk = p.inCheck();
  const t = hitsFrom(p, s).filter(q => typ(p, q) === KING || (!chk && winsBy(p, s, q) >= 200) || (chk && (VAL[typ(p, q)] > VAL[typ(p, s)] + 100 || (VAL[typ(p, q)] >= 300 && !p.attackers(q, col(p, q)).length))));
  return t.length > 1 ? t.sort((a, c) => (typ(p, c) === KING) - (typ(p, a) === KING) || VAL[typ(p, c)] - VAL[typ(p, a)]) : null;
}
/* A slider on s holds an enemy piece in front of its king or queen. */
function pinAt(p, s) {
  const t = typ(p, s), c = col(p, s);
  if (t < BISHOP || t > QUEEN) return null;
  for (const o of DIRS[t]) {
    let q = s + o; while (!(q & 0x88) && !p.b[q]) q += o;
    if (q & 0x88 || col(p, q) === c || typ(p, q) === PAWN || typ(p, q) === KING) continue;
    let r = q + o; while (!(r & 0x88) && !p.b[r]) r += o;
    if (r & 0x88 || col(p, r) === c) continue;
    if (typ(p, r) === KING || (typ(p, r) === QUEEN && t !== QUEEN && VAL[typ(p, q)] < 900)) return { held: q, behind: r };
  }
  return null;
}
const passed = (p, s) => {
  const c = col(p, s), d = c ? -16 : 16;
  for (let q = s + d; !(q & 0x88); q += d) for (const x of [q - 1, q, q + 1]) if (!(x & 0x88) && p.b[x] === (PAWN | (c ^ 1) << 3)) return false;
  return true;
};
const pieces = (p, c) => { let n = 0; for (let s = 0; s < 120; s++) if (!(s & 0x88) && p.b[s] && col(p, s) === c && typ(p, s) !== PAWN && typ(p, s) !== KING) n += VAL[typ(p, s)]; return n; };
const endgame = p => pieces(p, 0) + pieces(p, 1) <= 2700;

/* What a move does. Returns facts, most important first: {k, w, t, sq, ar} */
function facts(p, m, me) {
  const f = from(m), t = to(m), pt = typ(p, f), us = p.side, them = us ^ 1, out = [];
  const add = (k, w, t, sq = [], ar = []) => out.push({ k, w, t, sq, ar });
  const target = flag(m) === EP ? PAWN : typ(p, t), prev = p.stack[p.stack.length - 1];
  const looseBefore = p.loose(us), threatsBefore = p.loose(them).map(l => l.sq), gain = target ? p.see(m) : 0;
  const movesBefore = pt >= KNIGHT && pt < KING ? p.legal(f).length : 0;
  const undefended = target && !p.attackers(t, them).length;
  const opened = [];
  if (pt === PAWN) for (let s = 0; s < 120; s++) if (!(s & 0x88) && p.b[s] && col(p, s) === us && typ(p, s) >= BISHOP && typ(p, s) <= QUEEN) opened.push([s, p.legal(s).length]);
  p.make(m);
  const chk = p.inCheck(), res = p.result();
  if (res === 'checkmate') add('mate', 100, T.mate(me), [p.k[them]]);
  if (res === 'stalemate') add('stale', 100, T.stale(me), [p.k[them]]);
  const fork = !res && forkAt(p, t), pin = !res && pinAt(p, t);
  if (fork) add('fork', 90, T.fork(me, typ(p, t), fork.slice(0, 3).map(q => typ(p, q))), fork, fork.map(q => [t, q]));
  if (promo(m)) add('promo', 88, T.promo(promo(m)), [t]);
  if (target) {
    const back = prev && !prev.pass && prev.cap && to(prev.m) === t;
    if (back) {
      const lost = prev.cap & 7;
      add('retake', 70, T.retake(me, sqName(t), target, lost, VAL[target] - VAL[lost]), [t]);
    }
    else if (gain >= VAL[target] - 5 && undefended) add('free', 86, T.free(me, target, sqName(t)), [t]);
    else if (gain > 60) add('win', 84, T.win(me, target), [t]);
    else if (gain <= -60) add('sac', 47, T.sac(me, target, pt), [t]);
    else add('trade', 50, T.trade(pt, target), [t]);
  }
  if (chk && !res && !fork) { const by = p.attackers(p.k[them], us); add('check', by.length > 1 ? 72 : 46, by.length > 1 ? T.double(me) : T.check(me, by[0] !== t ? typ(p, by[0]) : 0), [p.k[them]], [[by[0], p.k[them]]]); }
  if (flag(m) === CASTLE) add('castle', 66, T.castle(me), [t]);
  if (pin && !fork) add('pin', 62, T.pin(me, typ(p, pin.held), sqName(pin.held), typ(p, pin.behind)), [pin.held, pin.behind], [[t, pin.held]]);
  if (!chk && !res && !fork) {
    const nw = p.loose(them).filter(l => !threatsBefore.includes(l.sq) && l.gain >= 90);
    if (nw.length) {
      const q = nw[0].sq, by = p.attackers(q, us), s = by.includes(t) ? t : by[0];
      add('threat', 58 + nw[0].gain / 100, T.threat(me, typ(p, s), typ(p, q), sqName(q)), [q], [[s, q]]);
    }
  }
  if (looseBefore.length) {
    const now = p.loose(us).map(l => l.sq), L = looseBefore[0];
    if (L.sq === f && !now.includes(t)) add('rescue', 60, T.rescue(pt), [t]);
    else if (L.sq !== f && !now.includes(L.sq) && p.b[L.sq]) {
      if (p.attackers(L.sq, us).includes(t)) add('guard', 60, T.guard(typ(p, L.sq), sqName(L.sq)), [L.sq], [[t, L.sq]]);
      else if (!p.attackers(L.sq, them).length) add('block', 58, T.block(typ(p, L.sq), sqName(L.sq)), [L.sq]);
    }
  }
  const home = us ? 7 : 0, eg = endgame(p);
  if ((pt === KNIGHT || pt === BISHOP) && f >> 4 === home && !eg) {
    const c = CENTRE.filter(q => p.hits(t, q));
    add('develop', 40, T.develop(pt, c.slice(0, 2).map(sqName)), c, c.slice(0, 2).map(q => [t, q]));
  }
  if (pt === PAWN && !eg) {
    const grown = opened.filter(([s, n]) => { const flip = p.side !== us; let k; if (flip && !p.inCheck()) { p.pass(); k = p.legal(s).length; p.unpass(); } else k = 0; return k > n + 1; }).map(([s]) => s).sort((x, y) => typ(p, x) - typ(p, y));
    if (CENTRE.includes(t)) add('centre', 42, T.centre(grown.length ? typ(p, grown[0]) : 0), [t]);
    else if (grown.length) add('open', 36, T.open(typ(p, grown[0]), sqName(grown[0])), [grown[0]]);
    else if (CENTRE.some(q => p.b[q] === (PAWN | us << 3) && p.hits(t, q))) { const q = CENTRE.find(q => p.b[q] === (PAWN | us << 3) && p.hits(t, q)); add('support', 38, T.support(sqName(q)), [q], [[t, q]]); }
  }
  if (pt === PAWN && passed(p, t) && !target) add('passed', eg ? 48 : 34, T.passed(me, us ? t >> 4 : 7 - (t >> 4)), [t]);
  if (pt === ROOK && !fork) {
    let own = 0, foe = 0; for (let r = 0; r < 8; r++) { const q = p.b[r * 16 + (t & 7)]; if ((q & 7) === PAWN) q >> 3 === us ? own++ : foe++; }
    if (!own && (f & 7) !== (t & 7)) add('file', 37, T.file(me, foe), [t]);
  }
  if (pt === KING && eg && !chk && flag(m) !== CASTLE) { const d = s => Math.max(Math.abs((s & 7) - 3.5), Math.abs((s >> 4) - 3.5)); if (d(t) < d(f)) add('king', 35, T.king(), [t]); }
  if (movesBefore && !chk && !res) {
    p.pass(); const n = p.legal(t).length; p.unpass();
    if (n > movesBefore + 2) add('active', 28, T.active(pt, n, movesBefore), [t]);
  }
  p.undo();
  return out.sort((a, c) => c.w - a.w);
}
/* one or two sentences on a move */
function describe(p, m, me, max = 1) {
  const fs = facts(p, m, me), pickd = fs.slice(0, max);
  return { fs, text: pickd.map(f => f.t).join(' '), sq: pickd.flatMap(f => f.sq), ar: pickd.flatMap(f => f.ar), k: pickd[0] ? pickd[0].k : '' };
}

/* Material swing for the side that starts the line, and the first quiet point where it shows. */
function swing(p, line) {
  const us = p.side, base = p.material(us) - p.material(us ^ 1), at = [], taken = [];
  let n = 0;
  for (const u of line) {
    const m = p.find(u); if (!m) break;
    const c = p.make(m); n++;
    if (c) taken.push({ by: p.side ^ 1, t: c & 7, sq: to(m), i: n });
    at.push({ n, d: p.material(us) - p.material(us ^ 1) - base, cap: !!c || !!promo(m) });
  }
  while (n--) p.undo();
  /* quiet = the next move is not a capture */
  const q = at.filter((x, i) => !at[i + 1] || !at[i + 1].cap);
  return { end: q.length ? q[q.length - 1].d : 0, points: q, taken, us };
}
const haul = a => { const c = {}; for (const x of a) c[x.t] = (c[x.t] || 0) + 1; return Object.keys(c).sort((x, y) => y - x).map(t => [+t, c[t]]); };

/* Why a move was a mistake. best and got are engine lines from the position before the move:
   {move, score, pv}. Returns {kind, text, sq, ar, line}; the text names something on the board. */
function whyBad(p, m, best, got) {
  const f = from(m), t = to(m), pt = typ(p, f), us = p.side, them = us ^ 1;
  const line = got.pv.slice(1), bm = p.find(best.move);
  const out = (kind, text, sq = [], ar = []) => ({ kind, text, sq, ar, line: got.pv });
  if (isMate(best.score) && best.score > 0 && !(isMate(got.score) && got.score > 0)) {
    const n = mateIn(best.score);
    p.make(bm); const k = p.k[them]; p.undo();
    return { ...out('missed', T.missMate(n), [k]), line: best.pv };
  }
  const safe = p.attackers(t, them).length;
  const before = p.loose(us);
  p.make(m);
  if (p.result() === 'stalemate') { p.undo(); return out('missed', T.gaveStale(), [p.k[them]]); }
  const reply = line[0] ? p.find(line[0]) : 0;
  if (!reply) { p.undo(); return posn(); }
  const rs = p.san(reply), rt = to(reply), rf = from(reply), rp = typ(p, rf);
  let r = null;
  if (isMate(got.score) && got.score < 0) {
    const n = mateIn(got.score), k = p.k[us];
    r = out('king', T.mated(n, rs, sqName(k)), [k], [[rf, rt]]);
  }
  const sw = swing(p, line), lost = sw.points.find(x => x.d >= 80), net = sw.end;
  if (!r && p.b[rt] && lost && net >= 80 && lost.n <= 5) {
    const x = typ(p, rt), g = p.see(reply), guards = (p.make(reply), p.legal().filter(q => to(q) === rt).length); p.undo();
    if (rt === t) {
      r = out('hanging', T.hang(rp, sqName(rf), x, sqName(t), guards, worth(net)), [t], [[rf, t]]);
    } else if (g >= 80 || !guards) {
      p.undo(); const was = p.attackers(rt, us).includes(f), open = !p.hits(rf, rt), known = before.some(l => l.sq === rt); p.make(m);
      if (was && !p.attackers(rt, us).includes(t)) r = out('guard', T.leftGuard(pt, x, sqName(rt), rp), [rt], [[rf, rt]]);
      else if (open) r = out('line', T.openLine(pt, rp, sqName(rf), x, sqName(rt)), [rt], [[rf, rt]]);
      else if (known) r = out('threat', T.ignored(x, sqName(rt)), [rt], [[rf, rt]]);
      else r = out('threat', T.takes(rp, sqName(rf), x, sqName(rt), worth(net)), [rt], [[rf, rt]]);
    }
  }
  if (!r && lost && net >= 80) {
    p.make(reply); const fk = forkAt(p, rt);
    if (fk) r = out('fork', T.forked(rs, typ(p, rt), fk.slice(0, 3).map(q => typ(p, q))), fk, [[rf, rt], ...fk.map(q => [rt, q])]);
    p.undo();
    if (!r) {
      const upto = sw.taken.filter(x => x.i <= lost.n), mine = upto.filter(x => x.by === them), yours = upto.filter(x => x.by === us);
      if (mine.length) {
        p.make(reply); const s2 = line[1] && p.find(line[1]) ? p.san(p.find(line[1])) : ''; p.undo();
        r = out('combo', T.combo(rs, lost.n > 2 ? s2 : '', haul(mine), haul(yours)), [mine[0].sq], [[rf, rt]]);
      }
    }
  }
  p.undo();
  if (r) return r;
  /* nothing was lost, so look at what was passed up */
  const bs = swing(p, best.pv), gs = swing(p, got.pv);
  if (bs.end - gs.end >= 80 && bs.end >= 80) {
    const x = p.b[to(bm)] && typ(p, to(bm));
    if (x && p.see(bm) >= 80) return { ...out('missed', p.attackers(to(bm), them).length
      ? T.couldWin(x, sqName(to(bm)), typ(p, from(bm)))
      : T.couldFree(x, sqName(to(bm))), [to(bm)], [[from(bm), to(bm)]]), line: best.pv };
    const fk = facts(p, bm, false).find(z => z.k === 'fork' || z.k === 'threat' || z.k === 'pin');
    return { ...out('missed', T.wouldWin(p.san(bm), worth(bs.end), fk ? fk.t : ''), [to(bm)], [[from(bm), to(bm)]]), line: best.pv };
  }
  return posn();

  function posn() {
    const rights = us ? 12 : 3, had = p.c & rights;
    p.make(m); const has = p.c & rights; p.undo();
    const bs = p.san(bm), d = describe(p, bm, false);
    if (had && !has && flag(m) !== CASTLE) return { ...out('position', T.noCastle(bs), [us ? 116 : 4], [[from(bm), to(bm)]]), line: best.pv };
    if (pt === QUEEN && p.full < 9 && safe === 0 && ['develop', 'castle', 'centre'].includes(d.k)) return { ...out('position', T.queenOut(bs, d.text), [t], [[from(bm), to(bm)]]), line: best.pv };
    return { ...out('position', T.stronger(bs, d.text), [to(bm)], [[from(bm), to(bm)]]), line: best.pv };
  }
}

/* how much of a winning chance a score is worth, 0..100 */
const chance = v => isMate(v) ? (v > 0 ? 100 : 0) : 100 / (1 + Math.exp(-v / 220));
/* best, good, slip (small), mistake (coach stops you) */
function grade(best, got) {
  const loss = chance(best.score) - chance(got.score), cp = Math.min(2000, best.score) - Math.max(-2000, got.score);
  if (best.move === got.move || cp <= 25) return 'best';
  if (cp >= 250 && got.score < 700) return 'mistake'; /* still worth stopping for in a lost position */
  if (got.score > 700 && !isMate(best.score)) return 'good';
  if (loss < 7 || cp < 60) return 'good';
  if (loss < 15 || cp < 120) return 'slip';
  return 'mistake';
}

/* Hints: first a nudge, then the move. best comes from the engine, so it never drops material. */
function hint(p, best, stage, over) {
  const m = p.find(best.move), f = from(m), t = to(m), us = p.side, L = p.loose(us)[0], tgt = typ(p, t);
  if (stage > 1) { const d = describe(p, m, false, 2); return { text: (over ? T.theMove : T.tryMove)(p.san(m), d.text, typ(p, f)), sq: [f], ar: [[f, t]] }; }
  if (isMate(best.score) && best.score > 0) return { text: mateIn(best.score) === 1 ? T.mateNow() : T.mateSoon(), sq: [p.k[us ^ 1]], ar: [] };
  if (p.inCheck()) return { text: T.inCheck(), sq: [p.k[us]], ar: [] };
  if (tgt && p.see(m) >= 80) return { text: T.loosePiece(), sq: [], ar: [] };
  if (L && L.gain >= 90) return { text: T.helpPiece(typ(p, L.sq), sqName(L.sq)), sq: [L.sq], ar: [] };
  return { text: T.think(typ(p, f), sqName(f)), sq: [f], ar: [] };
}

/* the lesson that helps with each kind of mistake, and how each coach's voice sounds */
const LESSON = { hanging: 'count', guard: 'guard', line: 'discover', threat: 'loose', fork: 'fork', king: 'castle', missed: 'loose', combo: 'pin', position: 'plan' };
const SOUND = { fil: { pitch: .85, rate: .92 }, roc: { pitch: 1.15, rate: 1.05 }, asba: { pitch: 1.05, rate: 1.12 }, vizier: { pitch: .95, rate: .98 } };
for (const w of Object.values(PACKS)) { for (const k in LESSON) w.KINDS[k].lesson = LESSON[k]; for (const k in SOUND) Object.assign(w.COACHES[k], SOUND[k]); }
let turn = 0; const say = a => a[turn++ % a.length];

/* the coach's line about the learner's sound move */
function praise(c, g, p, m, best) {
  const C = T.COACHES[c], d = describe(p, m, false);
  if (g === 'slip') { const bm = p.find(best.move), bd = describe(p, bm, false); return { text: T.better(say(C.slip), p.san(bm), bd.text), sq: bd.sq, ar: [] }; }
  return { text: `${say(g === 'best' ? C.best : C.good)} ${d.text}`.trim(), sq: d.sq, ar: d.ar };
}
/* the coach's line about its own move, with a warning when it threatens something */
function mine(c, p, m) {
  const d = describe(p, m, true), C = T.COACHES[c], s = p.san(m);
  let text = `${say(C.me)} ${T.b(s)}. ${d.text}`.trim();
  if (d.k !== 'threat' && d.k !== 'fork' && d.k !== 'mate') {
    p.make(m); const L = p.inCheck() ? null : p.loose(p.side)[0];
    if (L && L.gain >= 90) text += T.eye(typ(p, L.sq), sqName(L.sq));
    else if (!d.text) text += T.quiet();
    p.undo();
  }
  return { text, ar: d.ar, sq: d.sq };
}
/* a line of moves in SAN with a position after each */
function spell(p, line, max = 6) {
  const out = []; let n = 0;
  for (const u of line.slice(0, max)) { const m = p.find(u); if (!m) break; const san = p.san(m), side = p.side; p.make(m); n++; out.push({ san, side, fen: p.fen(), last: [from(m), to(m)] }); }
  while (n--) p.undo();
  return out;
}
const plain = h => h.replace(/<[^>]+>/g, '');
/* for speech: "Nf3+" reads as "knight f3 check" */
const spoken = h => { const w = T.said; return plain(h).replace(/\bO-O-O\b/g, w.long).replace(/\bO-O\b/g, w.short)
  .replace(/\b([KQRBN])([a-h]?[1-8]?)(x?)([a-h][1-8])/g, (_, p, d, x, s) => `${T.NAME['PNBRQK'.indexOf(p) + 1]} ${d ? d + ' ' : ''}${x ? w.takes + ' ' : ''}${s}`)
  .replace(/\b([a-h])x([a-h][1-8])/g, `$1 ${w.takes} $2`).replace(/=Q/g, w.queen).replace(/\+/g, w.check).replace(/#/g, w.mate); };

root.Coach = {
  get turn() { return turn; }, set turn(n) { turn = n; },
  use(lang) { T = PACKS[lang]; }, get words() { return T; }, get NAME() { return T.NAME; }, get KINDS() { return T.KINDS; }, get COACHES() { return T.COACHES; },
  facts, describe, whyBad, grade, chance, hint, praise, mine, spell, spoken, plain, say, swing, isMate, mateIn, endgame };
if (typeof module !== 'undefined') module.exports = root.Coach;
})(typeof self !== 'undefined' ? self : globalThis);
