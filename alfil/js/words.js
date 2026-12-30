/* What the coach says, in each language. coach.js decides which fact is true; this file only words it.
   Pieces are numbers 1..6 (pawn to king). `me` is true when the coach made the move.
   Hebrew speaks to the learner without choosing a gender: shared spellings (שלך, לך), past tense and infinitives. */
(function (root) {
'use strict';
const b = s => `<b>${s}</b>`, l = s => `<b dir="ltr">${s}</b>`; /* l keeps "Nf3+" in order inside right-to-left text */
const cap = s => s[0].toUpperCase() + s.slice(1);

/* ---------- English ---------- */
const N = ['', 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king'];
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const W = ['a queen', 'a rook', 'a piece', 'two pawns', 'a pawn'];
const own = me => me ? 'my' : 'your', opp = me => me ? 'your' : 'my';
const haul = a => list(a.map(([t, n]) => n > 1 ? `${['', '', 'two', 'three', 'four'][n] || n} ${N[t]}s` : `a ${N[t]}`));
const en = {
  dir: 'ltr', voice: 'en-GB', board: 'Chess board', NAME: N, b, opp,
  mate: me => `It's checkmate: ${opp(me)} king is attacked and has nowhere to go.`,
  stale: me => `${cap(opp(me))} king isn't attacked but has no legal move, so it's stalemate: a draw.`,
  fork: (me, p, t) => `That's a fork: ${own(me)} ${N[p]} attacks ${list(t.map(x => `${opp(me)} ${N[x]}`))} at the same time.`,
  promo: t => `The pawn becomes a ${N[t]}.`,
  retake: (me, s, t, lost, d) => `${me ? 'I' : 'You'} take back on ${b(s)}: ${d > 80 ? `${N[t]} for ${N[lost]}, so ${me ? 'I come' : 'you come'} out ahead.` : d < -80 ? `but only a ${N[t]} for ${N[lost]}, so ${me ? 'I am' : 'you are'} still down on that exchange.` : `${N[t]} for ${N[lost]}, an even trade.`}`,
  free: (me, t, s) => `It wins a ${N[t]} for nothing: ${opp(me)} ${N[t]} on ${s} had no defender.`,
  win: (me, t) => `It wins material: a ${N[t]} worth more than ${me ? 'I' : 'you'} give up.`,
  sac: (me, t, p) => `It takes a ${N[t]}, but ${me ? 'you' : 'I'} can take the ${N[p]} in return.`,
  trade: (p, t) => p === t ? `It offers a trade, ${N[p]} for ${N[t]}.` : `It gives a ${N[p]} for a ${N[t]}, which is about even.`,
  double: me => `Double check: ${opp(me)} king has to move.`,
  check: (me, by) => `It puts ${opp(me)} king in check${by ? ` from the ${N[by]} behind it` : ''}.`,
  castle: me => `${me ? 'I' : 'You'} castle: the king tucks in behind its pawns and the rook joins the game.`,
  pin: (me, h, s, x) => `It pins ${opp(me)} ${N[h]} on ${s}: moving it would expose the ${N[x]} behind it.`,
  threat: (me, p, x, s) => `${cap(own(me))} ${N[p]} now attacks ${opp(me)} ${N[x]} on ${b(s)}.`,
  rescue: p => `It moves the ${N[p]} out of danger.`,
  guard: (x, s) => `It protects the ${N[x]} on ${b(s)}, which was under attack.`,
  block: (x, s) => `It stops the attack on the ${N[x]} on ${b(s)}.`,
  develop: (p, c) => c.length ? `It brings a ${N[p]} into play, watching ${list(c.map(b))} in the centre.` : `It brings a ${N[p]} off the back row and into the game.`,
  centre: x => `It takes space in the centre${x ? ` and opens a path for the ${N[x]}` : ''}.`,
  open: (x, s) => `It opens a path for the ${N[x]} on ${s}.`,
  support: s => `It supports the pawn on ${b(s)}.`,
  passed: (me, n) => `None of ${opp(me)} pawns can stop this one. It is ${n} step${n === 1 ? '' : 's'} from promoting.`,
  file: (me, foe) => foe ? `The rook gets a file with none of ${own(me)} own pawns in the way.` : 'The rook takes an open file, with no pawns in its way.',
  king: () => 'With few pieces left, the king becomes a fighter, so it walks towards the centre.',
  active: (p, n, was) => `The ${N[p]} reaches more squares from here: ${n} instead of ${was}.`,
  /* why a move was a mistake */
  missMate: n => n === 1 ? 'You had checkmate in one move, and this lets my king off.' : `You had a forced checkmate in ${n} moves, and this lets my king off.`,
  gaveStale: () => "That leaves my king with no legal move but not in check. It's stalemate, so the game is a draw.",
  mated: (n, m, k) => n <= 1 ? `That lets me play ${b(m)}, and it's checkmate: your king on ${k} has no way out.` : `Your king on ${k} is in trouble. Starting with ${b(m)}, I can force checkmate in ${n} moves.`,
  hang: (p, f, x, s, guarded, w) => `My ${N[p]} on ${f} can take your ${N[x]} on ${b(s)}, ${guarded ? `and if you take back, you still lose ${W[w]} overall.` : 'and none of your pieces can take back.'}`,
  leftGuard: (m, x, s, p) => `Your ${N[m]} was protecting the ${N[x]} on ${b(s)}. With it gone, my ${N[p]} can take there.`,
  openLine: (m, p, f, x, s) => `Moving the ${N[m]} opened a line: my ${N[p]} on ${f} now reaches your ${N[x]} on ${b(s)}.`,
  ignored: (x, s) => `I was already attacking your ${N[x]} on ${b(s)}, and this move doesn't save it.`,
  takes: (p, f, x, s, w) => `My ${N[p]} on ${f} can take your ${N[x]} on ${b(s)}, and it wins ${W[w]}.`,
  forked: (m, p, t) => `I can play ${b(m)}, a fork: my ${N[p]} attacks your ${list(t.map(x => N[x]))} at once, and you can't save everything.`,
  combo: (m, r, mine, yours) => `I can answer with ${b(m)}. ${r ? `Even after your best reply, ${b(r)}, ` : 'After that, '}I win ${haul(mine)}${yours.length ? ` for ${haul(yours)}` : ''}.`,
  couldWin: (x, s, p) => `You could have won material: my ${N[x]} on ${b(s)} was there to take with your ${N[p]}.`,
  couldFree: (x, s) => `My ${N[x]} on ${b(s)} had no defender, and you could have taken it for free.`,
  wouldWin: (m, w, t) => `${b(m)} would have won ${W[w]}. ${t}`.trim(),
  noCastle: m => `Your king can't castle any more after that, so it stays in the middle where I can attack it. ${b(m)} kept it safer.`,
  queenOut: (m, t) => `The queen is out early, and I can gain time chasing it. ${b(m)} was better. ${t}`,
  stronger: (m, t) => t ? `${b(m)} was stronger. ${t}` : `${b(m)} was stronger: it keeps your pieces working together, while this gives me the freer game.`,
  /* hints */
  tryMove: (m, t, p) => `Try ${b(m)}. ${t || `It gives your ${N[p]} a better square.`}`,
  theMove: (m, t, p) => `The move was ${b(m)}. ${t || `It gives your ${N[p]} a better square.`}`,
  mateNow: () => "There is a checkmate on the board right now. Look for a check my king can't answer.",
  mateSoon: () => 'My king is in real danger. Look at every check you have.',
  inCheck: () => 'Your king is in check. You can move it, block the line or take the attacker.',
  loosePiece: () => "One of my pieces isn't properly protected. Can you find it?",
  helpPiece: (x, s) => `One of your pieces needs help. What is attacking your ${N[x]} on ${b(s)}?`,
  think: (p, s) => `Think about your ${N[p]} on ${b(s)}. Where would it do more?`,
  lookAt: (p, s) => `Look at your ${N[p]} on ${b(s)}.`,
  /* around a move */
  better: (lead, m, t) => `${lead} ${b(m)} was a little better${t ? '. ' + t : '.'}`,
  eye: (x, s) => ` Keep an eye on your ${N[x]} on ${b(s)}.`,
  quiet: () => " It's a quiet move and attacks nothing.",
  cell: (s, p, o) => `${s}${p ? `, ${p >> 3 ? 'black' : 'white'} ${N[p & 7]}` : ''}${o.sel ? ', selected' : o.can ? ', can move here' : ''}${o.star ? ', star' : ''}${o.bad ? ', marked' : ''}`,
  said: { long: 'castles queenside', short: 'castles', takes: 'takes', queen: ' and becomes a queen', check: ', check', mate: ', checkmate' },
  KINDS: {
    hanging: { t: 'Piece left unprotected', tip: 'Before you let go of a piece, check what can take it.' },
    guard: { t: 'Moved a defender away', tip: 'Ask what your piece is protecting before you move it.' },
    line: { t: 'Opened a line', tip: 'Look at the line behind a piece before you move it.' },
    threat: { t: 'Missed my threat', tip: 'After each of my moves, ask what I want to take.' },
    fork: { t: 'Walked into a fork', tip: 'Watch for squares where one piece could hit two of yours.' },
    king: { t: 'King safety', tip: 'Castle early and keep pawns in front of your king.' },
    missed: { t: 'Missed a chance', tip: 'Look at every check and capture before you choose.' },
    combo: { t: 'Short combinations', tip: 'Follow checks and captures one move further.' },
    position: { t: 'Plans and position', tip: 'If nothing is happening, improve your least active piece.' }
  },
  COACHES: {
    fil: { name: 'Fil', kind: 'the elephant', note: 'Warm and patient',
      hi: "I'm Fil. I'll play with you, tell you why each move works, and remember what you miss.",
      best: ['Lovely.', 'Good.', 'Well seen.', 'Yes, that works.'], good: ['Good.', 'That works.', 'A sensible move.'], slip: ['Playable.', 'That holds.'],
      me: ["I'll play", "I'm going", 'My move:'], undo: ['Good idea to look again. Take your time.', 'No harm done. What else is there?'],
      win: 'You beat me, and you earned it. Well played.', lose: 'I got you this time. Let me show you the moments that mattered.', draw: "A draw. That's an honest result." },
    roc: { name: 'Roc', kind: 'the giant bird', note: 'Brief and precise',
      hi: "I'm Roc. I keep it short: what happened, and why.",
      best: ['Correct.', 'Precise.', 'Yes.'], good: ['Fine.', 'Sound.'], slip: ['Acceptable.'],
      me: ['I play', 'My move:'], undo: ['Look again.', 'Second try.'],
      win: 'You won. Clean work.', lose: 'I won. Review the key moments.', draw: 'Draw.' },
    asba: { name: 'Asba', kind: 'the horse', note: 'Full of energy',
      hi: "I'm Asba! Let's play, make some mistakes, and laugh them off together.",
      best: ['Oh, nice!', 'Great move!', 'Yes! Love it.'], good: ['Nice one!', 'Good stuff.'], slip: ['Okay, okay.', 'It works.'],
      me: ['Right, my turn:', 'Here I come:', "I'll go"], undo: ["Back we go! What's the better idea?", 'Fresh start. You can find it!'],
      win: 'You did it! What a game!', lose: "Got you! Come on, let's see where it turned.", draw: "A draw! Nobody's sad. Again?" },
    vizier: { name: 'Vizier', kind: 'the cat', note: 'Dry wit',
      hi: "I'm Vizier. I notice everything, and I'm only a little smug about it.",
      best: ['Annoyingly good.', 'I was hoping you would miss that.', 'Well. Quite.'], good: ['Respectable.', 'That will do nicely.'], slip: ['I have seen worse.', 'It has some charm.'],
      me: ['I shall play', 'Naturally,', 'My reply:'], undo: ['A wise retreat. Try again.', 'We shall say it never happened.'],
      win: 'You win. I shall be thinking about this over supper.', lose: 'Mine, I believe. Shall we look at where it slipped?', draw: 'A draw. How diplomatic.' }
  }
};

/* ---------- Hebrew ---------- */
const H = ['', 'רגלי', 'פרש', 'רץ', 'צריח', 'מלכה', 'מלך'], HP = ['', 'רגלים', 'פרשים', 'רצים', 'צריחים', 'מלכות', 'מלכים'];
const g = (t, m, f) => t === 5 ? f : m; /* the queen is the only feminine piece */
const the = t => 'ה' + H[t], hOwn = me => me ? 'שלי' : 'שלך', hOpp = me => me ? 'שלך' : 'שלי';
const and = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' ו' + a[a.length - 1];
const andSq = a => a.length < 2 ? a.map(l).join('') : a.slice(0, -1).map(l).join(', ') + ' ו-' + l(a[a.length - 1]);
const HW = ['מלכה', 'צריח', 'כלי', 'שני רגלים', 'רגלי'];
const hHaul = a => and(a.map(([t, n]) => n > 1 ? `${(t === 5 ? ['', '', 'שתי', 'שלוש', 'ארבע'] : ['', '', 'שני', 'שלושה', 'ארבעה'])[n] || n} ${HP[t]}` : H[t]));
/* "the king and both rooks", as direct objects */
const hAll = t => and([...new Set(t)].map(x => { const n = t.filter(y => y === x).length; return 'את ' + (n > 2 ? `שלוש${g(x, 'ת', '')} ה${HP[x]}` : n > 1 ? `${g(x, 'שני', 'שתי')} ה${HP[x]}` : the(x)); }));
const can = t => g(t, 'יכול', 'יכולה'), hits = t => g(t, 'תוקף', 'תוקפת'), it = t => g(t, 'אותו', 'אותה');
const he = {
  dir: 'rtl', voice: 'he-IL', board: 'לוח שחמט', NAME: H, b: l, opp: hOpp,
  mate: me => `זה מט: המלך ${hOpp(me)} מאוים ואין לו לאן לברוח.`,
  stale: me => `המלך ${hOpp(me)} לא מאוים, אבל אין לו מהלך חוקי. זה פט, כלומר תיקו.`,
  fork: (me, p, t) => `זה מזלג: ${the(p)} ${hOwn(me)} ${hits(p)} בבת אחת ${hAll(t)} ${hOpp(me)}.`,
  promo: t => `הרגלי הופך ל${H[t]}.`,
  retake: (me, s, t, lost, d) => `זו לקיחה חזרה ב-${l(s)}: ${H[t]} תמורת ${H[lost]}, ${d > 80 ? `והרווח ${hOwn(me)}.` : d < -80 ? `ועדיין יש ${me ? 'לי' : 'לך'} הפסד בחילופים האלה.` : 'חילופים שווים.'}`,
  free: (me, t, s) => `זה מרוויח ${H[t]} בחינם: שום כלי לא הגן על ${the(t)} ${hOpp(me)} ב-${l(s)}.`,
  win: (me, t) => `זה מרוויח חומר: ${H[t]}, ששווה יותר ממה ש${me ? 'אני נותן' : 'נתת'} בתמורה.`,
  sac: (me, t, p) => `זה לוקח ${H[t]}, אבל ${me ? 'יש לך אפשרות' : 'אני יכול'} לקחת בתמורה את ${the(p)}.`,
  trade: (p, t) => p === t ? `זו הצעה לחילופים, ${H[p]} תמורת ${H[t]}.` : `${H[p]} תמורת ${H[t]}, חילופים שווים פחות או יותר.`,
  double: me => `שח כפול: המלך ${hOpp(me)} חייב לזוז.`,
  check: (me, by) => `זה שח למלך ${hOpp(me)}${by ? `, מ${the(by)} שמאחור` : ''}.`,
  castle: () => 'זו הצרחה: המלך מסתתר מאחורי הרגלים שלו, והצריח מצטרף למשחק.',
  pin: (me, h, s, x) => `זה ריתוק: אם ${the(h)} ${hOpp(me)} ב-${l(s)} ${g(h, 'יזוז', 'תזוז')}, ${the(x)} ${g(h, 'שמאחוריו', 'שמאחוריה')} ${g(x, 'ייחשף', 'תיחשף')}.`,
  threat: (me, p, x, s) => `${the(p)} ${hOwn(me)} ${hits(p)} עכשיו את ${the(x)} ${hOpp(me)} ב-${l(s)}.`,
  rescue: p => `זה מוציא את ${the(p)} מסכנה.`,
  guard: (x, s) => `זה מגן על ${the(x)} ב-${l(s)}, ${g(x, 'שהיה מאוים', 'שהייתה מאוימת')}.`,
  block: (x, s) => `זה עוצר את ההתקפה על ${the(x)} ב-${l(s)}.`,
  develop: (p, c) => c.length ? `זה מכניס ${H[p]} למשחק, עם עין על ${andSq(c)} במרכז.` : `זה מוציא ${H[p]} מהשורה האחורית אל המשחק.`,
  centre: x => `זה תופס מקום במרכז${x ? ` ופותח דרך ל${H[x]}` : ''}.`,
  open: (x, s) => `זה פותח דרך ל${H[x]} ב-${l(s)}.`,
  support: s => `זה תומך ברגלי ב-${l(s)}.`,
  passed: (me, n) => `אף רגלי ${hOpp(me)} לא יכול לעצור את הרגלי הזה. ${n === 1 ? 'נשאר לו צעד אחד' : n === 2 ? 'נשארו לו שני צעדים' : `נשארו לו ${n} צעדים`} עד ההכתרה.`,
  file: (me, foe) => foe ? `הצריח מקבל טור בלי רגלים ${hOwn(me)} בדרך.` : 'הצריח תופס טור פתוח, בלי רגלים בדרך.',
  king: () => 'כשנשארים מעט כלים המלך הופך ללוחם, ולכן הוא צועד אל המרכז.',
  active: (p, n, was) => `${the(p)} ${g(p, 'מגיע', 'מגיעה')} מכאן ליותר משבצות: ${n} במקום ${was}.`,
  missMate: n => n === 1 ? 'היה לך מט במהלך אחד, והמהלך הזה נותן למלך שלי להתחמק.' : `היה לך מט כפוי ב-${n} מהלכים, והמהלך הזה נותן למלך שלי להתחמק.`,
  gaveStale: () => 'אחרי זה למלך שלי אין מהלך חוקי, אבל הוא לא בשח. זה פט, והמשחק נגמר בתיקו.',
  mated: (n, m, k) => n <= 1 ? `זה מאפשר לי לשחק ${l(m)}, וזה מט: למלך שלך ב-${l(k)} אין לאן לברוח.` : `המלך שלך ב-${l(k)} בצרות. אחרי ${l(m)} אני יכול לכפות מט ב-${n} מהלכים.`,
  hang: (p, f, x, s, guarded, w) => `${the(p)} שלי ב-${l(f)} ${can(p)} לקחת את ${the(x)} שלך ב-${l(s)}, ${guarded ? `וגם אחרי לקיחה חזרה יישאר לך הפסד של ${HW[w]}.` : 'ואין לך כלי שיכול לקחת בחזרה.'}`,
  leftGuard: (m, x, s, p) => `${the(m)} שלך ${g(m, 'הגן', 'הגנה')} על ${the(x)} ב-${l(s)}. עכשיו, בלי ההגנה הזאת, ${the(p)} שלי ${can(p)} לקחת שם.`,
  openLine: (m, p, f, x, s) => `הזזת ${the(m)} פתחה קו: ${the(p)} שלי ב-${l(f)} ${g(p, 'מגיע', 'מגיעה')} עכשיו אל ${the(x)} שלך ב-${l(s)}.`,
  ignored: (x, s) => `כבר תקפתי את ${the(x)} שלך ב-${l(s)}, והמהלך הזה לא מציל ${it(x)}.`,
  takes: (p, f, x, s, w) => `${the(p)} שלי ב-${l(f)} ${can(p)} לקחת את ${the(x)} שלך ב-${l(s)}, וזה רווח של ${HW[w]}.`,
  forked: (m, p, t) => `אני יכול לשחק ${l(m)}, וזה מזלג: ${the(p)} שלי ${hits(p)} בבת אחת ${hAll(t)} שלך, ואי אפשר להציל הכול.`,
  combo: (m, r, mine, yours) => `אני יכול לענות ${l(m)}. ${r ? `גם אחרי התשובה הטובה ביותר שלך, ${l(r)}, ` : 'אחרי זה '}אני מרוויח ${hHaul(mine)}${yours.length ? ` תמורת ${hHaul(yours)}` : ''}.`,
  couldWin: (x, s, p) => `היה כאן רווח בחומר: אפשר היה לקחת את ${the(x)} שלי ב-${l(s)} עם ${the(p)} שלך.`,
  couldFree: (x, s) => `שום כלי לא הגן על ${the(x)} שלי ב-${l(s)}, ואפשר היה לקחת ${it(x)} בחינם.`,
  wouldWin: (m, w, t) => `${l(m)} היה מרוויח ${HW[w]}. ${t}`.trim(),
  noCastle: m => `אחרי זה המלך שלך כבר לא יכול להצריח, והוא נשאר במרכז, שם אני יכול לתקוף אותו. ${l(m)} היה שומר עליו טוב יותר.`,
  queenOut: (m, t) => `המלכה יצאה מוקדם, ואני יכול להרוויח זמן כשאני רודף אחריה. ${l(m)} היה עדיף. ${t}`,
  stronger: (m, t) => t ? `${l(m)} היה חזק יותר. ${t}` : `${l(m)} היה חזק יותר: הוא שומר על שיתוף פעולה בין הכלים שלך, והמהלך הזה נותן לי משחק חופשי יותר.`,
  tryMove: (m, t, p) => `כדאי לנסות ${l(m)}. ${t || `זה נותן ל${H[p]} שלך משבצת טובה יותר.`}`,
  theMove: (m, t, p) => `המהלך היה ${l(m)}. ${t || `זה נותן ל${H[p]} שלך משבצת טובה יותר.`}`,
  mateNow: () => 'יש עכשיו מט על הלוח. כדאי לחפש שח שלמלך שלי אין עליו תשובה.',
  mateSoon: () => 'המלך שלי בסכנה אמיתית. כדאי לבדוק כל שח שיש לך.',
  inCheck: () => 'המלך שלך בשח. אפשר להזיז אותו, לחסום את הקו או לקחת את הכלי שתוקף.',
  loosePiece: () => 'אחד הכלים שלי לא מוגן כמו שצריך. איזה מהם?',
  helpPiece: (x, s) => `אחד הכלים שלך צריך עזרה. מה תוקף את ${the(x)} שלך ב-${l(s)}?`,
  think: (p, s) => `כדאי לחשוב על ${the(p)} שלך ב-${l(s)}. איפה ${g(p, 'הוא יועיל', 'היא תועיל')} יותר?`,
  lookAt: (p, s) => `כדאי להסתכל על ${the(p)} שלך ב-${l(s)}.`,
  better: (lead, m, t) => `${lead} ${l(m)} היה קצת יותר טוב. ${t}`.trim(),
  eye: (x, s) => ` כדאי לשים עין על ${the(x)} שלך ב-${l(s)}.`,
  quiet: () => ' זה מהלך שקט, הוא לא תוקף כלום.',
  cell: (s, p, o) => `${s}${p ? `, ${H[p & 7]} ${p >> 3 ? g(p & 7, 'שחור', 'שחורה') : g(p & 7, 'לבן', 'לבנה')}` : ''}${o.sel ? ', נבחר' : o.can ? ', אפשר לזוז לכאן' : ''}${o.star ? ', כוכב' : ''}${o.bad ? ', מסומן' : ''}`,
  said: { long: 'הצרחה גדולה', short: 'הצרחה', takes: 'לוקח', queen: ' והופך למלכה', check: ', שח', mate: ', מט' },
  KINDS: {
    hanging: { t: 'כלי בלי הגנה', tip: 'לפני שעוזבים כלי, כדאי לבדוק מה יכול לקחת אותו.' },
    guard: { t: 'הזזת כלי מגן', tip: 'לפני שמזיזים כלי, כדאי לשאול על מה הוא מגן.' },
    line: { t: 'פתיחת קו', tip: 'לפני שמזיזים כלי, כדאי להסתכל על הקו שמאחוריו.' },
    threat: { t: 'איום שלי שהתפספס', tip: 'אחרי כל מהלך שלי, כדאי לשאול מה אני רוצה לקחת.' },
    fork: { t: 'כניסה למזלג', tip: 'כדאי לחפש משבצות שמהן כלי אחד תוקף שניים שלך.' },
    king: { t: 'ביטחון המלך', tip: 'כדאי להצריח מוקדם ולהשאיר רגלים לפני המלך.' },
    missed: { t: 'הזדמנות שהתפספסה', tip: 'לפני שבוחרים, כדאי לבדוק כל שח וכל לקיחה.' },
    combo: { t: 'צירופים קצרים', tip: 'כדאי לעקוב אחרי שחים ולקיחות עוד מהלך אחד קדימה.' },
    position: { t: 'תכניות ועמדה', tip: 'כשלא קורה כלום, כדאי לשפר את הכלי הכי פחות פעיל.' }
  },
  COACHES: {
    fil: { name: 'פיל', kind: 'הפיל', note: 'חם וסבלני',
      hi: 'אני פיל. נשחק יחד, אסביר לך למה כל מהלך עובד, ואזכור את מה שהתפספס.',
      best: ['יפה מאוד.', 'טוב.', 'ראייה טובה.', 'כן, זה עובד.'], good: ['טוב.', 'זה עובד.', 'מהלך הגיוני.'], slip: ['אפשרי.', 'זה מחזיק.'],
      me: ['אני משחק', 'אני בוחר', 'המהלך שלי:'], undo: ['רעיון טוב להסתכל שוב. אין לחץ.', 'לא קרה כלום. מה עוד יש?'],
      win: 'ניצחת אותי, וביושר. כל הכבוד.', lose: 'הפעם ניצחתי. אשמח להראות לך את הרגעים שהכריעו.', draw: 'תיקו. תוצאה הוגנת.' },
    roc: { name: 'זיז', kind: 'הציפור הענקית', note: 'קצר ומדויק',
      hi: 'אני זיז. אני מקצר: מה קרה, ולמה.',
      best: ['נכון.', 'מדויק.', 'כן.'], good: ['בסדר.', 'תקין.'], slip: ['סביר.'],
      me: ['אני משחק', 'המהלך שלי:'], undo: ['מבט נוסף.', 'ניסיון שני.'],
      win: 'ניצחת. עבודה נקייה.', lose: 'ניצחתי. כדאי לעבור על הרגעים החשובים.', draw: 'תיקו.' },
    asba: { name: 'אסבה', kind: 'הסוס', note: 'מלא מרץ',
      hi: 'אני אסבה! נשחק, נטעה קצת, ונצחק על זה ביחד.',
      best: ['איזה יופי!', 'מהלך מעולה!', 'כן! אהבתי.'], good: ['יפה!', 'אחלה.'], slip: ['נו, בסדר.', 'זה עובד.'],
      me: ['טוב, תורי:', 'אני בא:', 'אני הולך על'], undo: ['חוזרים אחורה! מה הרעיון הטוב יותר?', 'התחלה חדשה. התשובה שם!'],
      win: 'הצלחת! איזה משחק!', lose: 'תפסתי אותך! קדימה, נראה איפה זה התהפך.', draw: 'תיקו! אף אחד לא עצוב. עוד פעם?' },
    vizier: { name: 'וזיר', kind: 'החתול', note: 'הומור יבש',
      hi: 'אני וזיר. אני שם לב להכול, ורק קצת מתגאה בזה.',
      best: ['טוב עד כדי עצבים.', 'קיוויתי שזה יתפספס.', 'ובכן. אכן.'], good: ['מכובד.', 'זה בהחלט יספיק.'], slip: ['ראיתי גרועים מזה.', 'יש בזה חן מסוים.'],
      me: ['אשחק', 'כמובן,', 'התשובה שלי:'], undo: ['נסיגה חכמה. ניסיון נוסף.', 'נסכים שזה מעולם לא קרה.'],
      win: 'ניצחת. אחשוב על זה בארוחת הערב.', lose: 'שלי, כמדומני. נבדוק איפה זה החליק?', draw: 'תיקו. כמה דיפלומטי.' }
  }
};
root.Words = { en, he };
if (typeof module !== 'undefined') module.exports = root.Words;
})(typeof self !== 'undefined' ? self : globalThis);
