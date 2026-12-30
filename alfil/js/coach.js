/* Turns positions and engine lines into words. Every claim is read off the board or the
   searched line, never guessed: if a fact can't be shown, a plainer sentence is used. */
(function (root) {
'use strict';
const E = root.Engine || require('./engine.js');
const { Pos, VAL, sqName, sqOf, from, to, promo, flag, uci, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, DIRS, CASTLE, EP, MATE } = E;
const NAME = ['', 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king'];
const typ = (p, s) => p.b[s] & 7, col = (p, s) => p.b[s] >> 3;
const b = s => `<b>${s}</b>`;
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const cap = s => s[0].toUpperCase() + s.slice(1);
const isMate = v => Math.abs(v) > MATE - 200;
const mateIn = v => Math.ceil((MATE - Math.abs(v)) / 2);
const worth = v => v >= 850 ? 'a queen' : v >= 450 ? 'a rook' : v >= 290 ? 'a piece' : v >= 170 ? 'two pawns' : 'a pawn';
const CENTRE = ['d4', 'e4', 'd5', 'e5'].map(sqOf);

/* Words for "who": the learner is always "you", the coach is always "I". */
const voice = me => me ? { s: 'I', p: 'my', o: 'your', O: 'you', obj: 'me' } : { s: 'You', p: 'your', o: 'my', O: 'me', obj: 'you' };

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
  const V = voice(me), f = from(m), t = to(m), pt = typ(p, f), us = p.side, them = us ^ 1, out = [];
  const add = (k, w, t, sq = [], ar = []) => out.push({ k, w, t, sq, ar });
  const target = flag(m) === EP ? PAWN : typ(p, t), prev = p.stack[p.stack.length - 1];
  const looseBefore = p.loose(us), threatsBefore = p.loose(them).map(l => l.sq), gain = target ? p.see(m) : 0;
  const movesBefore = pt >= KNIGHT && pt < KING ? p.legal(f).length : 0;
  const undefended = target && !p.attackers(t, them).length;
  const opened = [];
  if (pt === PAWN) for (let s = 0; s < 120; s++) if (!(s & 0x88) && p.b[s] && col(p, s) === us && typ(p, s) >= BISHOP && typ(p, s) <= QUEEN) opened.push([s, p.legal(s).length]);
  p.make(m);
  const chk = p.inCheck(), res = p.result();
  if (res === 'checkmate') add('mate', 100, `It's checkmate: ${V.o} king is attacked and has nowhere to go.`, [p.k[them]]);
  if (res === 'stalemate') add('stale', 100, `${cap(V.o)} king isn't attacked but has no legal move, so it's stalemate: a draw.`, [p.k[them]]);
  const fork = !res && forkAt(p, t), pin = !res && pinAt(p, t);
  if (fork) add('fork', 90, `That's a fork: ${V.p} ${NAME[typ(p, t)]} attacks ${list(fork.slice(0, 3).map(q => `${V.o} ${NAME[typ(p, q)]}`))} at the same time.`, fork, fork.map(q => [t, q]));
  if (promo(m)) add('promo', 88, `The pawn becomes a ${NAME[promo(m)]}.`, [t]);
  if (target) {
    const back = prev && !prev.pass && prev.cap && to(prev.m) === t;
    if (back) {
      const lost = prev.cap & 7, d = VAL[target] - VAL[lost], w = `${NAME[target]} for ${NAME[lost]}`;
      add('retake', 70, `${V.s} take back on ${b(sqName(t))}: ${d > 80 ? `${w}, so ${me ? 'I come' : 'you come'} out ahead.` : d < -80 ? `but only a ${w}, so ${me ? 'I am' : 'you are'} still down on that exchange.` : `${w}, an even trade.`}`, [t]);
    }
    else if (gain >= VAL[target] - 5 && undefended) add('free', 86, `It wins a ${NAME[target]} for nothing: ${V.o} piece on ${sqName(t)} had no defender.`.replace('piece', NAME[target]), [t]);
    else if (gain > 60) add('win', 84, `It wins material: a ${NAME[target]} worth more than ${me ? 'I' : 'you'} give up.`, [t]);
    else if (gain <= -60) add('sac', 47, `It takes a ${NAME[target]}, but ${V.o} ${me ? 'side' : 'pieces'} can take the ${NAME[pt]} in return.`.replace('your side', 'you').replace('my pieces', 'I'), [t]);
    else add('trade', 50, pt === target ? `It offers a trade, ${NAME[pt]} for ${NAME[target]}.` : `It gives a ${NAME[pt]} for a ${NAME[target]}, which is about even.`, [t]);
  }
  if (chk && !res && !fork) { const by = p.attackers(p.k[them], us); add('check', by.length > 1 ? 72 : 46, by.length > 1 ? `Double check: ${V.o} king has to move.` : `It puts ${V.o} king in check${by[0] !== t ? ` from the ${NAME[typ(p, by[0])]} behind it` : ''}.`, [p.k[them]], [[by[0], p.k[them]]]); }
  if (flag(m) === CASTLE) add('castle', 66, `${V.s} castle: the king tucks in behind its pawns and the rook joins the game.`, [t]);
  if (pin && !fork) add('pin', 62, `It pins ${V.o} ${NAME[typ(p, pin.held)]} on ${sqName(pin.held)}: moving it would expose the ${NAME[typ(p, pin.behind)]} behind it.`, [pin.held, pin.behind], [[t, pin.held]]);
  if (!chk && !res && !fork) {
    const nw = p.loose(them).filter(l => !threatsBefore.includes(l.sq) && l.gain >= 90);
    if (nw.length) {
      const q = nw[0].sq, by = p.attackers(q, us), s = by.includes(t) ? t : by[0];
      add('threat', 58 + nw[0].gain / 100, `${cap(V.p)} ${NAME[typ(p, s)]} now attacks ${V.o} ${NAME[typ(p, q)]} on ${b(sqName(q))}.`, [q], [[s, q]]);
    }
  }
  if (looseBefore.length) {
    const now = p.loose(us).map(l => l.sq), L = looseBefore[0];
    if (L.sq === f && !now.includes(t)) add('rescue', 60, `It moves the ${NAME[pt]} out of danger.`, [t]);
    else if (L.sq !== f && !now.includes(L.sq) && p.b[L.sq]) {
      if (p.attackers(L.sq, us).includes(t)) add('guard', 60, `It protects the ${NAME[typ(p, L.sq)]} on ${b(sqName(L.sq))}, which was under attack.`, [L.sq], [[t, L.sq]]);
      else if (!p.attackers(L.sq, them).length) add('block', 58, `It stops the attack on the ${NAME[typ(p, L.sq)]} on ${b(sqName(L.sq))}.`, [L.sq]);
    }
  }
  const home = us ? 7 : 0, eg = endgame(p);
  if ((pt === KNIGHT || pt === BISHOP) && f >> 4 === home && !eg) {
    const c = CENTRE.filter(q => p.hits(t, q));
    add('develop', 40, c.length ? `It brings a ${NAME[pt]} into play, watching ${list(c.slice(0, 2).map(q => b(sqName(q))))} in the centre.` : `It brings a ${NAME[pt]} off the back row and into the game.`, c, c.slice(0, 2).map(q => [t, q]));
  }
  if (pt === PAWN && !eg) {
    const grown = opened.filter(([s, n]) => { const flip = p.side !== us; let k; if (flip && !p.inCheck()) { p.pass(); k = p.legal(s).length; p.unpass(); } else k = 0; return k > n + 1; }).map(([s]) => s).sort((x, y) => typ(p, x) - typ(p, y));
    if (CENTRE.includes(t)) add('centre', 42, `It takes space in the centre${grown.length ? ` and opens a path for the ${NAME[typ(p, grown[0])]}` : ''}.`, [t]);
    else if (grown.length) add('open', 36, `It opens a path for the ${NAME[typ(p, grown[0])]} on ${sqName(grown[0])}.`, [grown[0]]);
    else if (CENTRE.some(q => p.b[q] === (PAWN | us << 3) && p.hits(t, q))) { const q = CENTRE.find(q => p.b[q] === (PAWN | us << 3) && p.hits(t, q)); add('support', 38, `It supports the pawn on ${b(sqName(q))}.`, [q], [[t, q]]); }
  }
  if (pt === PAWN && passed(p, t) && !target) add('passed', eg ? 48 : 34, `None of ${V.o} pawns can stop this one. It is ${us ? t >> 4 : 7 - (t >> 4)} step${(us ? t >> 4 : 7 - (t >> 4)) === 1 ? '' : 's'} from promoting.`, [t]);
  if (pt === ROOK && !fork) {
    let own = 0, foe = 0; for (let r = 0; r < 8; r++) { const q = p.b[r * 16 + (t & 7)]; if ((q & 7) === PAWN) q >> 3 === us ? own++ : foe++; }
    if (!own && (f & 7) !== (t & 7)) add('file', 37, foe ? `The rook gets a file with none of ${V.p} own pawns in the way.` : `The rook takes an open file, with no pawns in its way.`, [t]);
  }
  if (pt === KING && eg && !chk && flag(m) !== CASTLE) { const d = s => Math.max(Math.abs((s & 7) - 3.5), Math.abs((s >> 4) - 3.5)); if (d(t) < d(f)) add('king', 35, 'With few pieces left, the king becomes a fighter, so it walks towards the centre.', [t]); }
  if (movesBefore && !chk && !res) {
    p.pass(); const n = p.legal(t).length; p.unpass();
    if (n > movesBefore + 2) add('active', 28, `The ${NAME[pt]} reaches more squares from here: ${n} instead of ${movesBefore}.`, [t]);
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
const haul = a => { const c = {}; for (const x of a) c[x.t] = (c[x.t] || 0) + 1; return list(Object.keys(c).sort((x, y) => y - x).map(t => c[t] > 1 ? `${['', '', 'two', 'three', 'four'][c[t]] || c[t]} ${NAME[t]}s` : `a ${NAME[t]}`)); };

/* Why a move was a mistake. best and got are engine lines from the position before the move:
   {move, score, pv}. Returns {kind, text, sq, ar, line}; the text names something on the board. */
function whyBad(p, m, best, got) {
  const f = from(m), t = to(m), pt = typ(p, f), us = p.side, them = us ^ 1;
  const line = got.pv.slice(1), bm = p.find(best.move);
  const out = (kind, text, sq = [], ar = []) => ({ kind, text, sq, ar, line: got.pv });
  if (isMate(best.score) && best.score > 0 && !(isMate(got.score) && got.score > 0)) {
    const n = mateIn(best.score);
    p.make(bm); const k = p.k[them]; p.undo();
    return { ...out('missed', n === 1 ? `You had checkmate in one move, and this lets my king off.` : `You had a forced checkmate in ${n} moves, and this lets my king off.`, [k]), line: best.pv };
  }
  const safe = p.attackers(t, them).length;
  const before = p.loose(us);
  p.make(m);
  if (p.result() === 'stalemate') { p.undo(); return out('missed', `That leaves my king with no legal move but not in check. It's stalemate, so the game is a draw.`, [p.k[them]]); }
  const reply = line[0] ? p.find(line[0]) : 0;
  if (!reply) { p.undo(); return posn(); }
  const rs = p.san(reply), rt = to(reply), rf = from(reply), rp = typ(p, rf);
  let r = null;
  if (isMate(got.score) && got.score < 0) {
    const n = mateIn(got.score), k = p.k[us];
    r = out('king', n <= 1 ? `That lets me play ${b(rs)}, and it's checkmate: your king on ${sqName(k)} has no way out.` : `Your king on ${sqName(k)} is in trouble. Starting with ${b(rs)}, I can force checkmate in ${n} moves.`, [k], [[rf, rt]]);
  }
  const sw = swing(p, line), lost = sw.points.find(x => x.d >= 80), net = sw.end;
  if (!r && p.b[rt] && lost && net >= 80 && lost.n <= 5) {
    const x = typ(p, rt), g = p.see(reply), guards = (p.make(reply), p.legal().filter(q => to(q) === rt).length); p.undo();
    if (rt === t) {
      const tail = !guards ? `and none of your pieces can take back.` : `and if you take back, you still lose ${worth(net)} overall.`;
      r = out('hanging', `My ${NAME[rp]} on ${sqName(rf)} can take your ${NAME[x]} on ${b(sqName(t))}, ${tail}`, [t], [[rf, t]]);
    } else if (g >= 80 || !guards) {
      p.undo(); const was = p.attackers(rt, us).includes(f), open = !p.hits(rf, rt), known = before.some(l => l.sq === rt); p.make(m);
      if (was && !p.attackers(rt, us).includes(t)) r = out('guard', `Your ${NAME[pt]} was protecting the ${NAME[x]} on ${b(sqName(rt))}. With it gone, my ${NAME[rp]} can take there.`, [rt], [[rf, rt]]);
      else if (open) r = out('line', `Moving the ${NAME[pt]} opened a line: my ${NAME[rp]} on ${sqName(rf)} now reaches your ${NAME[x]} on ${b(sqName(rt))}.`, [rt], [[rf, rt]]);
      else if (known) r = out('threat', `I was already attacking your ${NAME[x]} on ${b(sqName(rt))}, and this move doesn't save it.`, [rt], [[rf, rt]]);
      else r = out('threat', `My ${NAME[rp]} on ${sqName(rf)} can take your ${NAME[x]} on ${b(sqName(rt))}, and it wins ${worth(net)}.`, [rt], [[rf, rt]]);
    }
  }
  if (!r && lost && net >= 80) {
    p.make(reply); const fk = forkAt(p, rt), nm = q => NAME[typ(p, q)];
    if (fk) r = out('fork', `I can play ${b(rs)}, a fork: my ${NAME[typ(p, rt)]} attacks your ${list(fk.slice(0, 3).map(nm))} at once, and you can't save everything.`, fk, [[rf, rt], ...fk.map(q => [rt, q])]);
    p.undo();
    if (!r) {
      const upto = sw.taken.filter(x => x.i <= lost.n), mine = upto.filter(x => x.by === them), yours = upto.filter(x => x.by === us);
      if (mine.length) {
        p.make(reply); const s2 = line[1] && p.find(line[1]) ? p.san(p.find(line[1])) : ''; p.undo();
        r = out('combo', `I can answer with ${b(rs)}. ${lost.n > 2 && s2 ? `Even after your best reply, ${b(s2)}, ` : 'After that, '}I win ${haul(mine)}${yours.length ? ` for ${haul(yours)}` : ''}.`, [mine[0].sq], [[rf, rt]]);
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
      ? `You could have won material: my ${NAME[x]} on ${b(sqName(to(bm)))} was there to take with your ${NAME[typ(p, from(bm))]}.`
      : `My ${NAME[x]} on ${b(sqName(to(bm)))} had no defender, and you could have taken it for free.`, [to(bm)], [[from(bm), to(bm)]]), line: best.pv };
    const fk = facts(p, bm, false).find(z => z.k === 'fork' || z.k === 'threat' || z.k === 'pin');
    return { ...out('missed', `${b(p.san(bm))} would have won ${worth(bs.end)}. ${fk ? fk.t : ''}`.trim(), [to(bm)], [[from(bm), to(bm)]]), line: best.pv };
  }
  return posn();

  function posn() {
    const rights = us ? 12 : 3, had = p.c & rights;
    p.make(m); const has = p.c & rights; p.undo();
    const bs = p.san(bm), d = describe(p, bm, false);
    if (had && !has && flag(m) !== CASTLE) return { ...out('position', `Your king can't castle any more after that, so it stays in the middle where I can attack it. ${b(bs)} kept it safer.`, [us ? 116 : 4], [[from(bm), to(bm)]]), line: best.pv };
    if (pt === QUEEN && p.full < 9 && safe === 0 && ['develop', 'castle', 'centre'].includes(d.k)) return { ...out('position', `The queen is out early, and I can gain time chasing it. ${b(bs)} was better. ${d.text}`, [t], [[from(bm), to(bm)]]), line: best.pv };
    return { ...out('position', d.text ? `${b(bs)} was stronger. ${d.text}` : `${b(bs)} was stronger: it keeps your pieces working together, while this gives me the freer game.`, [to(bm)], [[from(bm), to(bm)]]), line: best.pv };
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
function hint(p, best, stage) {
  const m = p.find(best.move), f = from(m), t = to(m), us = p.side, L = p.loose(us)[0], tgt = typ(p, t);
  if (stage > 1) { const d = describe(p, m, false, 2); return { text: `Try ${b(p.san(m))}. ${d.text || `It gives your ${NAME[typ(p, f)]} a better square.`}`, sq: [f], ar: [[f, t]] }; }
  if (isMate(best.score) && best.score > 0) return { text: mateIn(best.score) === 1 ? 'There is a checkmate on the board right now. Look for a check my king can\'t answer.' : 'My king is in real danger. Look at every check you have.', sq: [p.k[us ^ 1]], ar: [] };
  if (p.inCheck()) return { text: 'Your king is in check. You can move it, block the line or take the attacker.', sq: [p.k[us]], ar: [] };
  if (tgt && p.see(m) >= 80) return { text: 'One of my pieces isn\'t properly protected. Can you find it?', sq: [], ar: [] };
  if (L && L.gain >= 90) return { text: `One of your pieces needs help. What is attacking your ${NAME[typ(p, L.sq)]} on ${b(sqName(L.sq))}?`, sq: [L.sq], ar: [] };
  return { text: `Think about your ${NAME[typ(p, f)]} on ${b(sqName(f))}. Where would it do more?`, sq: [f], ar: [] };
}

const KINDS = {
  hanging: { t: 'Piece left unprotected', tip: 'Before you let go of a piece, check what can take it.', lesson: 'count' },
  guard: { t: 'Moved a defender away', tip: 'Ask what your piece is protecting before you move it.', lesson: 'guard' },
  line: { t: 'Opened a line', tip: 'Look at the line behind a piece before you move it.', lesson: 'discover' },
  threat: { t: 'Missed my threat', tip: 'After each of my moves, ask what I want to take.', lesson: 'loose' },
  fork: { t: 'Walked into a fork', tip: 'Watch for squares where one piece could hit two of yours.', lesson: 'fork' },
  king: { t: 'King safety', tip: 'Castle early and keep pawns in front of your king.', lesson: 'castle' },
  missed: { t: 'Missed a chance', tip: 'Look at every check and capture before you choose.', lesson: 'loose' },
  combo: { t: 'Short combinations', tip: 'Follow checks and captures one move further.', lesson: 'pin' },
  position: { t: 'Plans and position', tip: 'If nothing is happening, improve your least active piece.', lesson: 'plan' }
};

const COACHES = {
  fil: { name: 'Fil', kind: 'the elephant', note: 'Warm and patient', pitch: .85, rate: .92,
    hi: "I'm Fil. I'll play with you, tell you why each move works, and remember what you miss.",
    best: ['Lovely.', 'Good.', 'Well seen.', 'Yes, that works.'], good: ['Good.', 'That works.', 'A sensible move.'], slip: ['Playable.', 'That holds.'],
    me: ["I'll play", "I'm going", 'My move:'], undo: ['Good idea to look again. Take your time.', 'No harm done. What else is there?'],
    win: 'You beat me, and you earned it. Well played.', lose: 'I got you this time. Let me show you the moments that mattered.', draw: "A draw. That's an honest result." },
  roc: { name: 'Roc', kind: 'the giant bird', note: 'Brief and precise', pitch: 1.15, rate: 1.05,
    hi: "I'm Roc. I keep it short: what happened, and why.",
    best: ['Correct.', 'Precise.', 'Yes.'], good: ['Fine.', 'Sound.'], slip: ['Acceptable.'],
    me: ['I play', 'My move:'], undo: ['Look again.', 'Second try.'],
    win: 'You won. Clean work.', lose: 'I won. Review the key moments.', draw: 'Draw.' },
  asba: { name: 'Asba', kind: 'the horse', note: 'Full of energy', pitch: 1.05, rate: 1.12,
    hi: "I'm Asba! Let's play, make some mistakes, and laugh them off together.",
    best: ['Oh, nice!', 'Great move!', 'Yes! Love it.'], good: ['Nice one!', 'Good stuff.'], slip: ['Okay, okay.', 'It works.'],
    me: ['Right, my turn:', "Here I come:", "I'll go"], undo: ["Back we go! What's the better idea?", 'Fresh start. You can find it!'],
    win: 'You did it! What a game!', lose: "Got you! Come on, let's see where it turned.", draw: "A draw! Nobody's sad. Again?" },
  vizier: { name: 'Vizier', kind: 'the cat', note: 'Dry wit', pitch: .95, rate: .98,
    hi: "I'm Vizier. I notice everything, and I'm only a little smug about it.",
    best: ['Annoyingly good.', 'I was hoping you would miss that.', 'Well. Quite.'], good: ['Respectable.', 'That will do nicely.'], slip: ['I have seen worse.', 'It has some charm.'],
    me: ['I shall play', 'Naturally,', 'My reply:'], undo: ['A wise retreat. Try again.', 'We shall say it never happened.'],
    win: 'You win. I shall be thinking about this over supper.', lose: 'Mine, I believe. Shall we look at where it slipped?', draw: 'A draw. How diplomatic.' }
};
let turn = 0; const say = a => a[turn++ % a.length];

/* the coach's line about the learner's sound move */
function praise(c, g, p, m, best) {
  const C = COACHES[c], d = describe(p, m, false);
  if (g === 'slip') { const bm = p.find(best.move), bd = describe(p, bm, false); return { text: `${say(C.slip)} ${b(p.san(bm))} was a little better${bd.text ? '. ' + bd.text : '.'}`, sq: bd.sq, ar: [] }; }
  return { text: `${say(g === 'best' ? C.best : C.good)} ${d.text}`.trim(), sq: d.sq, ar: d.ar };
}
/* the coach's line about its own move, with a warning when it threatens something */
function mine(c, p, m) {
  const d = describe(p, m, true), C = COACHES[c], s = p.san(m);
  let text = `${say(C.me)} ${b(s)}. ${d.text}`.trim();
  if (d.k !== 'threat' && d.k !== 'fork' && d.k !== 'mate') {
    p.make(m); const L = p.inCheck() ? null : p.loose(p.side)[0];
    if (L && L.gain >= 90) text += ` Keep an eye on your ${NAME[typ(p, L.sq)]} on ${b(sqName(L.sq))}.`;
    else if (!d.text) text += " It's a quiet move and attacks nothing.";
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
const spoken = h => plain(h).replace(/\bO-O-O\b/g, 'castles queenside').replace(/\bO-O\b/g, 'castles')
  .replace(/\b([KQRBN])([a-h]?[1-8]?)(x?)([a-h][1-8])/g, (_, p, d, x, s) => `${NAME['PNBRQK'.indexOf(p) + 1]} ${d ? d + ' ' : ''}${x ? 'takes ' : ''}${s}`)
  .replace(/\b([a-h])x([a-h][1-8])/g, '$1 takes $2').replace(/=Q/g, ' and becomes a queen').replace(/\+/g, ', check').replace(/#/g, ', checkmate');

root.Coach = { NAME, KINDS, COACHES, facts, describe, whyBad, grade, chance, hint, praise, mine, spell, spoken, plain, say, swing, isMate, mateIn, endgame };
if (typeof module !== 'undefined') module.exports = root.Coach;
})(typeof self !== 'undefined' ? self : globalThis);
