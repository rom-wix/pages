/* The board: tap, drag or arrow keys. Draws pieces, marks and arrows; knows no rules of its own. */
(function (root) {
'use strict';
const { sqName, from, to, LET } = root.Engine, NAME = root.Coach.NAME;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
class Board {
  constructor(el, onMove) {
    this.el = el; this.onMove = onMove; this.s = { legal: [] }; this.sel = null; this.pcs = []; this.cur = 4;
    el.className = 'board'; el.innerHTML = '<div class="sqs" role="grid" aria-label="Chess board"></div><svg class="under" viewBox="0 0 8 8" aria-hidden="true"></svg><div class="pcs" aria-hidden="true"></div><svg class="over" viewBox="0 0 8 8" aria-hidden="true"></svg>';
    [this.sqs, this.under, this.box, this.over] = el.children;
    for (let r = 0; r < 8; r++) {
      const row = document.createElement('div'); row.setAttribute('role', 'row'); this.sqs.append(row);
      for (let x = 0; x < 8; x++) { const c = document.createElement('button'); c.type = 'button'; c.setAttribute('role', 'gridcell'); c.dataset.i = r * 8 + x; c.className = (r + x) % 2 ? 'd' : 'l'; row.append(c); }
    }
    this.cells = [...this.sqs.querySelectorAll('button')];
    this.sqs.addEventListener('pointerdown', e => this.down(e));
    this.sqs.addEventListener('click', e => { const c = e.target.closest('button'), q = c ? this.at(+c.dataset.i) : -1; if (c && (e.detail === 0 || this.pend === q)) { this.pend = -1; this.tap(q); } });
    this.sqs.addEventListener('focusin', e => { this.cur = +e.target.dataset.i; });
    this.sqs.addEventListener('keydown', e => {
      const d = { ArrowUp: -8, ArrowDown: 8, ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (e.key === 'Escape') { this.sel = null; this.draw(); }
      if (!d) return; e.preventDefault();
      const n = this.cur + d; if (n < 0 || n > 63 || (Math.abs(d) === 1 && (n >> 3) !== (this.cur >> 3))) return;
      this.cur = n; this.cells.forEach((c, i) => c.tabIndex = i === n ? 0 : -1); this.cells[n].focus();
    });
  }
  /* index on screen <-> square */
  at(i) { const r = i >> 3, x = i & 7; return this.s.flip ? r * 16 + 7 - x : (7 - r) * 16 + x; }
  xy(s) { const r = s >> 4, x = s & 7; return this.s.flip ? [7 - x, r] : [x, 7 - r]; }
  /* s: {b, flip, legal, last, sq, ar, stars, good} */
  set(s) { this.s = { legal: [], ...s }; this.sel = null; this.place(); this.draw(); }
  place() {
    const want = []; for (let q = 0; q < 120; q++) if (!(q & 0x88) && this.s.b[q]) want.push({ q, p: this.s.b[q] });
    let left = this.pcs; const next = [];
    const claim = (w, test) => { const i = left.findIndex(o => o.p === w.p && test(o)); if (i < 0) return false; const o = left[i]; left = left.filter((_, j) => j !== i); o.q = w.q; next.push(o); return true; };
    let rest = want.filter(w => !claim(w, o => o.q === w.q));
    const [lf, lt] = this.s.last || [];
    rest = rest.filter(w => !(w.q === lt && claim(w, o => o.q === lf)));
    rest = rest.filter(w => !claim(w, () => true));
    for (const w of rest) {
      const el = document.createElement('div'); el.className = 'pc ' + (w.p >> 3 ? 'b' : 'w');
      el.innerHTML = `<svg viewBox="1.7 1.8 41.6 41.6">${root.Art.pieces[LET[w.p & 7].toUpperCase()]}</svg>`; this.box.append(el); next.push({ ...w, el });
    }
    for (const o of left) { o.el.classList.add('gone'); setTimeout(() => o.el.remove(), 230); }
    for (const o of next) this.move(o);
    this.pcs = next;
  }
  move(o) { const [x, y] = this.xy(o.q); o.el.style.transform = `translate(${x * 100}%, ${y * 100}%)`; }
  draw() {
    const S = this.s, tg = this.sel === null ? [] : S.legal.filter(m => from(m) === this.sel).map(to), movers = new Set(S.legal.map(from));
    this.el.classList.toggle('live', !!S.legal.length); for (const o of this.pcs) o.el.classList.toggle('lift', o.q === this.sel);
    this.cells.forEach((c, i) => {
      const q = this.at(i), p = S.b[q];
      c.tabIndex = i === this.cur ? 0 : -1;
      const x = i & 7, r = i >> 3; c.dataset.f = r === 7 ? sqName(q)[0] : ''; c.dataset.r = x === 0 ? sqName(q)[1] : '';
      c.classList.toggle('last', (S.last || []).includes(q)); c.classList.toggle('sel', q === this.sel || (S.good || []).includes(q));
      c.classList.toggle('dot', tg.includes(q) && !p); c.classList.toggle('cap', tg.includes(q) && !!p); c.classList.toggle('own', movers.has(q));
      c.setAttribute('aria-label', `${sqName(q)}${p ? `, ${p >> 3 ? 'black' : 'white'} ${NAME[p & 7]}` : ''}${q === this.sel ? ', selected' : tg.includes(q) ? ', can move here' : ''}${(S.stars || []).includes(q) ? ', star' : ''}${(S.sq || []).includes(q) ? ', marked' : ''}`);
    });
    let u = '', o = '';
    for (const q of S.stars || []) { const [x, y] = this.xy(q); u += `<g class="star" transform="translate(${x + .14} ${y + .14}) scale(.03)"><path d="M12 3.300l2.700 5.500 6 .9-4.300 4.200 1 6-5.400-2.800-5.400 2.800 1-6L3.300 9.700l6-.9z"/></g>`; }
    for (const q of S.sq || []) { const [x, y] = this.xy(q); o += `<rect class="edge" x="${x + .035}" y="${y + .035}" width=".93" height=".93" rx=".07"/><rect class="ring" x="${x + .035}" y="${y + .035}" width=".93" height=".93" rx=".07"/><g transform="translate(${x + .86} ${y + .14})"><circle class="badge" r=".17"/><path class="x" d="M-.06-.06l.12.12m0-.12l-.12.12"/></g>`; }
    for (const [a, z, bad] of S.ar || []) {
      const [ax, ay] = this.xy(a), [zx, zy] = this.xy(z), dx = zx - ax, dy = zy - ay, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l;
      const at = (k, w) => `${(ax + .5 + ux * k - uy * w).toFixed(3)} ${(ay + .5 + uy * k + ux * w).toFixed(3)}`, h = l - (bad ? .3 : .08);
      o += `<g class="arrow ${bad ? 'bad' : ''}">${bad ? `<path class="case" d="M${at(.2, 0)}L${at(h - .25, 0)}"/><path class="caseh" d="M${at(h + .07, 0)}L${at(h - .38, -.29)}L${at(h - .38, .29)}z"/>` : ''}<path class="stem" d="M${at(.2, 0)}L${at(h - .27, 0)}"/><path class="head" d="M${at(h, 0)}L${at(h - .33, -.22)}L${at(h - .33, .22)}z"/></g>`;
    }
    this.under.innerHTML = u; this.over.innerHTML = o;
  }
  tap(q) {
    const S = this.s;
    if (this.sel !== null && q !== this.sel) { const ms = S.legal.filter(m => from(m) === this.sel && to(m) === q); if (ms.length) { this.sel = null; this.draw(); return this.onMove(ms); } }
    this.sel = this.sel !== q && S.legal.some(m => from(m) === q) ? q : null; this.draw();
  }
  down(e) {
    const c = e.target.closest('button'); if (!c || e.button) return;
    const i = +c.dataset.i, q = this.at(i); this.cur = i; this.pend = -1;
    if (!this.s.legal.length) return;
    const mine = this.s.legal.some(m => from(m) === q), was = this.sel === q;
    if (!mine) { this.pend = q; return; } /* wait for the click, or it would land on a sheet this opens */
    this.sel = q; this.draw();
    const o = this.pcs.find(o => o.q === q), r = this.el.getBoundingClientRect(), sz = r.width / 8, x0 = e.clientX, y0 = e.clientY; let drag = false;
    const mv = ev => {
      if (!drag && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 7) return;
      drag = true; o.el.classList.add('drag');
      o.el.style.transform = `translate(${ev.clientX - r.left - sz / 2}px, ${ev.clientY - r.top - sz * (ev.pointerType === 'touch' ? .9 : .5)}px)`;
    };
    const end = ev => {
      removeEventListener('pointermove', mv); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
      if (!drag) { if (was) { this.sel = null; this.draw(); } return; }
      const x = Math.floor((ev.clientX - r.left) / sz), y = Math.floor((ev.clientY - r.top) / sz), over = x >= 0 && x < 8 && y >= 0 && y < 8 ? this.at(y * 8 + x) : -1;
      const ms = ev.type === 'pointerup' ? this.s.legal.filter(m => from(m) === q && to(m) === over) : [];
      this.move(o); if (calm() || !ms.length) o.el.classList.remove('drag'); else requestAnimationFrame(() => o.el.classList.remove('drag'));
      this.sel = null; this.draw();
      if (ms.length) { const p = this.xy(over); o.el.style.transform = `translate(${p[0] * 100}%, ${p[1] * 100}%)`; this.onMove(ms); }
    };
    addEventListener('pointermove', mv); addEventListener('pointerup', end); addEventListener('pointercancel', end);
  }
}
root.Board = Board;
})(self);
