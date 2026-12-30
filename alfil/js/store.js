/* Saved state, on this device. Works without storage too, it just won't last. */
(function (root) {
'use strict';
const KEY = 'alfil.v1', DAY = 864e5;
const fresh = () => ({ v: 1, coach: 'fil', voice: false, sound: true, talk: 'all', theme: 'system', ready: false, level: 1, plan: 'free', trialEnds: 0, trialUsed: false, used: 0, game: null, games: [], mistakes: [], lessons: {}, fixed: 0, ask: {}, lang: 'en' });
const native = () => /^(he|iw)\b/i.test(root.navigator && navigator.language || '') ? 'he' : 'en'; /* first visit follows the phone */
let S = { ...fresh(), lang: native() };
const load = t => { const d = JSON.parse(t); if (!d || d.v !== 1 || !Array.isArray(d.games) || !Array.isArray(d.mistakes) || typeof d.lessons !== 'object') throw Error('Not an Alfil backup'); return { ...fresh(), ...d }; };
try { const t = localStorage.getItem(KEY); if (t) S = load(t); } catch (e) { /* start fresh */ }
const Store = {
  get s() { return S; },
  kept: true,
  save() { try { localStorage.setItem(KEY, JSON.stringify(S)); Store.kept = true; } catch (e) { Store.kept = false; } },
  coaching: () => S.plan === 'paid' || S.trialEnds > Date.now(),
  freeLeft: () => Math.max(0, 3 - S.used),
  /* spaced practice: each success waits longer, a miss starts again */
  GAPS: [0, 1, 3, 7, 21],
  due: (now = Date.now()) => S.mistakes.filter(m => m.due <= now).sort((a, b) => a.due - b.due),
  solved(m) { m.box++; if (m.box >= Store.GAPS.length) { S.mistakes = S.mistakes.filter(x => x !== m); S.fixed++; } else m.due = Date.now() + Store.GAPS[m.box] * DAY - 36e5; Store.save(); return m.box >= Store.GAPS.length ? 0 : Store.GAPS[m.box]; },
  missed(m) { m.box = 0; m.due = Date.now(); Store.save(); },
  pack: () => btoa(unescape(encodeURIComponent(JSON.stringify(S)))),
  unpack(t) { S = load(decodeURIComponent(escape(atob(t.replace(/\s/g, ''))))); Store.save(); },
  reset() { S = { ...fresh(), lang: S.lang }; Store.save(); }
};
root.Store = Store;
})(self);
