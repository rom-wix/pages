/* Alfil chess engine: rules, search and exchange maths. No dependencies.
   Loaded by the page, by the worker and by the Node checks. */
(function (root) {
'use strict';
const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
const LET = ' pnbrqk';
const VAL = [0, 100, 320, 330, 500, 900, 0];
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const MATE = 30000;
const DIRS = [null, null,
  [-33, -31, -18, -14, 14, 18, 31, 33], [-17, -15, 15, 17], [-16, -1, 1, 16],
  [-17, -16, -15, -1, 1, 15, 16, 17], [-17, -16, -15, -1, 1, 15, 16, 17]];
const EP = 1, CASTLE = 2, DOUBLE = 4;

/* squares: rank * 16 + file; piece: type | colour << 3 (white 0, black 1) */
const sqName = s => 'abcdefgh'[s & 7] + ((s >> 4) + 1);
const sqOf = n => (n.charCodeAt(0) - 97) + (n.charCodeAt(1) - 49) * 16;
const mv = (f, t, p, fl) => f | t << 7 | p << 14 | fl << 17;
const from = m => m & 127, to = m => m >> 7 & 127, promo = m => m >> 14 & 7, flag = m => m >> 17;
const uci = m => sqName(from(m)) + sqName(to(m)) + (promo(m) ? LET[promo(m)] : '');

let seed = 20261230;
const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
const Z = [new Int32Array(16 * 128), new Int32Array(16 * 128)];
for (const z of Z) for (let i = 0; i < z.length; i++) z[i] = rnd();
const ZS = [rnd(), rnd()], ZC = [new Int32Array(16), new Int32Array(16)], ZE = [new Int32Array(128), new Int32Array(128)];
for (const z of ZC.concat(ZE)) for (let i = 0; i < z.length; i++) z[i] = rnd();

const CASTLE_MASK = new Uint8Array(128).fill(15);
CASTLE_MASK[0] = 13; CASTLE_MASK[7] = 14; CASTLE_MASK[4] = 12;
CASTLE_MASK[112] = 7; CASTLE_MASK[119] = 11; CASTLE_MASK[116] = 3;

class Pos {
  constructor(fen) { this.b = new Uint8Array(128); this.k = [-1, -1]; this.stack = []; this.load(fen || START); }
  load(fen) {
    const [p, s, c, e, h, f] = fen.trim().split(/\s+/);
    this.b.fill(0); this.k = [-1, -1]; this.stack = [];
    let r = 7, x = 0;
    for (const ch of p) {
      if (ch === '/') { r--; x = 0; } else if (ch >= '1' && ch <= '8') x += +ch;
      else {
        const t = LET.indexOf(ch.toLowerCase()), col = ch === ch.toLowerCase() ? 1 : 0, sq = r * 16 + x++;
        this.b[sq] = t | col << 3; if (t === KING) this.k[col] = sq;
      }
    }
    this.side = s === 'b' ? 1 : 0;
    this.c = 0; for (const ch of c || '-') this.c |= ({ K: 1, Q: 2, k: 4, q: 8 })[ch] || 0;
    this.ep = e && e !== '-' ? sqOf(e) : -1;
    this.half = +h || 0; this.full = +f || 1;
    this.rehash();
  }
  rehash() {
    let a = 0, b = 0;
    for (let s = 0; s < 120; s++) if (!(s & 0x88) && this.b[s]) { a ^= Z[0][this.b[s] << 7 | s]; b ^= Z[1][this.b[s] << 7 | s]; }
    if (this.side) { a ^= ZS[0]; b ^= ZS[1]; }
    a ^= ZC[0][this.c]; b ^= ZC[1][this.c];
    if (this.ep >= 0) { a ^= ZE[0][this.ep]; b ^= ZE[1][this.ep]; }
    this.h0 = a; this.h1 = b;
  }
  fen() {
    let o = '';
    for (let r = 7; r >= 0; r--) {
      let n = 0;
      for (let x = 0; x < 8; x++) {
        const p = this.b[r * 16 + x];
        if (!p) { n++; continue; }
        if (n) { o += n; n = 0; }
        o += p >> 3 ? LET[p & 7] : LET[p & 7].toUpperCase();
      }
      if (n) o += n; if (r) o += '/';
    }
    const c = (this.c & 1 ? 'K' : '') + (this.c & 2 ? 'Q' : '') + (this.c & 4 ? 'k' : '') + (this.c & 8 ? 'q' : '');
    return `${o} ${this.side ? 'b' : 'w'} ${c || '-'} ${this.ep >= 0 ? sqName(this.ep) : '-'} ${this.half} ${this.full}`;
  }
  clone() { return new Pos(this.fen()); }

  attacked(s, by) {
    const b = this.b, c = by << 3;
    if (s < 0) return false;
    const d = by ? 16 : -16;
    for (const o of [d - 1, d + 1]) { const q = s + o; if (!(q & 0x88) && b[q] === (PAWN | c)) return true; }
    for (const o of DIRS[KNIGHT]) { const q = s + o; if (!(q & 0x88) && b[q] === (KNIGHT | c)) return true; }
    for (let i = 0; i < 8; i++) {
      const o = DIRS[QUEEN][i], diag = (o & 1) && o !== 1 && o !== -1;
      let q = s + o, n = 1;
      while (!(q & 0x88)) {
        const p = b[q];
        if (p) {
          if (p >> 3 === by) { const t = p & 7; if (t === QUEEN || t === (diag ? BISHOP : ROOK) || (n === 1 && t === KING)) return true; }
          break;
        }
        q += o; n++;
      }
    }
    return false;
  }
  inCheck(side = this.side) { return this.attacked(this.k[side], side ^ 1); }

  /* squares of `by` pieces that hit square s */
  attackers(s, by) {
    const b = this.b, out = [];
    for (let q = 0; q < 120; q++) if (!(q & 0x88) && b[q] && b[q] >> 3 === by && this.hits(q, s)) out.push(q);
    return out;
  }
  /* does the piece on q attack square s? */
  hits(q, s) {
    const p = this.b[q], t = p & 7, d = s - q;
    if (q === s) return false;
    if (t === PAWN) return p >> 3 ? d === -15 || d === -17 : d === 15 || d === 17;
    if (t === KNIGHT || t === KING) return DIRS[t].includes(d);
    for (const o of DIRS[t]) {
      let x = q + o;
      while (!(x & 0x88)) { if (x === s) return true; if (this.b[x]) break; x += o; }
    }
    return false;
  }

  gen(capsOnly) {
    const b = this.b, us = this.side, out = [];
    for (let s = 0; s < 120; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = b[s]; if (!p || p >> 3 !== us) continue;
      const t = p & 7;
      if (t === PAWN) {
        const d = us ? -16 : 16, last = us ? 0 : 7, home = us ? 6 : 1;
        for (const o of [d - 1, d + 1]) {
          const q = s + o; if (q & 0x88) continue;
          if (b[q] && b[q] >> 3 !== us) { if (q >> 4 === last) for (const pr of [QUEEN, KNIGHT, ROOK, BISHOP]) out.push(mv(s, q, pr, 0)); else out.push(mv(s, q, 0, 0)); }
          else if (q === this.ep && !b[q]) out.push(mv(s, q, 0, EP));
        }
        const q = s + d;
        if (!(q & 0x88) && !b[q]) {
          if (q >> 4 === last) for (const pr of capsOnly ? [QUEEN] : [QUEEN, KNIGHT, ROOK, BISHOP]) out.push(mv(s, q, pr, 0));
          else if (!capsOnly) { out.push(mv(s, q, 0, 0)); if (s >> 4 === home && !b[q + d]) out.push(mv(s, q + d, 0, DOUBLE)); }
        }
        continue;
      }
      const slide = t !== KNIGHT && t !== KING;
      for (const o of DIRS[t]) {
        let q = s + o;
        while (!(q & 0x88)) {
          if (b[q]) { if (b[q] >> 3 !== us) out.push(mv(s, q, 0, 0)); break; }
          if (!capsOnly) out.push(mv(s, q, 0, 0));
          if (!slide) break; q += o;
        }
      }
      if (t === KING && !capsOnly) {
        const row = us ? 112 : 0, them = us ^ 1, r = ROOK | us << 3;
        if (s === row + 4 && this.c & (us ? 12 : 3) && !this.attacked(s, them)) {
          if (this.c & (us ? 4 : 1) && b[row + 7] === r && !b[row + 5] && !b[row + 6] && !this.attacked(row + 5, them)) out.push(mv(s, row + 6, 0, CASTLE));
          if (this.c & (us ? 8 : 2) && b[row] === r && !b[row + 1] && !b[row + 2] && !b[row + 3] && !this.attacked(row + 3, them)) out.push(mv(s, row + 2, 0, CASTLE));
        }
      }
    }
    return out;
  }
  put(s, p) { this.b[s] = p; this.h0 ^= Z[0][p << 7 | s]; this.h1 ^= Z[1][p << 7 | s]; }
  lift(s) { const p = this.b[s]; this.b[s] = 0; this.h0 ^= Z[0][p << 7 | s]; this.h1 ^= Z[1][p << 7 | s]; return p; }
  make(m) {
    const f = from(m), t = to(m), fl = flag(m), us = this.side;
    const u = { m, cap: 0, c: this.c, ep: this.ep, half: this.half, h0: this.h0, h1: this.h1 };
    if (this.ep >= 0) { this.h0 ^= ZE[0][this.ep]; this.h1 ^= ZE[1][this.ep]; }
    const p = this.lift(f);
    if (fl === EP) u.cap = this.lift(t + (us ? 16 : -16)); else if (this.b[t]) u.cap = this.lift(t);
    this.put(t, promo(m) ? promo(m) | us << 3 : p);
    if ((p & 7) === KING) {
      this.k[us] = t;
      if (fl === CASTLE) { if (t > f) this.put(t - 1, this.lift(t + 1)); else this.put(t + 1, this.lift(t - 2)); }
    }
    this.h0 ^= ZC[0][this.c]; this.h1 ^= ZC[1][this.c];
    this.c &= CASTLE_MASK[f] & CASTLE_MASK[t];
    this.h0 ^= ZC[0][this.c]; this.h1 ^= ZC[1][this.c];
    this.ep = -1;
    if (fl === DOUBLE) { /* only record it when a pawn can really take, so repetitions compare equal */
      const foe = PAWN | (us ^ 1) << 3;
      if ((!(t - 1 & 0x88) && this.b[t - 1] === foe) || (!(t + 1 & 0x88) && this.b[t + 1] === foe)) {
        this.ep = (f + t) / 2; this.h0 ^= ZE[0][this.ep]; this.h1 ^= ZE[1][this.ep];
      }
    }
    this.half = (p & 7) === PAWN || u.cap ? 0 : this.half + 1;
    if (us) this.full++;
    this.side ^= 1; this.h0 ^= ZS[0]; this.h1 ^= ZS[1];
    this.stack.push(u);
    return u.cap;
  }
  undo() {
    const u = this.stack.pop(), m = u.m, f = from(m), t = to(m), fl = flag(m), b = this.b;
    this.side ^= 1; const us = this.side; if (us) this.full--;
    const p = promo(m) ? PAWN | us << 3 : b[t];
    b[t] = 0; b[f] = p;
    if (u.cap) b[fl === EP ? t + (us ? 16 : -16) : t] = u.cap;
    if ((p & 7) === KING) {
      this.k[us] = f;
      if (fl === CASTLE) { if (t > f) { b[t + 1] = b[t - 1]; b[t - 1] = 0; } else { b[t - 2] = b[t + 1]; b[t + 1] = 0; } }
    }
    this.c = u.c; this.ep = u.ep; this.half = u.half; this.h0 = u.h0; this.h1 = u.h1;
    return m;
  }
  pass() {
    this.stack.push({ pass: 1, ep: this.ep, half: this.half, h0: this.h0, h1: this.h1 });
    if (this.ep >= 0) { this.h0 ^= ZE[0][this.ep]; this.h1 ^= ZE[1][this.ep]; this.ep = -1; }
    this.side ^= 1; this.h0 ^= ZS[0]; this.h1 ^= ZS[1]; this.half++;
  }
  unpass() { const u = this.stack.pop(); this.side ^= 1; this.ep = u.ep; this.half = u.half; this.h0 = u.h0; this.h1 = u.h1; }

  ok(m) { const us = this.side; this.make(m); const bad = this.inCheck(us); this.undo(); return !bad; }
  legal(sq) { return this.gen().filter(m => (sq === undefined || from(m) === sq) && this.ok(m)); }
  find(u) { return this.legal().find(m => uci(m) === u) || 0; }

  san(m) {
    const f = from(m), t = to(m), p = this.b[f] & 7;
    let s;
    if (flag(m) === CASTLE) s = t > f ? 'O-O' : 'O-O-O';
    else {
      const x = this.b[t] || flag(m) === EP;
      if (p === PAWN) s = (x ? sqName(f)[0] + 'x' : '') + sqName(t) + (promo(m) ? '=' + LET[promo(m)].toUpperCase() : '');
      else {
        const rivals = this.legal().filter(n => n !== m && to(n) === t && from(n) !== f && (this.b[from(n)] & 7) === p);
        let d = '';
        if (rivals.length) {
          if (!rivals.some(n => (from(n) & 7) === (f & 7))) d = sqName(f)[0];
          else if (!rivals.some(n => from(n) >> 4 === f >> 4)) d = sqName(f)[1];
          else d = sqName(f);
        }
        s = LET[p].toUpperCase() + d + (x ? 'x' : '') + sqName(t);
      }
    }
    this.make(m);
    if (this.inCheck()) s += this.legal().length ? '+' : '#';
    this.undo();
    return s;
  }
  parse(s) { const clean = x => x.replace(/[+#!?]/g, ''); return this.legal().find(m => clean(this.san(m)) === clean(s)) || 0; }

  repeats() {
    let n = 0;
    for (let i = this.stack.length - 1, lim = Math.max(0, this.stack.length - this.half); i >= lim; i--) if (this.stack[i].h0 === this.h0 && this.stack[i].h1 === this.h1) n++;
    return n;
  }
  bare() {
    let minor = 0;
    for (let s = 0; s < 120; s++) {
      if (s & 0x88) continue; const t = this.b[s] & 7;
      if (t === PAWN || t === ROOK || t === QUEEN) return false;
      if (t === KNIGHT || t === BISHOP) minor++;
    }
    return minor <= 1;
  }
  /* '' while the game goes on */
  result() {
    if (!this.legal().length) return this.inCheck() ? 'checkmate' : 'stalemate';
    if (this.bare()) return 'material';
    if (this.half >= 100) return 'fifty';
    if (this.repeats() >= 2) return 'repetition';
    return '';
  }
  material(side) { let n = 0; for (let s = 0; s < 120; s++) if (!(s & 0x88) && this.b[s] && this.b[s] >> 3 === side) n += VAL[this.b[s] & 7]; return n; }

  /* Best material result for the side to move of taking on s (0 = leave it). Respects pins. */
  exchange(s) {
    let best = null, bv = 99999;
    for (const m of this.gen(true)) {
      if (to(m) !== s) continue;
      const v = (this.b[from(m)] & 7) === KING ? 9999 : VAL[this.b[from(m)] & 7];
      if (v < bv && this.ok(m)) { bv = v; best = m; }
    }
    if (!best) return 0;
    const got = VAL[this.b[s] & 7] + (promo(best) ? VAL[promo(best)] - 100 : 0);
    this.make(best); const back = this.exchange(s); this.undo();
    return Math.max(0, got - back);
  }
  /* Material result of one capture or move once exchanges on its square finish. */
  see(m) {
    const cap = flag(m) === EP ? 100 : VAL[this.b[to(m)] & 7];
    const got = cap + (promo(m) ? VAL[promo(m)] - 100 : 0);
    this.make(m); const back = this.exchange(to(m)); this.undo();
    return got - back;
  }
  /* Pieces of `side` the other side could win right now: [{sq, gain}] biggest first. */
  loose(side) {
    const flip = this.side === side; if (flip) this.pass();
    const out = [];
    if (!this.inCheck(side)) for (let s = 0; s < 120; s++) {
      const p = this.b[s];
      if (s & 0x88 || !p || p >> 3 !== side || (p & 7) === KING) continue;
      const g = this.exchange(s); if (g > 0) out.push({ sq: s, gain: g });
    }
    if (flip) this.unpass();
    return out.sort((a, b) => b.gain - a.gain);
  }
}

/* ---------- evaluation ---------- */
const T = {
  1: '0 0 0 0 0 0 0 0 50 50 50 50 50 50 50 50 10 10 20 30 30 20 10 10 5 5 10 27 27 10 5 5 0 0 0 25 25 0 0 0 5 -5 -10 0 0 -10 -5 5 5 10 10 -25 -25 10 10 5 0 0 0 0 0 0 0 0',
  2: '-50 -40 -30 -30 -30 -30 -40 -50 -40 -20 0 0 0 0 -20 -40 -30 0 10 15 15 10 0 -30 -30 5 15 20 20 15 5 -30 -30 0 15 20 20 15 0 -30 -30 5 10 15 15 10 5 -30 -40 -20 0 5 5 0 -20 -40 -50 -40 -30 -30 -30 -30 -40 -50',
  3: '-20 -10 -10 -10 -10 -10 -10 -20 -10 0 0 0 0 0 0 -10 -10 0 5 10 10 5 0 -10 -10 5 5 10 10 5 5 -10 -10 0 10 10 10 10 0 -10 -10 10 10 10 10 10 10 -10 -10 5 0 0 0 0 5 -10 -20 -10 -10 -10 -10 -10 -10 -20',
  4: '0 0 0 0 0 0 0 0 5 10 10 10 10 10 10 5 -5 0 0 0 0 0 0 -5 -5 0 0 0 0 0 0 -5 -5 0 0 0 0 0 0 -5 -5 0 0 0 0 0 0 -5 -5 0 0 0 0 0 0 -5 0 0 0 5 5 0 0 0',
  5: '-20 -10 -10 -5 -5 -10 -10 -20 -10 0 0 0 0 0 0 -10 -10 0 5 5 5 5 0 -10 -5 0 5 5 5 5 0 -5 0 0 5 5 5 5 0 -5 -10 5 5 5 5 5 0 -10 -10 0 5 0 0 0 0 -10 -20 -10 -10 -5 -5 -10 -10 -20',
  6: '-30 -40 -40 -50 -50 -40 -40 -30 -30 -40 -40 -50 -50 -40 -40 -30 -30 -40 -40 -50 -50 -40 -40 -30 -30 -40 -40 -50 -50 -40 -40 -30 -20 -30 -30 -40 -40 -30 -30 -20 -10 -20 -20 -20 -20 -20 -20 -10 20 20 0 0 0 0 20 20 20 30 10 0 0 10 30 20',
  7: '-50 -40 -30 -20 -20 -30 -40 -50 -30 -20 -10 0 0 -10 -20 -30 -30 -10 20 30 30 20 -10 -30 -30 -10 30 40 40 30 -10 -30 -30 -10 30 40 40 30 -10 -30 -30 -10 20 30 30 20 -10 -30 -30 -30 0 0 0 0 -30 -30 -50 -30 -30 -30 -30 -30 -30 -50'
};
const PST = []; /* PST[type][colour * 128 + sq] */
for (const t in T) {
  const a = T[t].split(' ').map(Number), o = new Int16Array(256);
  for (let r = 0; r < 8; r++) for (let x = 0; x < 8; x++) { o[r * 16 + x] = a[(7 - r) * 8 + x]; o[128 + r * 16 + x] = a[r * 8 + x]; }
  PST[t] = o;
}
const PASSED = [0, 5, 10, 20, 38, 65, 105, 0];
const pf = [new Int8Array(10), new Int8Array(10)], back = [new Int8Array(10), new Int8Array(10)], front = [new Int8Array(10), new Int8Array(10)];

function evaluate(p) {
  const b = p.b, mat = [0, 0], pos = [0, 0], np = [0, 0], bish = [0, 0], pawns = [[], []];
  for (let c = 0; c < 2; c++) { pf[c].fill(0); back[c].fill(9); front[c].fill(-1); }
  for (let s = 0; s < 120; s++) {
    if (s & 0x88) { s += 7; continue; }
    const q = b[s]; if (!q || (q & 7) !== PAWN) continue;
    const c = q >> 3, x = (s & 7) + 1, r = s >> 4; pf[c][x]++; pawns[c].push(s);
    if (r < back[c][x]) back[c][x] = r; if (r > front[c][x]) front[c][x] = r;
  }
  for (let s = 0; s < 120; s++) {
    if (s & 0x88) { s += 7; continue; }
    const q = b[s]; if (!q) continue;
    const c = q >> 3, t = q & 7;
    if (t === KING) continue;
    mat[c] += VAL[t]; pos[c] += PST[t][c << 7 | s];
    if (t === PAWN) continue;
    np[c] += VAL[t];
    if (t === BISHOP) bish[c]++;
    if (t !== KNIGHT) {
      let n = 0; for (const o of DIRS[t]) { let x = s + o; while (!(x & 0x88)) { n++; if (b[x]) break; x += o; } }
      pos[c] += t === QUEEN ? n : t === ROOK ? n * 2 : n * 3;
    }
    if (t === ROOK) { const x = (s & 7) + 1; if (!pf[c][x]) pos[c] += pf[c ^ 1][x] ? 10 : 20; }
  }
  const phase = Math.min(1, (np[0] + np[1]) / 5200);
  for (let c = 0; c < 2; c++) {
    if (bish[c] > 1) pos[c] += 30;
    const e = c ^ 1;
    for (const s of pawns[c]) {
      const x = (s & 7) + 1, r = s >> 4;
      if (pf[c][x] > 1) pos[c] -= 8;
      if (!pf[c][x - 1] && !pf[c][x + 1]) pos[c] -= 10;
      const free = c ? back[e][x] >= r && back[e][x - 1] >= r && back[e][x + 1] >= r : front[e][x] <= r && front[e][x - 1] <= r && front[e][x + 1] <= r;
      if (free) pos[c] += PASSED[c ? 7 - r : r] * (1.6 - phase * .8);
    }
    const k = p.k[c]; if (k < 0) continue;
    pos[c] += PST[6][c << 7 | k] * phase + PST[7][c << 7 | k] * (1 - phase);
    if (phase > .4) {
      const x = (k & 7) + 1, d = c ? -16 : 16;
      for (let i = x - 1; i <= x + 1; i++) { if (i < 1 || i > 8) continue; if (!pf[c][i]) pos[c] -= 14 * phase; }
      for (const o of [d - 1, d, d + 1]) { const q = k + o; if (!(q & 0x88) && b[q] === (PAWN | c << 3)) pos[c] += 8 * phase; }
    }
  }
  /* drive a bare king to the edge */
  for (let c = 0; c < 2; c++) {
    const e = c ^ 1;
    if (np[e] === 0 && !pawns[e].length && mat[c] >= 500 && p.k[0] >= 0 && p.k[1] >= 0) {
      const k = p.k[e], q = p.k[c], x = k & 7, r = k >> 4;
      pos[c] += 12 * (Math.max(3 - x, x - 4) + Math.max(3 - r, r - 4)) + 6 * (14 - Math.abs(x - (q & 7)) - Math.abs(r - (q >> 4)));
    }
  }
  const s = mat[0] + pos[0] - mat[1] - pos[1];
  return Math.round(p.side ? -s : s) + 8;
}

/* ---------- search ---------- */
const TT = 1 << 18;
const tk = new Int32Array(TT), tm = new Int32Array(TT), ts = new Int16Array(TT), td = new Int8Array(TT), tf = new Uint8Array(TT);
const clock = () => (root.performance || Date).now();
let P, nodes, stopAt, halted, killers, hist, pv;

const score = (m, tt, ply) => {
  if (m === tt) return 1e9;
  const c = P.b[to(m)] & 7;
  if (c || promo(m)) return 1e8 + VAL[c] * 16 - (P.b[from(m)] & 7) + VAL[promo(m)];
  if (killers[ply] && (killers[ply][0] === m || killers[ply][1] === m)) return 1e7;
  return hist[m & 16383] || 0;
};
function order(ms, tt, ply) { const k = new Map(); for (const m of ms) k.set(m, score(m, tt, ply)); return ms.sort((a, b) => k.get(b) - k.get(a)); }

function quiet(a, b, ply) {
  pv[ply] = [];
  if (!(++nodes & 1023) && clock() > stopAt) { halted = true; return 0; }
  const chk = ply < 40 && P.inCheck();
  let best = -MATE + ply;
  if (!chk) { best = evaluate(P); if (best >= b || ply > 60) return best; if (best > a) a = best; }
  const us = P.side; let any = false;
  for (const m of order(P.gen(!chk), 0, ply)) {
    if (!chk && !promo(m) && best + VAL[P.b[to(m)] & 7] + 200 < a && flag(m) !== EP) continue;
    P.make(m);
    if (P.inCheck(us)) { P.undo(); continue; }
    any = true;
    const v = -quiet(-b, -a, ply + 1);
    P.undo(); if (halted) return 0;
    if (v > best) { best = v; if (v > a) { a = v; pv[ply] = [m, ...pv[ply + 1]]; } if (v >= b) break; }
  }
  if (chk && !any) return -MATE + ply;
  return best;
}
function search(d, a, b, ply, nul) {
  pv[ply] = [];
  if (!(++nodes & 1023) && clock() > stopAt) { halted = true; return 0; }
  if (P.half >= 100 || P.repeats()) return 0;
  const chk = P.inCheck(); if (chk) d++;
  if (d <= 0) return quiet(a, b, ply);
  const wide = b - a > 1, i = P.h0 & TT - 1;
  let tt = 0;
  if (tk[i] === P.h1 && tf[i]) {
    tt = tm[i];
    if (!wide && td[i] >= d) {
      let v = ts[i]; if (v > 29000) v -= ply; else if (v < -29000) v += ply;
      if (tf[i] === 1 || (tf[i] === 2 && v >= b) || (tf[i] === 3 && v <= a)) return v;
    }
  }
  const us = P.side;
  if (!wide && nul && !chk && d >= 3 && b < 29000 && P.material(us) > 1300 && evaluate(P) >= b) {
    P.pass(); const v = -search(d - 3, -b, -b + 1, ply + 1, false); P.unpass();
    if (halted) return 0; if (v >= b) return b;
  }
  let best = -MATE, bm = 0, n = 0; const a0 = a;
  for (const m of order(P.gen(), tt, ply)) {
    const calm = !P.b[to(m)] && !promo(m);
    P.make(m);
    if (P.inCheck(us)) { P.undo(); continue; }
    n++; let v;
    if (n === 1) v = -search(d - 1, -b, -a, ply + 1, true);
    else {
      const r = d >= 3 && n > 4 && calm && !chk ? (n > 12 ? 2 : 1) : 0;
      v = -search(d - 1 - r, -a - 1, -a, ply + 1, true);
      if (!halted && v > a && (r || v < b)) v = -search(d - 1, -b, -a, ply + 1, true);
    }
    P.undo(); if (halted) return 0;
    if (v > best) {
      best = v; bm = m;
      if (v > a) { a = v; pv[ply] = [m, ...(pv[ply + 1] || [])]; }
      if (v >= b) { if (calm) { const k = killers[ply] || (killers[ply] = [0, 0]); if (k[0] !== m) { k[1] = k[0]; k[0] = m; } hist[m & 16383] = (hist[m & 16383] || 0) + d * d; } break; }
    }
  }
  if (!n) return chk ? -MATE + ply : 0;
  let v = best; if (v > 29000) v += ply; else if (v < -29000) v -= ply;
  tk[i] = P.h1; tm[i] = bm; ts[i] = v; td[i] = d; tf[i] = best >= b ? 2 : best > a0 ? 1 : 3;
  return best;
}
/* Position from a start FEN plus moves, so repetitions are known. */
function setup(q) { const p = new Pos(q.fen); for (const u of q.moves || []) p.make(p.find(u)); return p; }

function reset(p, ms) { P = p; nodes = 0; halted = false; killers = []; hist = {}; pv = []; stopAt = ms; }
function rootMove(m, d, a, b) { P.make(m); const v = -search(d - 1, -b, -a, 1, true); P.undo(); return { m, score: v, pv: [m, ...(pv[1] || [])] }; }

/* q: {fen, moves, time, depth, multi, only} -> {depth, lines:[{move, score, pv}]} best first */
function analyse(q) {
  reset(setup(q), Infinity);
  let ms = P.legal(); if (q.only) ms = ms.filter(m => q.only.includes(uci(m)));
  if (!ms.length) return { depth: 0, lines: [] };
  const end = clock() + (q.time || 500), max = q.depth || 24, multi = Math.min(q.multi || 1, ms.length);
  let out = [], done = 0;
  for (let d = 1; d <= max; d++) {
    stopAt = d <= (q.min || 3) ? Infinity : end;
    const found = [];
    for (let k = 0; k < multi; k++) {
      let a = -MATE, best = null;
      for (const m of ms) {
        if (found.some(l => l.m === m)) continue;
        let l;
        if (!best) l = rootMove(m, d, -MATE, MATE);
        else { l = rootMove(m, d, a, a + 1); if (!halted && l.score > a) l = rootMove(m, d, a, MATE); }
        if (halted) break;
        if (!best || l.score > best.score) { best = l; a = l.score; }
      }
      if (halted) break;
      found.push(best);
    }
    if (halted) break;
    out = found; done = d;
    ms = [...found.map(l => l.m), ...ms.filter(m => !found.some(l => l.m === m))];
    if (clock() > end || (multi === 1 && Math.abs(out[0].score) > MATE - d - 1)) break;
  }
  return { depth: done, nodes, lines: out.sort((a, b) => b.score - a.score).map(l => ({ move: uci(l.m), score: l.score, pv: l.pv.map(uci) })) };
}
/* every legal move scored to a fixed depth */
function scoreAll(q) {
  reset(setup(q), Infinity);
  return P.legal().map(m => { const l = rootMove(m, q.depth, -MATE, MATE); return { move: uci(m), score: l.score }; });
}

/* ---------- opponents ----------
   blind: how often the player fails to look at the reply and just does what looks good.
   Weak levels go wrong the way people do, never by picking a random move. */
const LEVELS = [
  { name: 'First steps', note: 'Often forgets to look at your reply', blind: .5, depth: 1, noise: 110 },
  { name: 'Beginner', note: 'Sees simple captures, misses many threats', blind: .3, depth: 2, noise: 80 },
  { name: 'Casual', note: 'Plays sensibly, slips now and then', blind: .16, depth: 2, noise: 50 },
  { name: 'Intermediate', note: 'Punishes loose pieces', blind: .07, depth: 3, noise: 32 },
  { name: 'Advanced', note: 'Finds short tactics', blind: .02, depth: 4, noise: 18 },
  { name: 'Strong', note: 'A step between Advanced and Expert', blind: 0, time: 350, multi: 4, noise: 12 },
  { name: 'Expert', note: 'The best this engine can do', blind: 0, time: 900, noise: 0 }
];
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2832 * Math.random());
function pick(q) {
  const L = LEVELS[q.level];
  const p = setup(q);
  let list;
  if (L.time) list = analyse({ ...q, time: L.time, multi: L.multi || 1 }).lines;
  else if (Math.random() < L.blind) { /* looks good at first sight: grabs, checks, natural squares, no reply considered */
    list = p.legal().map(m => {
      p.make(m); const s = -evaluate(p), chk = p.inCheck(); p.undo();
      return { move: uci(m), score: s + (chk ? 40 : 0) };
    });
  } else list = scoreAll({ ...q, depth: L.depth });
  for (const l of list) l.score += gauss() * L.noise;
  return list.sort((a, b) => b.score - a.score)[0].move;
}

const api = { Pos, START, MATE, VAL, LET, LEVELS, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, DIRS, EP, CASTLE, DOUBLE,
  sqName, sqOf, from, to, promo, flag, uci, evaluate, analyse, scoreAll, pick, setup };
root.Engine = api;
if (typeof module !== 'undefined') module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
