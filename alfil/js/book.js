/* Opening names and lines. `Book.name(sans)` gives the deepest known name for a game. */
(function (root) {
'use strict';
const LINES = `King's Pawn|e4
Queen's Pawn|d4
English Opening|c4
Réti Opening|Nf3
Open Game|e4 e5
Vienna Game|e4 e5 Nc3
King's Gambit|e4 e5 f4
Centre Game|e4 e5 d4
Bishop's Opening|e4 e5 Bc4
Petrov Defence|e4 e5 Nf3 Nf6
Philidor Defence|e4 e5 Nf3 d6
Scotch Game|e4 e5 Nf3 Nc6 d4
Four Knights Game|e4 e5 Nf3 Nc6 Nc3 Nf6
Ruy Lopez|e4 e5 Nf3 Nc6 Bb5
Ruy Lopez, Morphy Defence|e4 e5 Nf3 Nc6 Bb5 a6
Ruy Lopez, Berlin Defence|e4 e5 Nf3 Nc6 Bb5 Nf6
Italian Game|e4 e5 Nf3 Nc6 Bc4
Giuoco Piano|e4 e5 Nf3 Nc6 Bc4 Bc5
Evans Gambit|e4 e5 Nf3 Nc6 Bc4 Bc5 b4
Two Knights Defence|e4 e5 Nf3 Nc6 Bc4 Nf6
Sicilian Defence|e4 c5
Sicilian, Open|e4 c5 Nf3 d6 d4 cxd4 Nxd4
Sicilian, Najdorf|e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6
Sicilian, Dragon|e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6
French Defence|e4 e6
French, Advance|e4 e6 d4 d5 e5
French, Exchange|e4 e6 d4 d5 exd5
Caro-Kann Defence|e4 c6
Caro-Kann, Advance|e4 c6 d4 d5 e5
Caro-Kann, Exchange|e4 c6 d4 d5 exd5 cxd5
Scandinavian Defence|e4 d5
Pirc Defence|e4 d6
Alekhine Defence|e4 Nf6
Queen's Gambit|d4 d5 c4
Queen's Gambit Declined|d4 d5 c4 e6
Queen's Gambit Accepted|d4 d5 c4 dxc4
Slav Defence|d4 d5 c4 c6
London System|d4 d5 Bf4
London System|d4 d5 Nf3 Nf6 Bf4
London System|d4 Nf6 Bf4
King's Indian Defence|d4 Nf6 c4 g6 Nc3 Bg7
Grünfeld Defence|d4 Nf6 c4 g6 Nc3 d5
Nimzo-Indian Defence|d4 Nf6 c4 e6 Nc3 Bb4
Queen's Indian Defence|d4 Nf6 c4 e6 Nf3 b6
Dutch Defence|d4 f5`.split('\n').map(l => { const [n, m] = l.split('|'); return { n, m: m.split(' ') }; });

/* Openings the learner can ask the coach to play. side: who the line belongs to (0 white, 1 black). */
const CHOICES = [
  { id: 'italian', name: 'Italian Game', side: 0, m: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O' },
  { id: 'ruy', name: 'Ruy Lopez', side: 0, m: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6' },
  { id: 'london', name: 'London System', side: 0, m: 'd4 d5 Bf4 Nf6 e3 e6 Nf3 c5 c3 Nc6 Nbd2 Bd6 Bg3' },
  { id: 'qg', name: "Queen's Gambit", side: 0, m: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3' },
  { id: 'sicilian', name: 'Sicilian Defence', side: 1, m: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6' },
  { id: 'french', name: 'French Defence', side: 1, m: 'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6' },
  { id: 'caro', name: 'Caro-Kann Defence', side: 1, m: 'e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 c3 Nf6 Bf4 Bg4' },
  { id: 'kid', name: "King's Indian Defence", side: 1, m: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5' }
].map(c => ({ ...c, m: c.m.split(' ') }));

const strip = s => s.replace(/[+#]/g, '');
const fits = (line, sans) => sans.length < line.length && sans.every((s, i) => strip(s) === line[i]);
root.Book = {
  LINES, CHOICES,
  name(sans) { let best = ''; let n = 0; for (const l of LINES) if (l.m.length <= sans.length && l.m.length > n && l.m.every((x, i) => x === strip(sans[i]))) { best = l.n; n = l.m.length; } return best; },
  /* next book move in SAN, or '' */
  next(sans, choice, any) {
    const c = choice && CHOICES.find(c => c.id === choice);
    if (c && fits(c.m, sans)) return c.m[sans.length];
    if (!any) return '';
    const o = [...CHOICES.map(c => c.m), ...LINES.map(l => l.m)].filter(m => fits(m, sans));
    return o.length ? o[Math.random() * o.length | 0][sans.length] : '';
  }
};
if (typeof module !== 'undefined') module.exports = root.Book;
})(typeof self !== 'undefined' ? self : globalThis);
