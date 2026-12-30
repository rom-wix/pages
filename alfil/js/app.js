/* Alfil: screens and game flow. */
(function () {
'use strict';
const E = Engine, C = Coach, { Pos, uci, from, to, promo, sqOf } = E, LET = E.LET;
const app = document.getElementById('app'), sheet = document.getElementById('sheet'), live = document.getElementById('live');
const S = () => Store.s, coach = () => C.COACHES[S().coach];
const ic = (k, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${Art.icons[k]}</svg>`;
const pc = (p, w = 1) => `<svg class="${w ? 'w' : 'b'}" viewBox="1.7 1.8 41.6 41.6" aria-hidden="true">${Art.pieces[p]}</svg>`;
const face = (k = S().coach, worry) => `<svg class="face ${worry ? 'worry' : ''}" viewBox="0 0 200 200" role="img" aria-label="${C.COACHES[k].name} ${C.COACHES[k].kind}">${Art.coaches[k]}</svg>`;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const btn = (d, t, cls = '', icon = '') => `<button class="btn ${cls}" data-do="${d}">${icon ? ic(icon) : ''}${t}</button>`;
const row = (d, icon, t, n, end = ic('next'), cls = '') => `<button class="row ${cls}" data-do="${d}"><i>${icon}</i><span><strong>${t}</strong>${n ? `<small>${n}</small>` : ''}</span><em class="${end.includes('Done') ? 'good' : ''}">${end}</em></button>`;
const tap = (d, i, l) => `<button class="tap" data-do="${d}" aria-label="${l}">${ic(i)}</button>`;
const many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const wait = ms => new Promise(r => setTimeout(r, ms));
const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const when = t => { const d = Math.round((new Date(t).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5); return d <= 0 ? 'later today' : d === 1 ? 'tomorrow' : `in ${d} days`; };

/* ---------- engine in a worker, with a fallback ---------- */
const jobs = new Map(); let worker = null, jobN = 0;
const local = (fn, q) => new Promise((r, j) => setTimeout(() => { try { r(E[fn](q)); } catch (e) { j(e); } }, 30));
function dropWorker() { worker = null; for (const [k, j] of jobs) { jobs.delete(k); local(j.fn, j.q).then(j.r, j.x); } }
try {
  worker = new Worker('js/worker.js');
  worker.onmessage = e => { const j = jobs.get(e.data.id); if (!j) return; jobs.delete(e.data.id); e.data.err ? j.x(Error(e.data.err)) : j.r(e.data.out); };
  worker.onerror = e => { e.preventDefault(); dropWorker(); };
} catch (e) { worker = null; }
const ask = (fn, q) => worker ? new Promise((r, x) => { const i = ++jobN; jobs.set(i, { fn, q, r, x }); worker.postMessage({ id: i, fn, q }); }) : local(fn, q);

/* ---------- sound and speech ---------- */
let ctx = null;
function knock(kind) {
  if (!S().sound) return;
  try {
    ctx = ctx || new (self.AudioContext || self.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume();
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(), f = { move: 210, cap: 150, good: 520, bad: 120 }[kind] || 210;
    o.type = kind === 'good' ? 'sine' : 'triangle'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(kind === 'good' ? f * 1.5 : f * .5, t + .09);
    g.gain.setValueAtTime(.22, t); g.gain.exponentialRampToValueAtTime(.001, t + (kind === 'good' ? .25 : .11)); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + .3);
  } catch (e) { /* no audio here */ }
}
const canSpeak = 'speechSynthesis' in self;
const hushNow = () => { if (canSpeak) try { speechSynthesis.cancel(); } catch (e) { /* ignore */ } };
function speak(html) {
  const text = C.spoken(html.replace(/<\/p>/g, ' ')); live.textContent = text;
  if (!S().voice || !canSpeak) return;
  try { hushNow(); const u = new SpeechSynthesisUtterance(text), k = coach(); u.lang = 'en-GB'; u.pitch = k.pitch; u.rate = k.rate; speechSynthesis.speak(u); } catch (e) { /* ignore */ }
}

/* ---------- theme ---------- */
const hostTheme = document.documentElement.dataset.theme;
let forced = false;
function theme() {
  const t = S().theme, r = document.documentElement;
  if (t !== 'system') { r.dataset.theme = t; forced = true; } else if (forced) { if (hostTheme) r.dataset.theme = hostTheme; else delete r.dataset.theme; forced = false; }
  document.querySelector('meta[name=theme-color]').content = getComputedStyle(r).getPropertyValue('--paper').trim();
}

/* ---------- sheet ---------- */
let backTo = null;
function openSheet(h, label = 'Dialog') {
  backTo = document.activeElement; sheet.innerHTML = `<div role="dialog" aria-modal="true" aria-label="${label}" tabindex="-1">${h}</div>`; sheet.hidden = false; app.inert = true; sheet.firstChild.focus();
}
function shut() { if (sheet.hidden) return; sheet.hidden = true; sheet.innerHTML = ''; app.inert = false; pickPromo = null; if (backTo && backTo.isConnected) backTo.focus(); }
sheet.addEventListener('click', e => { if (e.target === sheet) { if (pickPromo) { shut(); refresh(); } else shut(); } });

/* one legal move, or a choice of promotion piece */
let pickPromo = null;
function choose(ms, go) {
  if (ms.length === 1) return go(ms[0]);
  const w = from(ms[0]) >> 4 === 6;
  openSheet(`<h1>Promote to</h1><div class="promo">${ms.map((m, i) => `<button data-do="promo:${i}">${pc(LET[promo(m)].toUpperCase(), w)}${C.NAME[promo(m)]}</button>`).join('')}</div>`, 'Choose a piece');
  pickPromo = i => { const m = ms[i]; pickPromo = null; shut(); go(m); };
}

/* ---------- navigation ---------- */
let here = '', arg = null, B = null, tok = 0;
const VIEWS = {};
const FIXED = ['home', 'lessons', 'practice', 'progress'];
function go(v, a = null, replace) {
  arg = a; const h = '#' + v;
  if (location.hash === h) return show(v);
  try { history[replace ? 'replaceState' : 'pushState'](null, '', h); } catch (e) { /* framed */ }
  show(v);
}
function show(v) {
  if (!S().ready && v !== 'welcome') v = 'welcome';
  if (!VIEWS[v]) v = 'home';
  const same = v === here; tok++; hushNow(); shut(); here = v; B = null; app.className = ''; VIEWS[v](); app.classList.toggle('still', same && !app.classList.contains('play')); theme();
}
addEventListener('hashchange', () => { const v = location.hash.slice(1) || 'home'; if (v !== here) show(v); });
addEventListener('popstate', () => { const v = location.hash.slice(1) || 'home'; if (v !== here) show(v); });
const refresh = () => { if (here === 'game' && G) drawGame(); else if (P) drawPuzzle(); };
const tabs = a => { const n = Store.due().length; return `<nav class="tabs" aria-label="Main">${[['home', 'Home', 'home'], ['game', 'Play', 'pawn'], ['practice', 'Practice', 'practice'], ['lessons', 'Lessons', 'lessons']].map(([k, t, i]) => `<button data-do="go:${k}" ${a === k ? 'aria-current="page"' : ''}><span>${ic(i)}${k === 'practice' && n ? `<i>${n}<b class="hush"> due</b></i>` : ''}</span>${t}</button>`).join('')}</nav>`; };
const portrait = (bad, cls = '', k) => `<div class="portrait ${cls}">${face(k, bad)}</div>`;
const head = (t, s) => `<header class="head"><div><h1>${t}</h1><p>${s}</p></div>${portrait(false, 'sm')}</header>`;
const topbar = (t, s, end = '', back = 'back') => `<header class="top">${tap(back, 'back', 'Back')}<div><h1>${t}</h1>${s ? `<p>${s}</p>` : ''}</div>${end}</header>`;
/* the coach's corner: portrait with keys under it, and beside it what is said, with the replies you can give */
const key = (d, i, l, off) => `<button class="key" data-do="${d}" aria-label="${l}" ${off ? 'disabled' : ''}>${ic(i)}</button>`;
const keys = h => `<div class="keys">${h}</div>`;
const bub = (h, bad) => `<div class="bub ${bad ? 'bad' : ''}"><div class="in">${bad ? `<p class="warn">${ic('warn')}${bad === true ? 'Careful' : bad}</p>` : ''}${h}</div></div>`;
const ch = (d, t, off, cls = '') => `<button class="ch ${cls}" data-do="${d}" ${off ? 'disabled' : ''}>${t}</button>`;
const chs = h => `<div class="chs">${h}</div>`;
const corner = say => `<section class="desk fixed"><div class="who">${portrait()}</div><div class="says">${bub(`<p>${say}</p>`)}</div></section>`;
const shell = (p, tab) => `<section class="desk"><div class="who" id="${p}-who"></div><div class="says" id="${p}-say"></div></section><div class="strip" id="${p}-strip"></div>${bwrap}<div class="status" id="${p}-status"></div>${tabs(tab)}`;
const fill = (el, h) => { if (el.__h !== h) { el.innerHTML = h; el.__h = h; } if (el.classList.contains('says')) more(el); };
/* a comment too long for its card scrolls; fade its last line and show a mark until the end is reached */
const more = el => { const i = el.querySelector('.bub .in'); if (!i) return; const f = () => i.parentNode.classList.toggle('more', i.scrollHeight - i.scrollTop - i.clientHeight > 4); i.onscroll = f; requestAnimationFrame(f); };
const thinking = '<p class="think" aria-label="Thinking"><i></i><i></i><i></i></p>';
const mountBoard = fn => { B = new Board(document.getElementById('board'), fn); };
const bwrap = '<div class="bwrap"><div id="board"></div></div>';

/* ---------- welcome ---------- */
VIEWS.welcome = () => {
  app.innerHTML = `<header class="mast"><h1>Alfil</h1></header>${corner(coach().hi)}
  <main><h2>Have you played chess before?</h2>${row('start:new', pc('P'), "I'm new", 'Start with how each piece moves')}${row('start:some', pc('N'), 'I know the moves', 'Go straight to a coached game')}
  ${canSpeak ? toggle('voice', 'Read comments aloud') : ''}</main>`;
};
const toggle = (k, t) => `<button class="tog" role="switch" aria-checked="${!!S()[k]}" data-do="set:${k}">${t}<i></i></button>`;

/* ---------- home ---------- */
const nextLesson = () => {
  const open = Lessons.LESSONS.filter(l => !(S().lessons[l.id] || {}).done && (l.free || Store.coaching())), recent = lastKind(), rec = recent && open.find(l => l.id === C.KINDS[recent].lesson);
  return rec || open[0] || null;
};
const lastKind = () => { const c = {}; for (const g of S().games.filter(g => g.coached).slice(-5)) for (const n of g.notes) if (n.g === 'mistake') c[n.kind] = (c[n.kind] || 0) + 1; return Object.keys(c).sort((a, b) => c[b] - c[a])[0]; };
function levelIdea() {
  const g = S().games.filter(g => g.level === S().level && g.level !== undefined).slice(-3);
  if (g.length < 3 || S().ask.level === g[2].id) return 0;
  const wins = g.filter(x => x.won === 1).length, slips = g.reduce((n, x) => n + x.notes.filter(k => k.g === 'mistake').length, 0) / 3;
  if (wins >= 2 && S().level < 6) return { to: S().level + 1, why: `You won ${wins} of your last 3 games`, id: g[2].id };
  if (wins === 0 && slips >= 3 && S().level > 0) return { to: S().level - 1, why: 'Your last 3 games were an uphill climb', id: g[2].id };
  return 0;
}
VIEWS.home = () => {
  const s = S(), g = s.game, due = Store.due().length, l = nextLesson(), idea = levelIdea(), last = s.games[s.games.length - 1];
  let say, main;
  if (g) { say = g.wait ? 'We stopped on a tricky moment. Shall we look at it together?' : "Our game is just as you left it. Shall we carry on?"; main = btn('go:game', `Continue game, move ${(g.moves.length >> 1) + 1}`, '', 'play'); }
  else if (due) { say = `I kept ${due === 1 ? 'a mistake' : many(due, 'mistake')} from your games. A few minutes on ${due === 1 ? 'it' : 'those'} is worth more than another game.`; main = btn('go:practice', `Practice ${many(due, 'mistake')}`, '', 'practice'); }
  else if (!s.games.length && s.level === 0 && l) { say = "Let's learn how the pieces move. It only takes a few minutes."; main = btn('lesson:' + l.id, l.title, '', 'lessons'); }
  else { say = last ? (last.won === 1 ? 'You won last time. Ready to go again?' : 'Ready for another game? I have a good feeling about it.') : "Shall we play? I'll talk you through every move."; main = btn('new', 'Play a game', '', 'play'); }
  const left = Store.coaching() ? 'with coaching' : Store.freeLeft() ? many(Store.freeLeft(), 'coached game') + ' left' : 'without coaching';
  app.innerHTML = `<header class="mast"><h1>Alfil</h1>${tap('go:options', 'settings', 'Settings')}</header>${corner(say)}
  <main>${main}${idea ? `<div class="row hot"><span><strong>Try the ${E.LEVELS[idea.to].name} level?</strong><small>${idea.why}. Your level only changes if you say so.</small></span><button class="btn" data-do="level:${idea.to}">Switch</button><button class="tap" data-do="nolevel" aria-label="Keep my level">${ic('close')}</button></div>` : ''}
  ${g || due || (!s.games.length && s.level === 0) ? row('new', pc('P'), 'New game', `${E.LEVELS[s.level].name} level, ${left}`) : ''}
  ${!due ? '' : g ? row('go:practice', ic('practice'), 'Practice', `${many(due, 'mistake')} ready to try again`) : ''}
  ${l ? row('lesson:' + l.id, pc(l.icon), l.title, l.note) : ''}
  ${row('go:progress', ic('progress'), 'Progress', s.games.length ? `${many(s.games.length, 'game')} played, ${many(s.fixed, 'mistake')} fixed` : 'Your games, lessons and fixed mistakes')}</main>${tabs('home')}`;
};

/* ---------- new game ---------- */
let N = null;
function newGame() {
  N = N || { side: 'w', open: '' };
  const s = S(), can = Store.coaching() || Store.freeLeft() > 0;
  openSheet(`<h1>New game</h1>${s.game ? '<p class="mute">This replaces the game in progress.</p>' : ''}
  <h2>Level</h2><div role="radiogroup" aria-label="Level" style="display:grid;gap:6px">${E.LEVELS.map((l, i) => `<button class="opt" role="radio" aria-checked="${i === s.level}" data-do="lvl:${i}"><span><strong>${l.name}</strong><small>${l.note}</small></span></button>`).join('')}</div>
  <p class="small mute">I stay at the level you pick, win or lose.</p>
  <h2>You play</h2><div class="seg">${[['w', 'White'], ['b', 'Black'], ['r', 'Surprise me']].map(([k, t]) => `<button aria-pressed="${N.side === k}" data-do="side:${k}">${t}</button>`).join('')}</div>
  <label for="opening"><h2>Opening I should play</h2></label><select id="opening"><option value="">Your choice, coach</option>${Book.CHOICES.map(c => `<option value="${c.id}" ${N.open === c.id ? 'selected' : ''}>${c.name} (as ${c.side ? 'Black' : 'White'})</option>`).join('')}</select>
  <div class="stick">${can ? btn('begin:1', Store.coaching() ? 'Start game' : `Start coached game, ${Store.freeLeft()} left`) : btn('go:plans', 'Get coaching')}${btn('begin:0', 'Play without coaching', 'o')}</div>`, 'New game');
}
function begin(coached) {
  const c = Book.CHOICES.find(c => c.id === N.open);
  let me = N.side === 'r' ? Math.random() * 2 | 0 : N.side === 'b' ? 1 : 0;
  if (c) me = c.side ^ 1; /* the coach needs the side its opening belongs to */
  S().game = { id: id(), t: Date.now(), level: S().level, coached, me, open: N.open, moves: [], sans: [], notes: [], caught: 0, say: '', wait: null, flip: !!me, counted: false };
  S().game.say = `<p>${coached ? (me ? "You have Black, so I start." : 'You have White, so you start. Tap a piece to see where it can go.') : 'No comments this time, just a game. Good luck.'}</p>`;
  Store.save(); go('game');
}

/* ---------- game ---------- */
let G = null, pos = null, best = null, busy = false, hintN = 0, V = null; /* V: line being replayed */
const gq = () => ({ fen: E.START, moves: G.moves });
const $ = i => document.getElementById(i);
VIEWS.game = () => {
  G = S().game; P = null; V = null; busy = false; hintN = 0; app.className = 'play'; app.innerHTML = shell('g', 'game');
  if (!G) { /* nothing in progress: the board is set and the coach offers a game */
    mountBoard(() => {}); B.set({ b: new Pos().b });
    fill($('g-who'), portrait() + keys(key('hint', 'ask', 'Hint', 1) + key('undo', 'undo', 'Undo', 1) + key('go:options', 'settings', 'Settings')));
    fill($('g-say'), bub(`<p>${S().games.length ? 'The board is set. Ready when you are.' : "Shall we play? I'll talk you through every move."}</p>`) + chs(ch('new', 'New game.')));
    fill($('g-status'), `${E.LEVELS[S().level].name} level`);
    return;
  }
  pos = E.setup(gq()); mountBoard(ms => choose(ms, played)); drawGame(); turn();
};
const caps = side => { /* what `side` has taken */
  const full = [0, 8, 2, 2, 2, 1], n = [0, 0, 0, 0, 0, 0]; for (let q = 0; q < 120; q++) if (!(q & 0x88) && pos.b[q] && pos.b[q] >> 3 !== side && (pos.b[q] & 7) < 6) n[pos.b[q] & 7]++;
  let h = ''; for (let t = 1; t < 6; t++) for (let i = 0; i < full[t] - n[t]; i++) h += pc(LET[t].toUpperCase(), side); const d = Math.round((pos.material(side) - pos.material(side ^ 1)) / 100);
  return `<span class="caps" ${h || d > 0 ? `aria-label="Taken by ${side === G.me ? 'you' : coach().name}"` : ''}>${h}${d > 0 ? `<span>+${d}</span>` : ''}</span>`;
};
function drawGame(marks = {}) {
  const k = coach(), over = G.over, my = pos.side === G.me, w = G.wait;
  if (V) { /* stepping through a line that has not been played */
    const it = V.items[V.i], n = V.items.length;
    fill($('g-who'), portrait() + keys(key('vstep:-1', 'prev', 'Back', !V.i) + key('vstep:1', 'next', 'Next', V.i >= n - 1) + key('vend', 'close', 'Close')));
    fill($('g-say'), bub(`<p>${V.title}</p><p>${V.items.map((x, i) => i === V.i ? `<b>${x.san}</b>` : `<span class="mute">${x.san}</span>`).join(' ')}</p>${V.i === n - 1 && V.end ? `<p>${V.end}</p>` : ''}`) + chs(V.i < n - 1 ? ch('vstep:1', 'Next move.') : ch('vend', 'Back to the game.')));
    B.set({ b: new Pos(it.fen).b, flip: G.flip, last: it.last });
    fill($('g-strip'), ''); fill($('g-status'), `Move ${V.i + 1} of ${n}, not played yet`);
    return;
  }
  const m = G.moves.length ? pos.stack[pos.stack.length - 1].m : 0, off = !my || busy || over || w;
  fill($('g-who'), portrait(!!w) + keys((w ? key('more', 'ask', 'Why?') : key('hint', 'ask', 'Hint', off)) + key('undo', 'undo', 'Undo', off || G.moves.length < 2) + key('menu', 'dots', 'Game menu')));
  fill($('g-say'), bub(busy && !w ? (G.say && !G.coached ? G.say : '') + thinking : w ? `<p>${w.why.text}</p>` : G.say, !!w) +
    chs(over ? (G.coached ? ch('review:' + G.id, 'See the review.') : '') + ch('new', 'New game.') : w ? ch('takeback', 'Take it back.') + ch('playon', 'Play on.') + ch('more', 'Why?', 0, 'roomy') : G.coached && my && !busy ? ch('more', 'Tell me more.') : ''));
  B.set({ b: pos.b, flip: G.flip, last: m ? [from(m), to(m)] : [], legal: my && !w && !busy && !over ? pos.legal() : [], sq: w ? w.why.sq : marks.sq, ar: w ? w.why.ar.map(a => [a[0], a[1], w.why.kind !== 'missed' && w.why.kind !== 'position']) : marks.ar, good: marks.good });
  const name = Book.name(G.sans);
  fill($('g-strip'), caps(G.me ^ 1) + caps(G.me));
  fill($('g-status'), `${over ? over : w ? `Move ${Math.ceil(G.moves.length / 2)}, nothing is final yet` : my ? `Your move, ${pos.full}` : `${k.name} is thinking`}${over || w ? '' : name && pos.full < 12 ? ` · ${name}` : pos.full < 3 ? ` · ${E.LEVELS[G.level].name} level${G.coached ? '' : ', no coaching'}` : ''}`);
}
/* what the learner could best play here, worked out while they think */
function ponder() { best = G.coached ? ask('analyse', { ...gq(), time: 450, multi: 3, min: 4 }) : null; if (best) best.catch(() => {}); return best; }
async function turn() {
  const my = pos.side === G.me;
  if (G.over || G.wait) return;
  if (my) { hintN = 0; ponder(); drawGame(); return; }
  await reply('');
}
const ply = m => { G.sans.push(pos.san(m)); G.moves.push(uci(m)); const c = pos.make(m); knock(c ? 'cap' : 'move'); };
async function played(m) {
  if (busy || G.wait) return;
  const t = tok, before = gq(), b4 = pos.clone(), n = G.moves.length, u = uci(m), w = best;
  if (!G.counted && G.coached) { G.counted = true; if (!Store.coaching()) S().used++; }
  ply(m); busy = true; Store.save(); drawGame();
  const res = pos.result();
  if (!G.coached) { busy = false; if (res) return finish(res); return reply(''); }
  let text = '';
  try {
    const a = await (w || ask('analyse', { ...before, moves: G.moves.slice(0, n), time: 450, multi: 3, min: 4 })), top = a.lines[0];
    let got = a.lines.find(l => l.move === u) || (await ask('analyse', { fen: E.START, moves: G.moves.slice(0, n), only: [u], depth: Math.max(4, a.depth), min: 4, time: 500 })).lines[0];
    if (t !== tok || G.moves.length !== n + 1) return;
    if (res === 'checkmate') got = { move: u, score: E.MATE - 1, pv: [u] };
    const g = C.grade(top, got), bm = b4.find(top.move);
    const note = { n, g, san: G.sans[n], best: b4.san(bm), bu: top.move };
    if (g === 'mistake') {
      const why = C.whyBad(b4, m, top, got); Object.assign(note, { kind: why.kind, text: why.text, sq: why.sq, ar: why.ar, line: why.line, bl: top.pv, bt: C.describe(b4, bm, false).text });
      if (S().talk !== 'off' && !res) { G.wait = { why, note }; busy = false; knock('bad'); Store.save(); drawGame(); speak('Careful. ' + why.text); return; }
      keep(note);
    } else { const p = C.praise(S().coach, g, b4, m, top); text = p.text; note.k = C.facts(b4, m, false).slice(0, 2).map(f => f.k); G.notes.push(note); }
  } catch (e) { if (t !== tok) return; }
  if (res) { busy = false; return finish(res, text); }
  await reply(S().talk === 'all' ? text : '');
}
/* store a mistake the learner played on with */
function keep(note) {
  G.notes.push(note);
  const p = E.setup({ fen: E.START, moves: G.moves.slice(0, note.n) });
  S().mistakes.push({ id: id(), game: G.id, n: note.n, fen: p.fen(), played: note.san, kind: note.kind, text: note.text, best: note.bu, due: Date.now(), box: 0 });
  if (S().mistakes.length > 200) S().mistakes.shift();
}
async function reply(lead) {
  const t = tok; busy = true; drawGame();
  const t0 = Date.now(); let m = 0;
  const bk = Book.next(G.sans, G.open, G.level > 0 && G.sans.length < 10); if (bk) m = pos.parse(bk);
  try { if (!m) m = pos.find(await ask('pick', { ...gq(), level: G.level })); } catch (e) { m = pos.legal()[0]; }
  await wait(Math.max(0, 550 - Date.now() + t0));
  if (t !== tok || !G || G.over || pos.side === G.me) return;
  const own = C.mine(S().coach, pos, m), san = pos.san(m); ply(m); busy = false;
  const res = pos.result();
  G.say = G.coached && S().talk === 'all' ? `${lead ? `<p>${lead}</p>` : ''}<p>${own.text}</p>` : `<p>I played <b>${san}</b>.</p>`;
  if (res) return finish(res);
  Store.save(); ponder(); hintN = 0; drawGame(G.coached && S().talk === 'all' ? { ar: own.ar } : {}); speak(G.say);
}
function back(n) { while (n--) { pos.undo(); G.moves.pop(); G.sans.pop(); } const k = G.moves.length; G.notes = G.notes.filter(x => x.n < k); S().mistakes = S().mistakes.filter(x => x.game !== G.id || x.n < k); }
function finish(res, lead) {
  const lost = res === 'checkmate' && pos.side === G.me, won = res === 'checkmate' && !lost, k = coach();
  G.over = won ? 'You won by checkmate' : lost ? 'Checkmate, I won' : res === 'resign' ? 'You resigned' : { stalemate: 'Draw by stalemate', material: 'Draw: too few pieces left to win', fifty: 'Draw: 50 moves without progress', repetition: 'Draw: same position three times' }[res];
  G.won = won ? 1 : lost || res === 'resign' ? 0 : .5;
  G.say = `<p>${won ? k.win : G.won === 0 ? k.lose : k.draw}</p>` + (lead && !won ? `<p>${lead}</p>` : '');
  S().games.push({ id: G.id, t: Date.now(), level: G.level, coached: G.coached, me: G.me, moves: G.moves, sans: G.sans, notes: G.notes, caught: G.caught, won: G.won, over: G.over });
  if (S().games.length > 60) S().games.shift();
  S().game = null; Store.save(); knock(won ? 'good' : 'move'); drawGame(); speak(G.say);
}
const needCoach = () => { if (G.coached) return false; openSheet(`<h1>That's part of coaching</h1><p>Hints, undo and comments work in coached games. ${Store.coaching() || Store.freeLeft() ? 'Start your next game with coaching to use them.' : ''}</p>${Store.coaching() || Store.freeLeft() ? '' : btn('go:plans', 'See plans')}${btn('shut', 'Keep playing', 'o')}`, 'Coaching'); return true; };
async function showLine() {
  if (needCoach()) return;
  const t = tok, w = G.wait;
  if (w) {
    const b4 = E.setup({ fen: E.START, moves: G.moves.slice(0, -1) }), missed = w.why.kind === 'missed' || w.why.kind === 'position', sw = C.swing(b4, w.why.line);
    V = { items: C.spell(b4, w.why.line), i: 0, title: missed ? 'This is what was there for you:' : 'Here is how it goes wrong:', end: Math.abs(sw.end) >= 80 && !missed && !sw.points.some(p => p.n > 6) ? `That leaves you ${sw.end < 0 ? 'behind by' : 'ahead by'} about ${Math.round(Math.abs(sw.end) / 100)} ${Math.round(Math.abs(sw.end) / 100) === 1 ? 'point' : 'points'}, counting a pawn as one.` : '' };
  } else {
    const a = await (best || ponder()); if (t !== tok || V || busy) return;
    V = { items: C.spell(pos, a.lines[0].pv), i: 0, title: 'If we both play well, I expect something like this:' };
  }
  if (!V.items.length) V = null; drawGame();
}
function menu() {
  const mv = []; for (let i = 0; i < G.sans.length; i += 2) mv.push(`<span>${i / 2 + 1}.</span><span>${G.sans[i]}</span><span>${G.sans[i + 1] || ''}</span>`);
  openSheet(`<h1>This game</h1><p class="mute">Against ${coach().name}, ${E.LEVELS[G.level].name} level${G.coached ? '' : ', no coaching'}</p>${G.coached ? `<h2>How much should I say?</h2>${talkSeg()}` : ''}${canSpeak ? toggle('voice', 'Read comments aloud') : ''}
  ${row('flip', ic('flip'), 'Turn the board', '', '')}${row('pgn', ic('copy'), 'Copy the game', 'As PGN, for other chess apps', '')}${G.over ? '' : row('resign', ic('flag'), 'Resign', 'Counts as a loss, and you can still review it', '')}
  <h2>Moves</h2><div class="moves">${mv.join('') || '<span></span><span class="mute">None yet</span><span></span>'}</div>${btn('shut', 'Back to the game', 'o')}`, 'Game menu');
}
const talkSeg = () => `<div class="seg">${[['all', 'Every move'], ['bad', 'Mistakes'], ['off', 'Nothing']].map(([k, t]) => `<button aria-pressed="${S().talk === k}" data-do="talk:${k}">${t}</button>`).join('')}</div>`;
function pgn(g) {
  const d = new Date(g.t), me = g.me, r = g.won === undefined ? '*' : g.won === .5 ? '1/2-1/2' : (g.won === 1) === (me === 0) ? '1-0' : '0-1', k = `Alfil (${E.LEVELS[g.level].name})`;
  const tag = (n, v) => `[${n} "${v}"]`;
  return [tag('Event', 'Alfil game'), tag('Site', 'Alfil'), tag('Date', `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`), tag('Round', '-'), tag('White', me ? k : 'You'), tag('Black', me ? 'You' : k), tag('Result', r), '', g.sans.map((s, i) => (i % 2 ? '' : i / 2 + 1 + '. ') + s).join(' ') + ' ' + r].join('\n');
}
async function copy(text, what) {
  try { await navigator.clipboard.writeText(text); openSheet(`<h1>${what} copied</h1>${btn('shut', 'Done')}`, 'Copied'); }
  catch (e) { openSheet(`<h1>Copy this</h1><textarea id="copybox" readonly aria-label="${what}">${esc(text)}</textarea>${btn('shut', 'Done')}`, what); $('copybox').select(); }
}

/* ---------- review ---------- */
let R = null;
VIEWS.review = () => {
  const g = S().games.find(g => g.id === arg) || (R && S().games.find(g => g.id === R.g.id)); if (!g) return go('home', null, true);
  P = null; R = { g, i: 0, better: false, m: g.notes.filter(n => n.g === 'mistake') }; /* i: 0 is the summary, then one page for each mistake */
  app.className = 'play review'; app.innerHTML = shell('r', ''); mountBoard(() => {}); drawReview();
};
function wentWell(g) {
  const k = {}; for (const n of g.notes) for (const f of n.k || []) k[f] = (k[f] || 0) + 1;
  const dev = g.notes.filter(n => n.n < 20 && (n.k || []).includes('develop')).length, cas = g.notes.find(n => (n.k || []).includes('castle')), moves = Math.ceil(g.notes.length);
  if (g.won === 1) return 'You finished the job with checkmate.';
  if (k.fork) return `You found ${k.fork === 1 ? 'a fork' : k.fork + ' forks'}, attacking two pieces at once.`;
  if (moves > 8 && !g.notes.some(n => n.g === 'mistake')) return 'You got through the game without a serious mistake.';
  if (k.free) return `You took ${k.free === 1 ? 'a piece' : k.free + ' pieces'} I had left unprotected.`;
  if (cas) return `You castled on move ${(cas.n >> 1) + 1} and kept your king safer.`;
  if (g.caught) return `You looked again and took back ${many(g.caught, 'mistake')}.`;
  if (dev > 1) return `You brought out ${dev} pieces in the first ten moves.`;
  const ok = g.notes.filter(n => n.g === 'best').length; return ok ? `${ok} of your ${moves} moves matched the best I could find.` : 'You kept playing after things went wrong, and that is how you learn.';
}
function drawReview() {
  const { g, m } = R, n = R.i ? m[R.i - 1] : null, cnt = {}; for (const x of m) cnt[x.kind] = (cnt[x.kind] || 0) + 1; const top = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0];
  const due = S().mistakes.filter(x => x.game === g.id && x.due <= Date.now()).length;
  let say, c = '';
  if (!n) {
    const p = E.setup({ fen: E.START, moves: g.moves }), l = p.stack.length ? p.stack[p.stack.length - 1].m : 0; B.set({ b: p.b, flip: !!g.me, last: l ? [from(l), to(l)] : [] });
    say = !g.coached ? '<p>This game was played without coaching, so I have no comments on it.</p>' : `<p><b>Went well.</b> ${wentWell(g)}</p><p><b>To practice.</b> ${top ? C.KINDS[top].tip : 'Nothing I would stop you for. Try the next level up when you feel ready.'}</p>`;
    if (m.length) c = ch('rstep:1', m.length === 1 ? 'Show me the moment.' : `Show me the ${m.length} moments.`);
  } else {
    const p = E.setup({ fen: E.START, moves: g.moves.slice(0, n.n) }), u = R.better ? n.bu : g.moves[n.n], x = p.find(u); p.make(x); const miss = n.kind === 'missed' || n.kind === 'position';
    B.set({ b: p.b, flip: !!g.me, last: [from(x), to(x)], ...(R.better ? {} : { sq: miss ? [] : n.sq, ar: miss ? [] : n.ar.map(a => [a[0], a[1], 1]) }) });
    say = R.better ? `<p><b>Move ${(n.n >> 1) + 1}: ${n.best}.</b> This was the move. ${n.bt || 'It keeps your pieces working together and gives nothing away.'}</p>` : `<p><b>Move ${(n.n >> 1) + 1}: ${n.san}.</b> ${n.text}</p>`;
    c = ch('better', R.better ? 'Show what I played.' : 'Show the better move.');
  }
  fill($('r-who'), portrait() + keys(key('rstep:-1', 'prev', 'Previous', !m.length) + key('rstep:1', 'next', 'Next', !m.length) + key('rpgn', 'copy', 'Copy game as PGN')));
  fill($('r-say'), bub(say) + chs(c + (due ? ch('go:practice', `Practice ${due === 1 ? 'it' : `these ${due}`} now.`) : ch('new', 'Play again.'))));
  fill($('r-strip'), `<span>Game review${R.i ? `, moment ${R.i} of ${m.length}` : ''}</span><span>${E.LEVELS[g.level].name} level</span>`);
  fill($('r-status'), `${g.over}, ${many(Math.ceil(g.sans.length / 2), 'move')}`);
}

/* ---------- lessons and practice share one puzzle screen ---------- */
let P = null; /* {kind, pos, step, ...} */
VIEWS.lessons = () => {
  P = null; const s = S(), open = Store.coaching();
  app.innerHTML = head('Lessons', 'Short, hands-on, and at your pace.') + `<main>${Lessons.chapters.map(c => `<h2>${c}</h2>` + Lessons.LESSONS.filter(l => l.ch === c).map(l => {
    const d = s.lessons[l.id] || {}, lock = !l.free && !open;
    return row(lock ? 'go:plans' : 'lesson:' + l.id, pc(l.icon, c !== 'Checkmates'), l.title, l.note, d.done ? ic('check') + 'Done' : lock ? ic('lock') + 'Coaching' : d.step ? `${d.step} of ${l.steps.length}` : ic('next'), d.step && !d.done && !lock ? 'hot' : '');
  }).join('')).join('')}</main>` + tabs('lessons');
};
const puzzleShell = tab => { app.className = 'play'; app.innerHTML = shell('p', tab); mountBoard(ms => choose(ms, tried)); };
VIEWS.lesson = () => {
  const l = Lessons.get(arg) || (P && P.l); if (!l) return go('lessons', null, true);
  if (!l.free && !Store.coaching()) return go('plans', null, true);
  const d = S().lessons[l.id] || {}; puzzleShell('lessons'); P = { kind: 'lesson', l, i: d.done ? 0 : Math.min(d.step || 0, l.steps.length - 1) }; loadStep();
};
function loadStep() {
  const s = P.l.steps[P.i], side = s.t === 'line' ? s.side : new Pos(s.fen).side;
  Object.assign(P, { s, pos: new Pos(s.fen), me: side, flip: !!side, say: s.say, bad: false, done: false, busy: false, tries: 0, hint: 0, sq: s.sq || [], ar: s.ar || [], good: [], last: [], left: s.stars ? s.stars.map(sqOf) : null, n: 0 });
  if (s.t === 'line') { P.m = s.m.split(' '); P.say = s.notes[side] || ''; if (side) setTimeout(lineReply, 500, tok, P.i); }
  drawPuzzle(); speak(P.say);
}
function drawPuzzle() {
  const L = P.kind === 'lesson', s = P.s, n = L ? P.l.steps.length : 0, last = L && P.i === n - 1, fin = P.done || s.t === 'show';
  fill($('p-who'), portrait(P.bad) + keys(key('phint', 'ask', 'Hint', fin || P.bad || P.busy) + (canSpeak ? key('voice', S().voice ? 'voice' : 'voiceoff', S().voice ? 'Turn voice off' : 'Turn voice on') : '')));
  fill($('p-say'), bub(P.busy === 'think' ? thinking : `<p>${P.say}</p>`, P.bad) +
    chs(fin ? ch('pnext', L ? (last ? 'Finish lesson.' : 'Next.') : P.k + 1 < P.total ? 'Next mistake.' : 'Done.') : P.bad ? ch('pretry', 'Try again.') : L ? ch('pskip', last ? 'Leave.' : 'Skip.') : ch('pshow', 'Show me.')));
  const mine = P.pos.side === P.me && !P.done && !P.busy && s.t !== 'show';
  let legal = []; if (mine) legal = s.t === 'stars' ? P.pos.gen() : P.pos.legal();
  B.set({ b: P.pos.b, flip: P.flip, last: P.last, legal, sq: P.bad ? P.sq : [], good: P.bad ? [] : P.good.length ? P.good : P.sq, ar: P.ar, stars: P.left || [] });
  fill($('p-strip'), `<span>${L ? P.l.title + (n > 1 ? `, step ${P.i + 1} of ${n}` : '') : P.ahead ? 'Practicing ahead' : `Mistake ${P.k + 1} of ${P.total}`}</span><span>${P.note || (P.done ? 'Solved' : s.t === 'show' ? 'Have a look' : s.t === 'stars' ? many(P.left.length, 'star') + ' left' : `You play ${P.me ? 'Black' : 'White'}`)}</span>`);
}
const settle = (o) => { Object.assign(P, { bad: false, sq: [], ar: [], good: [] }, o); drawPuzzle(); if (P.say) speak(P.say); };
const put = m => { const c = P.pos.make(m); P.last = [from(m), to(m)]; knock(c ? 'cap' : 'move'); };
async function tried(m) {
  const s = P.s, t = tok, san = P.pos.san(m), clean = x => x.replace(/[+#]/g, '');
  if (P.busy || P.done) return;
  if (s.t === 'stars') {
    put(m); P.pos.pass(); P.left = P.left.filter(q => q !== to(m));
    if (!P.left.length) { knock('good'); return settle({ done: true, say: C.say(['All collected. Well done.', 'That is all of them.', 'Every star. Nicely moved.']) }); }
    return settle({ say: P.s.say });
  }
  if (s.t === 'line') {
    if (clean(san) !== clean(P.m[P.n])) { const w = P.pos.parse(P.m[P.n]); P.tries++; return settle({ say: `<b>${san}</b> is legal, but this opening goes another way. ${P.s.notes[P.n]}`, ar: P.tries > 1 ? [[from(w), to(w)]] : [], good: [from(w)] }); }
    put(m); P.n++; P.tries = 0; P.ar = []; P.good = []; return lineReply(t, P.i);
  }
  if (s.t === 'play') return playOut(m);
  const right = s.ok === 'any' || (s.ok === 'mate' ? san.endsWith('#') : s.ok && s.ok.some(o => clean(o) === clean(san)));
  if (right) { put(m); knock('good'); return settle({ done: true, say: `<b>${san}</b>. ${s.done}` }); }
  /* wrong, or a practice position: let the engine judge it and say why */
  const fen = P.pos.fen(), b4 = P.pos.clone(); put(m); P.busy = 'think'; drawPuzzle();
  const top = P.top || (P.top = (await ask('analyse', { fen, time: 500, multi: 3, min: 4 })).lines), got = top.find(l => l.move === uci(m)) || (await ask('analyse', { fen, only: [uci(m)], time: 450, min: 4 })).lines[0];
  if (t !== tok) return; P.busy = false;
  const g = san.endsWith('#') ? 'best' : C.grade(top[0], got);
  if (P.kind === 'practice' && (g === 'best' || g === 'good')) {
    const d = C.describe(b4, m, false), first = !P.tries && !P.shown, gap = first ? Store.solved(P.item) : (Store.missed(P.item), P.item.due = Date.now() + 82e6, Store.save(), 1); knock('good');
    return settle({ done: true, say: `<b>${san}</b> is right. ${d.text}`, note: gap ? `Comes back ${gap === 1 ? 'tomorrow' : `in ${gap} days`}` : 'Fixed for good' });
  }
  P.tries++; knock('bad');
  const why = g === 'mistake' || P.kind === 'practice' ? C.whyBad(b4, m, top[0], got) : null, tells = why && (why.kind === 'missed' || why.kind === 'position');
  settle(why && !tells ? { bad: true, say: why.text, sq: why.sq, ar: why.ar.map(a => [a[0], a[1], 1]) } : { bad: 'Not quite', say: `<b>${san}</b> is safe enough, but there is something better here. Look at every check and capture first.` });
}
async function lineReply(t, i) {
  if (t !== tok || P.i !== i) return;
  if (P.n < P.m.length && P.pos.side !== P.me) { P.busy = true; P.say = P.s.notes[P.n + 1] || P.say; drawPuzzle(); await wait(P.n ? 450 : 100); if (t !== tok || P.i !== i) return; put(P.pos.parse(P.m[P.n++])); P.busy = false; }
  if (P.n >= P.m.length) { knock('good'); return settle({ done: true, say: P.s.notes[P.m.length] }); }
  settle({ say: P.s.notes[P.n] });
}
/* finish a winning position against best defence */
async function playOut(m) {
  const t = tok, pr = promo(m), again = say => { knock('bad'); settle({ bad: 'Not this time', say }); };
  put(m); let r = P.pos.result();
  if (r === 'checkmate') { knock('good'); return settle({ done: true, say: 'Checkmate! You can win this ending against anyone now.' }); }
  if (r === 'stalemate') return again('My king has no legal move and is not in check: stalemate, a draw. Leave me a square until you can give check.');
  if (pr && P.s.goal === 'promote' && P.pos.exchange(to(m)) === 0) { knock('good'); return settle({ done: true, say: 'The pawn made it. With a new queen, the rest is the king and queen mate.' }); }
  P.busy = true; drawPuzzle();
  const u = (await ask('analyse', { fen: P.pos.fen(), time: 250 })).lines[0].move; await wait(350); if (t !== tok || !P.busy) return;
  put(P.pos.find(u)); P.busy = false; r = P.pos.result();
  if (r) return again(r === 'material' ? 'I took your last piece, so nobody can win. Keep it at a distance from my king.' : 'That is a draw. Let us start this one again.');
  P.n++; settle({ say: P.n > 25 ? 'No rush. Take away one row or file at a time.' : P.pos.inCheck() ? 'Check. Deal with it first.' : C.say(['Keep going.', 'Which squares does my king have left?', 'Closer.', 'Take away another row.']) });
}
async function puzzleHint() {
  const t = tok, s = P.s; P.hint++;
  if (s.t === 'stars') { const f = [...Array(120).keys()].find(q => !(q & 0x88) && P.pos.b[q] && P.pos.b[q] >> 3 === 0 && P.pos.gen().some(m => from(m) === q && P.left.includes(to(m)))); return settle({ say: f === undefined ? 'No star is one move away. Take a step to a square from which you can reach one.' : 'One of the stars is a single move away. ' + s.say, good: f === undefined ? [] : [f] }); }
  let line;
  if (s.t === 'line') line = { move: uci(P.pos.parse(P.m[P.n])), score: 0 };
  else if (Array.isArray(s.ok)) line = { move: uci(P.pos.parse(s.ok[0])), score: 0 };
  else if (s.ok === 'mate') line = { move: uci(P.pos.legal().find(m => P.pos.san(m).endsWith('#'))), score: E.MATE - 1 };
  else { line = (P.kind === 'practice' && P.top ? P.top : (await ask('analyse', { fen: P.pos.fen(), time: 500, multi: P.kind === 'practice' ? 3 : 1 })).lines)[0]; if (t !== tok || P.done) return; }
  const stage = P.hint > 1 || s.t === 'play' ? 2 : 1, m = P.pos.find(line.move);
  if (stage === 1 && s.ok) return settle({ say: `Look at your ${C.NAME[P.pos.b[from(m)] & 7]} on <b>${E.sqName(from(m))}</b>. ${s.say}`, good: [from(m)] });
  const h = C.hint(P.pos, line, stage); settle({ say: h.text, good: h.sq, ar: h.ar });
}
/* practice */
VIEWS.practice = () => {
  P = null; const due = Store.due(), all = S().mistakes;
  if (!due.length && !practiceAhead) {
    const nx = [...all].sort((a, b) => a.due - b.due)[0];
    app.innerHTML = head('Practice', all.length ? 'Nothing is due right now.' : 'Your own mistakes, turned into puzzles.') + `<main>${all.length ? `<p>I'm keeping ${many(all.length, 'mistake')} for you. The next one comes back ${when(nx.due)}. Leaving a gap is what makes it stick.</p>${btn('ahead', 'Practice ahead anyway', 'o')}` : `<p>When you play on after a mistake, I save the position. It comes back here until you find the better move, first the same day, then after 1, 3, 7 and 21 days.</p>${btn('new', 'Play a coached game')}`}${S().fixed ? `<div class="nums"><div><strong>${S().fixed}</strong>fixed for good</div></div>` : ''}</main>` + tabs('practice');
    return;
  }
  const list = (due.length ? due : [...all].sort((a, b) => a.due - b.due)).slice(0, 10); practiceAhead = false;
  puzzleShell('practice'); P = { kind: 'practice', list, k: 0, total: list.length, ahead: !due.length }; loadMistake();
};
let practiceAhead = false;
function loadMistake() {
  const item = P.list[P.k], ps = new Pos(item.fen);
  Object.assign(P, { item, s: { t: 'find' }, pos: ps, me: ps.side, flip: !!ps.side, bad: false, done: false, busy: false, tries: 0, hint: 0, shown: false, sq: [], ar: [], good: [], last: [], top: null, note: '' });
  P.say = `You played <b>${item.played}</b> here, and it went wrong: ${C.KINDS[item.kind].t.toLowerCase()}. What is better?`;
  drawPuzzle(); speak(P.say);
}
function puzzleNext() {
  if (P.kind === 'practice') { if (++P.k < P.total) return loadMistake(); return go('home'); }
  const d = S().lessons[P.l.id] || (S().lessons[P.l.id] = {}); P.i++;
  if (P.i < P.l.steps.length) { if (!d.done) d.step = P.i; Store.save(); return loadStep(); }
  d.done = true; d.step = 0; Store.save(); const n = nextLesson(), done = P.l; P.i--;
  openSheet(`<h1>${done.title}: done</h1><p>${n ? `Next up: ${n.title}. ${n.note}.` : 'That was the last one open to you. Time to use it in a game.'}</p>${n ? btn('lesson:' + n.id, 'Next lesson') : btn('new', 'Play a game')}${btn('go:lessons', 'All lessons', 'o')}`, 'Lesson done');
}

/* ---------- progress ---------- */
VIEWS.progress = () => {
  P = null; const s = S(), gs = s.games, cg = gs.filter(g => g.coached && g.notes.length), now = cg.slice(-5), was = cg.slice(-10, -5), done = Object.values(s.lessons).filter(l => l.done).length;
  const count = (a, k) => a.reduce((n, g) => n + g.notes.filter(x => x.g === 'mistake' && (!k || x.kind === k)).length, 0), avg = (a, k) => a.length ? count(a, k) / a.length : 0, f = x => x ? x.toFixed(1) : '0';
  const kinds = Object.keys(C.KINDS).filter(k => count(now, k) + count(was, k)).sort((a, b) => count(now, b) - count(now, a)).slice(0, 5), max = Math.max(1, ...kinds.flatMap(k => [avg(now, k), avg(was, k)]));
  const a0 = avg(was), a1 = avg(now), line = !gs.length ? 'Play a game and this page fills up.' : !was.length ? `You are averaging ${f(a1)} serious mistakes a game.` : a1 < a0 ? 'You make fewer serious mistakes than you did.' : a1 > a0 ? 'More mistakes lately. Happens to everyone.' : 'Holding steady.';
  const lk = lastKind(), ls = lk && Lessons.get(C.KINDS[lk].lesson);
  app.innerHTML = head('Progress', line) + `<main><div class="nums"><div><strong>${gs.length}</strong>${gs.length === 1 ? 'game' : 'games'}</div><div><strong>${done}</strong>${done === 1 ? 'lesson' : 'lessons'}</div><div><strong>${s.fixed}</strong>${s.fixed === 1 ? 'mistake' : 'mistakes'} fixed</div></div>
  ${kinds.length ? `<h2>Mistakes per game${was.length ? ', last 5 games and before' : ''}</h2>${kinds.map(k => { const x = avg(was, k), y = avg(now, k); return `<div class="cmp"><p><strong>${C.KINDS[k].t}</strong>${was.length ? `<span class="${y < x ? 'good' : y > x ? 'accent' : ''}">${y < x ? 'Rarer' : y > x ? 'More common' : 'Same'}</span>` : ''}</p>${was.length ? `<div class="was">Before<span class="bar"><i style="width:${x / max * 100}%"></i></span><b>${f(x)}</b></div>` : ''}<div>Now<span class="bar"><i style="width:${y / max * 100}%"></i></span><b>${f(y)}</b></div></div>`; }).join('')}` : ''}
  ${ls ? `<h2>Suggested lesson</h2>${row(ls.free || Store.coaching() ? 'lesson:' + ls.id : 'go:plans', pc(ls.icon), ls.title, C.KINDS[lk].tip, ls.free || Store.coaching() ? ic('next') : ic('lock') + 'Coaching')}` : ''}
  ${gs.length ? `<h2>Your games</h2>${[...gs].reverse().slice(0, 20).map(g => row('review:' + g.id, pc(g.won === 1 ? 'K' : 'P', !g.me), g.over, `${E.LEVELS[g.level].name}, ${many(Math.ceil(g.sans.length / 2), 'move')}, ${new Date(g.t).toLocaleDateString('en', { day: 'numeric', month: 'short' })}`)).join('')}` : btn('new', 'Play a game')}</main>` + tabs('home');
};

/* ---------- plans and settings ---------- */
let plan = 'year';
VIEWS.plans = () => {
  P = null; const s = S(), on = Store.coaching(), trial = s.plan !== 'paid' && on;
  app.innerHTML = topbar('Coaching', '') + `<main><h1 class="lede">${s.plan === 'paid' ? 'Coaching is on' : trial ? `Free trial, ends ${new Date(s.trialEnds).toLocaleDateString('en', { day: 'numeric', month: 'long' })}` : 'Keep me talking'}</h1>
  <p>${on ? 'Everything is unlocked.' : Store.freeLeft() ? `You have ${many(Store.freeLeft(), 'free coached game')} left. You can always play without comments.` : 'Your three free coached games are done. You can always play me without comments.'}</p>
  <ul class="ticks">${['Reasons behind every move, yours and mine', 'Unlimited hints and undos', 'Every lesson'].map(x => `<li>${ic('check')}${x}</li>`).join('')}</ul>
  ${s.plan === 'paid' ? btn('unplan', 'Turn coaching off', 'o') : `<div role="radiogroup" aria-label="Plan" style="display:grid;gap:8px">${[['year', 'Yearly', 'About $3.33 a month', '$39.99'], ['month', 'Monthly', 'Renews each month', '$5.99'], ['family', 'Family', 'A year, shared with your family', '$49.99']].map(([k, t, n, p]) => `<button class="opt" role="radio" aria-checked="${plan === k}" data-do="plan:${k}"><span><strong>${t}</strong><small>${n}</small></span><em>${p}</em></button>`).join('')}</div>
  ${s.trialUsed ? '' : btn('trial', 'Start 7 free days')}${btn('buy', 'Turn on this plan', s.trialUsed ? '' : 'o')}`}
  <p class="small mute">This is a demo. Payments aren't connected, prices are examples, and nothing is charged.</p></main>`;
};
VIEWS.options = () => {
  P = null; const s = S();
  app.innerHTML = topbar('Settings', '') + `<main><h2>Your coach</h2><div class="pick">${Object.keys(C.COACHES).map(k => `<button aria-pressed="${s.coach === k}" data-do="coach:${k}">${portrait(false, '', k)}<strong>${C.COACHES[k].name}</strong>${C.COACHES[k].note}${s.coach === k ? `<span class="tick">${ic('check')}</span>` : ''}</button>`).join('')}</div>
  <h2>How much should I say?</h2>${talkSeg()}<div>${canSpeak ? toggle('voice', 'Read comments aloud') : ''}${toggle('sound', 'Move sounds')}</div>
  <h2>Appearance</h2><div class="seg">${[['system', 'System'], ['light', 'Light'], ['dark', 'Dark']].map(([k, t]) => `<button aria-pressed="${s.theme === k}" data-do="theme:${k}">${t}</button>`).join('')}</div>
  <h2>Your data</h2>${Store.kept ? '' : "<p class=\"accent\">This browser isn't letting me save, so progress ends when you close the page.</p>"}${row('backup', ic('copy'), 'Copy a backup', 'Take your progress to another device')}${row('restore', ic('undo'), 'Restore a backup', 'Paste one you copied earlier')}${row('go:plans', ic('star'), 'Coaching plan', s.plan === 'paid' ? 'On' : Store.coaching() ? 'Free trial' : `${many(Store.freeLeft(), 'free coached game')} left`)}${row('wipe', ic('close'), 'Start over', 'Deletes games, mistakes and lessons', '')}</main>`;
};

/* ---------- actions ---------- */
const DO = {
  go: v => go(v), back: () => { if (history.length > 1) history.back(); else go('home'); }, shut: () => shut(),
  start: k => { S().ready = true; S().level = k === 'new' ? 0 : 1; Store.save(); if (k === 'new') go('lesson', 'rook', true); else { go('home', null, true); newGame(); } },
  set: k => { S()[k] = !S()[k]; Store.save(); const b = document.querySelector(`[data-do="set:${k}"]`); if (b) b.setAttribute('aria-checked', S()[k]); if (k === 'voice') S().voice ? speak(here === 'welcome' ? coach().hi : "I'll read my comments aloud.") : hushNow(); if (k === 'sound') knock('move'); },
  voice: () => { S().voice = !S().voice; Store.save(); if (S().voice) speak(P ? P.say : ''); else hushNow(); refresh(); },
  new: () => newGame(), lvl: i => { S().level = +i; Store.save(); sheet.querySelectorAll('[data-do^="lvl:"]').forEach((b, j) => b.setAttribute('aria-checked', j === +i)); },
  side: k => { N.side = k; sheet.querySelectorAll('[data-do^="side:"]').forEach(b => b.setAttribute('aria-pressed', b.dataset.do === 'side:' + k)); }, begin: c => { N.open = $('opening').value; begin(c === '1' && (Store.coaching() || Store.freeLeft() > 0)); },
  level: i => { S().level = +i; Store.save(); show('home'); }, nolevel: () => { S().ask.level = levelIdea().id; Store.save(); show('home'); },
  promo: i => pickPromo && pickPromo(+i),
  takeback: () => { back(1); G.wait = null; G.caught++; G.say = `<p>${C.say(coach().undo)}</p>`; Store.save(); hintN = 0; ponder(); drawGame(); speak(G.say); },
  playon: () => { const n = G.wait.note; G.wait = null; keep(n); Store.save(); reply(''); },
  undo: () => { if (needCoach() || G.moves.length < 2) return; back(2); G.say = `<p>${C.say(coach().undo)}</p>`; Store.save(); hintN = 0; ponder(); drawGame(); },
  hint: async () => { if (needCoach()) return; const t = tok, n = G.moves.length, a = await (best || ponder()); if (t !== tok || n !== G.moves.length || busy) return; const h = C.hint(pos, a.lines[0], Math.min(2, ++hintN)); G.say = `<p>${h.text}</p>${hintN === 1 ? '<p class="mute small">Tap Hint again to see the move.</p>' : ''}`; drawGame({ good: h.sq, ar: h.ar }); speak(h.text); },
  more: () => showLine(), vstep: d => { V.i = Math.max(0, Math.min(V.items.length - 1, V.i + +d)); knock('move'); drawGame(); }, vend: () => { V = null; drawGame(); },
  resign: () => openSheet(`<h1>Resign this game?</h1><p>It counts as a loss, and you can still review it.</p>${btn('resigned', 'Resign')}${btn('shut', 'Keep playing', 'o')}`, 'Resign'), resigned: () => { shut(); tok++; busy = false; G.wait && keep(G.wait.note); G.wait = null; G.moves.length ? finish('resign') : (S().game = null, Store.save(), go('home')); },
  menu: () => menu(), flip: () => { G.flip = !G.flip; Store.save(); shut(); drawGame(); }, pgn: () => copy(pgn(G), 'Game'), rpgn: () => copy(pgn(R.g), 'Game'),
  talk: k => { S().talk = k; Store.save(); document.querySelectorAll('[data-do^="talk:"]').forEach(b => b.setAttribute('aria-pressed', b.dataset.do === 'talk:' + k)); },
  review: i => go('review', i), rstep: d => { const n = R.m.length + 1; R.i = (R.i + +d + n) % n; R.better = false; drawReview(); }, better: () => { R.better = !R.better; drawReview(); },
  lesson: i => go('lesson', i), pnext: () => puzzleNext(), pskip: () => { if (P.i < P.l.steps.length - 1) { P.i++; loadStep(); } else go('lessons'); }, phint: () => puzzleHint(),
  pretry: () => { if (P.s.t === 'play' && P.pos.result() && P.pos.side === P.me) return loadStep(); P.pos.undo(); P.last = []; settle({ say: P.kind === 'practice' ? 'Have another look. What does each side want to take?' : P.s.say, sq: P.s.sq || [], ar: P.s.ar || [] }); },
  pshow: async () => { const t = tok, l = P.top || (P.top = (await ask('analyse', { fen: P.pos.fen(), time: 500, multi: 3, min: 4 })).lines); if (t !== tok || P.done || P.busy) return; const m = P.pos.find(l[0].move), h = C.hint(P.pos, l[0], 2); P.shown = true; Store.missed(P.item); P.item.due = Date.now() + 82e6; Store.save(); put(m); settle({ done: true, say: h.text.replace('Try', 'The move was'), note: 'Comes back tomorrow' }); },
  ahead: () => { practiceAhead = true; show('practice'); },
  plan: k => { plan = k; show('plans'); }, trial: () => { S().trialEnds = Date.now() + 7 * 864e5; S().trialUsed = true; Store.save(); show('plans'); }, buy: () => { S().plan = 'paid'; Store.save(); show('plans'); }, unplan: () => { S().plan = 'free'; S().trialEnds = 0; Store.save(); show('plans'); },
  coach: k => { S().coach = k; Store.save(); const y = app.querySelector('main').scrollTop; show('options'); app.querySelector('main').scrollTop = y; app.querySelector(`[data-do="coach:${k}"]`).focus(); speak(coach().hi); }, theme: k => { S().theme = k; Store.save(); theme(); document.querySelectorAll('[data-do^="theme:"]').forEach(b => b.setAttribute('aria-pressed', b.dataset.do === 'theme:' + k)); },
  backup: () => copy(Store.pack(), 'Backup'), restore: () => openSheet(`<h1>Restore a backup</h1><p>This replaces what is on this device.</p><textarea id="paste" aria-label="Backup text" placeholder="Paste your backup here"></textarea><p id="bad" class="accent" role="alert"></p>${btn('restored', 'Restore')}${btn('shut', 'Cancel', 'o')}`, 'Restore'),
  restored: () => { try { Store.unpack($('paste').value); shut(); go('home'); } catch (e) { $('bad').textContent = "That doesn't look like an Alfil backup. Copy the whole text and try again."; } },
  wipe: () => openSheet(`<h1>Start over?</h1><p>This deletes your games, saved mistakes and lesson progress from this device. It can't be undone.</p>${btn('wiped', 'Delete everything')}${btn('shut', 'Cancel', 'o')}`, 'Start over'), wiped: () => { Store.reset(); go('welcome'); }
};
addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (!b || b.disabled) return; const [k, ...a] = b.dataset.do.split(':'); DO[k](a.join(':')); });
addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (!sheet.hidden) { const p = pickPromo; shut(); if (p) refresh(); } }
  if (e.key === 'Tab' && !sheet.hidden) { const f = [...sheet.querySelectorAll('button,textarea,select')], i = f.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } }
});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', theme);

show(S().ready ? location.hash.slice(1) || 'home' : 'welcome');
if ('serviceWorker' in navigator && location.protocol === 'https:' && !self.claude) try { navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) { /* framed */ }
})();
