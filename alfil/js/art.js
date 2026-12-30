/* Alfil artwork: chess pieces (45x45), coaches (200x200) and icons (24x24).
   Original drawings, inner SVG markup only. Pieces take --pf (fill), --ps (outline), --pd (inner detail), --ph (halo). */
(function (root) {
'use strict';
const G = (s, d) => `<g fill="var(--ph)" stroke="var(--ph)" stroke-width="4.6" stroke-linejoin="round" stroke-linecap="round">${s}</g><g fill="var(--pf)" stroke="var(--ps)" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">${s}</g>` +
  (d ? `<g fill="none" stroke="var(--pd)" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${d}</g>` : '');
const BASE = '<path d="M9.8 39.6v-2.3c0-1.8 1.4-3.2 3.2-3.2h19c1.8 0 3.2 1.4 3.2 3.2v2.3z"/>';

const pieces = {
  P: G('<path d="M17.9 20.5c-.2 6-1.9 9.8-5.3 13.6h19.8c-3.4-3.8-5.1-7.6-5.3-13.600z"/><path d="M12.2 39.600v-2.300c0-1.8 1.4-3.2 3.2-3.200h14.200c1.8 0 3.2 1.4 3.2 3.200v2.300z"/><circle cx="22.5" cy="13.6" r="6.2"/><rect x="15.3" y="19" width="14.4" height="3.6" rx="1.8"/>'),
  R: G(BASE + '<path d="M14.8 18.600h15.400l1.5 15.500H13.300z"/><path d="M11.3 7.600h5.400v3.600h3.100V7.600h5.400v3.600h3.100V7.600h5.400v7.800c0 1.8-1.4 3.2-3.2 3.200h-16c-1.8 0-3.2-1.4-3.2-3.200z"/>', '<path d="M18 23.500h4M24 28.500h4"/>'),
  N: G(BASE + '<path d="M12.6 34.100c0-5.3 2.5-8.1 5.6-11 .7-.7.3-1.7-.7-1.4-2.3.6-3.9 1.6-5.3 3.5-.9 1.2-2.4 1.4-3.6.600l-1.5-1c-1.2-.8-1.5-2.4-.8-3.700l5.1-9.100c.8-1.5 1.9-2.6 3.3-3.400l.5-4.600c.1-.7.9-1 1.4-.500l3.7 3.500C28.5 8.2 34 15 34 24.500c0 3.7-.6 6.7-1.7 9.600z"/>', '<path d="M24.6 11.600c3.7 2.8 5.4 7.3 5.3 12.7"/><circle cx="16.6" cy="13.6" r=".9" fill="var(--pd)"/><path d="M9.3 21.600l.7.6"/>'),
  B: G(BASE + '<path d="M17.6 26.300h9.800l2.4 7.800H15.200z"/><path d="M22.5 8.300c5 3.6 8.1 7.7 8.1 11.9 0 3.7-2.5 6.1-8.1 6.100s-8.1-2.4-8.1-6.100c0-4.2 3.1-8.3 8.1-11.900z"/><circle cx="22.5" cy="6.5" r="2.5"/><rect x="15" y="25" width="15" height="3.4" rx="1.7"/>', '<path d="M25.8 14l-4.6 6.3"/>'),
  Q: G(BASE + '<path d="M9.4 14.200l5.3 7.2 2.5-10.6 5.3 9 5.3-9 2.5 10.6 5.3-7.2-3.5 19.900H12.900z"/><circle cx="8.7" cy="12.1" r="2.4"/><circle cx="16.7" cy="8.6" r="2.4"/><circle cx="28.3" cy="8.6" r="2.4"/><circle cx="36.3" cy="12.1" r="2.4"/>', '<path d="M14.6 29.300h15.8"/>'),
  K: G(BASE + '<path d="M22.5 4.200v8M18.9 7.400h7.2" stroke-width="2.6"/><path d="M12.5 34.100C8.9 28.6 6.9 25.4 6.9 21.500c0-4 3-6.9 6.8-6.9 3.3 0 5.8 1.7 7 4.3 0-3.5.7-5.7 1.8-7.2 1.1 1.5 1.8 3.7 1.8 7.2 1.2-2.6 3.7-4.3 7-4.3 3.8 0 6.8 2.9 6.8 6.9 0 3.9-2 7.1-5.6 12.600z"/>', '<path d="M14.2 29.300h16.600M22.5 20.500v5"/>')
};

/* eyes shared by the coaches: white glint keeps them alive at 40px */
const eye = (x, y, r = 7) => `<g class="eye"><circle cx="${x}" cy="${y}" r="${r}" fill="#2c1338"/><circle cx="${x + r * .3}" cy="${y - r * .35}" r="${r * .3}" fill="#fff"/></g>`;
const brows = (a, b, w = 5, c = '#2c1338') => `<g class="brow" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"><path d="${a}"/><path d="${b}"/></g>`;
const mouths = (h, w, sw = 4.5, c = '#2c1338') => `<g class="mouth-happy" fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${h}</g><g class="mouth-worry" fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${w}</g>`;

const coaches = {
  fil: `<path d="M38 200c2-34 24-52 62-52s60 18 62 52z" fill="#5d5a94"/><path d="M100 148c38 0 60 18 62 52h-34c0-22-8-40-28-52z" fill="#4b477f"/>
<path d="M62 60C38 38 8 48 5 84c-3 34 18 66 44 62 16-2 24-14 26-28z" fill="#7b78b5"/><path d="M58 72c-14-14-34-8-37 14-2 22 11 42 27 41 10-1 16-9 18-19z" fill="#e79bab"/>
<path d="M138 60c24-22 54-12 57 24 3 34-18 66-44 62-16-2-24-14-26-28z" fill="#6966a3"/><path d="M142 72c14-14 34-8 37 14 2 22-11 42-27 41-10-1-16-9-18-19z" fill="#cf7f96"/>
<path d="M100 26c34 0 50 24 50 54 0 26-14 40-28 48H78C64 120 50 106 50 80c0-30 16-54 50-54z" fill="#908dc9"/><path d="M100 26c34 0 50 24 50 54 0 26-14 40-28 48h-14c18-14 26-32 24-56-2-20-12-36-32-46z" fill="#7b78b5"/>
<path d="M78 128c-10 4-18 14-16 24 1 6 8 7 11 1 3-7 9-10 15-11zM122 128c10 4 18 14 16 24-1 6-8 7-11 1-3-7-9-10-15-11z" fill="#fff4dc"/>
<path d="M80 98c0-8 40-8 40 0l-4 42c-1 14 4 22 14 21 6-1 8-6 7-11 0-6 10-7 12 0 3 14-6 27-22 27-20 0-30-14-31-34z" fill="#908dc9"/><path d="M120 98l-4 42c-1 14 4 22 14 21 6-1 8-6 7-11 0-6 10-7 12 0 3 14-6 27-22 27-13 0-20-8-23-18-2-16 2-40 4-61z" fill="#7b78b5"/>
<path d="M88 114h22M90 126h17M92 138h14" fill="none" stroke="#5d5a94" stroke-width="3.5" stroke-linecap="round"/>
<path d="M64 42C74 30 86 25 100 25s26 5 36 17L100 86z" fill="#d8352a"/><path d="M100 25c14 0 26 5 36 17l-36 44z" fill="#b3241f"/><path d="M64 42l36 44 36-44" fill="none" stroke="#ffc94d" stroke-width="5" stroke-linejoin="round"/><path d="M100 40l9 12-9 12-9-12z" fill="#ffc94d"/><circle cx="100" cy="91" r="5" fill="#ffc94d"/>
${eye(72, 88)}${eye(128, 88)}${brows('M61 72q8-6 17-1', 'M122 71q9-5 17 1')}${mouths('<path d="M72 112q3 7 10 8M128 112q-3 7-10 8"/>', '<path d="M70 119q5-6 11-5M130 119q-5-6-11-5"/>', 4)}`,

  roc: `<path d="M34 200c0-36 24-58 66-58s66 22 66 58z" fill="#14656b"/><path d="M100 142c42 0 66 22 66 58h-36c2-26-8-44-30-58z" fill="#0e4d54"/>
<path d="M64 158l36 34 36-34 6 14-42 28-42-28z" fill="#fff4dc"/>
<path d="M84 40C76 20 60 12 46 14c10 8 14 18 18 30zM100 34c-2-18-10-28-22-32 4 12 6 24 8 36zM116 38c2-18 14-30 30-32-8 12-12 24-14 38z" fill="#d8352a"/>
<path d="M100 28c38 0 58 26 58 62 0 38-24 66-58 66S42 128 42 90c0-36 20-62 58-62z" fill="#1d8288"/><path d="M100 28c38 0 58 26 58 62 0 38-24 66-58 66 24-20 34-42 32-70-2-26-12-46-32-58z" fill="#14656b"/>
<path d="M100 82c-8-22-44-20-48 8-2 22 14 40 32 44h32c18-4 34-22 32-44-4-28-40-30-48-8z" fill="#fff4dc"/><path d="M148 90c-4-28-40-30-48-8v52h16c18-4 34-22 32-44z" fill="#f1dcbc"/>
${eye(76, 90, 8)}${eye(124, 90, 8)}
<path d="M82 104c4-12 32-12 36 0 3 12-2 22-10 30-2 8-5 14-8 16-3-2-6-8-8-16-8-8-13-18-10-30z" fill="#ffb31a"/><path d="M118 104c3 12-2 22-10 30-2 8-5 14-8 16V95c8 0 16 3 18 9z" fill="#e58a0b"/><circle cx="93" cy="108" r="2.5" fill="#2c1338"/><circle cx="107" cy="108" r="2.5" fill="#2c1338"/>
${brows('M58 74l30 6', 'M142 74l-30 6', 7)}${mouths('<path d="M80 120q8 8 20 8t20-8"/>', '<path d="M82 128q8-6 18-6t18 6"/>', 3.5)}`,

  asba: `<path d="M44 200c0-32 20-54 56-54s56 22 56 54z" fill="#8a3a22"/><path d="M100 146c36 0 56 22 56 54h-32c0-24-6-42-24-54z" fill="#6c2a19"/>
<path d="M138 30c26 16 36 60 24 104-4 16-10 30-20 40-2-34-2-70-14-104z" fill="#2c1338"/>
<path d="M66 50C56 32 56 14 62 4c14 8 24 20 28 36zM134 50c10-18 10-36 4-46-14 8-24 20-28 36z" fill="#b9552f"/><path d="M71 42c-5-10-6-20-4-27 7 6 12 13 15 22z" fill="#f0a987"/><path d="M129 42c5-10 6-20 4-27-7 6-12 13-15 22z" fill="#f0a987"/>
<path d="M100 30c30 0 42 18 42 42 0 20-8 38-12 62-2 12 4 20 4 32 0 16-14 26-34 26s-34-10-34-26c0-12 6-20 4-32-4-24-12-42-12-62 0-24 12-42 42-42z" fill="#c9653a"/><path d="M100 30c30 0 42 18 42 42 0 20-8 38-12 62-2 12 4 20 4 32 0 16-14 26-34 26 12-20 10-40 14-66 4-34 6-66-14-96z" fill="#a8492a"/>
<path d="M100 50c10 0 13 12 11 28l-5 46H94l-5-46c-2-16 1-28 11-28z" fill="#fff4dc"/>
<path d="M100 136c22 0 36 12 36 30 0 16-14 26-36 26s-36-10-36-26c0-18 14-30 36-30z" fill="#f0a987"/><path d="M100 136c22 0 36 12 36 30 0 16-14 26-36 26 16-14 20-34 0-56z" fill="#dd8a68"/>
<path d="M84 154q-7 0-7 8M116 154q7 0 7 8" fill="none" stroke="#6c2a19" stroke-width="6" stroke-linecap="round"/>
<path d="M68 122q32 12 64 0M61 92l8 30M139 92l-8 30" fill="none" stroke="#2c1338" stroke-width="5" stroke-linecap="round"/><circle cx="68" cy="123" r="6" fill="#ffc94d"/><circle cx="132" cy="123" r="6" fill="#ffc94d"/>
<path d="M76 34C84 14 112 8 128 22c-6 2-8 6-8 12-4-4-8-4-10-2 0 14-6 26-18 34 2-10 0-18-4-24-2 8-8 14-16 16 4-8 4-16 4-24z" fill="#2c1338"/>
${eye(72, 82, 8)}${eye(128, 82, 8)}${brows('M60 65q10-8 20-3', 'M120 62q10-5 20 3')}${mouths('<path d="M82 173q18 13 36 0"/>', '<path d="M84 179q16-9 32 0"/>')}`,

  vizier: `<path d="M40 200c0-32 22-50 60-50s60 18 60 50z" fill="#d8352a"/><path d="M100 150c38 0 60 18 60 50h-34c0-22-8-38-26-50z" fill="#b3241f"/><path d="M76 152l24 30 24-30-8-6H84z" fill="#fff4dc"/><path d="M40 200c0-32 22-50 60-50" fill="none"/>
<path d="M44 100C32 78 30 54 36 40c18 6 32 18 40 34zM156 100c12-22 14-46 8-60-18 6-32 18-40 34z" fill="#6b5b80"/><path d="M50 88c-7-13-9-26-7-35 10 5 18 13 23 22zM150 88c7-13 9-26 7-35-10 5-18 13-23 22z" fill="#e79bab"/>
<path d="M100 60c40 0 60 22 60 52 0 32-26 50-60 50s-60-18-60-50c0-30 20-52 60-52z" fill="#7d6c94"/><path d="M100 60c40 0 60 22 60 52 0 32-26 50-60 50 28-14 38-32 36-54-2-24-12-40-36-48z" fill="#6b5b80"/>
<path d="M100 122c10-6 32-2 32 14 0 14-14 24-32 24s-32-10-32-24c0-16 22-20 32-14z" fill="#fff4dc"/>
<path d="M56 106q14-15 30 0-3 13-15 13t-15-13zM144 106q-14-15-30 0 3 13 15 13t15-13z" fill="#ffc94d"/><ellipse cx="71" cy="108" rx="4" ry="9" fill="#2c1338"/><ellipse cx="129" cy="108" rx="4" ry="9" fill="#2c1338"/><path d="M53 105q16-13 34 0l-1-9H54zM147 105q-16-13-34 0l1-9h32z" fill="#5b4c70"/>
<path d="M92 121h16l-8 9z" fill="#d8352a"/><path d="M66 134l-34-6M66 142l-34 4M134 134l34-6M134 142l34 4" fill="none" stroke="#2c1338" stroke-width="2.5" stroke-linecap="round"/>
<path d="M42 82C30 48 58 12 100 12s70 36 58 70c-14-12-36-18-58-18s-44 6-58 18z" fill="#fff4dc"/><path d="M100 12c42 0 70 36 58 70-10-9-24-14-39-17 6-20-2-40-19-53z" fill="#eed6b0"/><path d="M44 66C60 42 92 26 134 24M48 42c30-8 72 0 108 26M62 26c22 0 40 6 54 16" fill="none" stroke="#cfae82" stroke-width="4" stroke-linecap="round"/>
<path d="M100 34c-10-14-6-28 6-34 2 12 4 22-2 34z" fill="#1d8288"/><circle cx="100" cy="46" r="13" fill="#ffc94d"/><circle cx="100" cy="46" r="8" fill="#d8352a"/><circle cx="97" cy="43" r="2.5" fill="#fff"/>
${brows('M58 92q12-7 26-1', 'M116 88q14-8 26 0', 4.5)}${mouths('<path d="M86 138q7 7 14-1 7 8 14 1"/>', '<path d="M88 145q12-8 24 0"/>', 4)}`
};

const icons = {
  home: '<path d="M4 11.5 12 4.500l8 7V19a1.5 1.5 0 0 1-1.5 1.500h-13A1.5 1.5 0 0 1 4 19z"/><path d="M9.5 20.500V14h5v6.5"/>',
  lessons: '<path d="M12 6.500C10 5 7 4.5 3.5 4.800v13.400c3.5-.3 6.5.2 8.5 1.8 2-1.6 5-2.1 8.5-1.800V4.800C17 4.5 14 5 12 6.500zM12 6.500V20"/>',
  practice: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8" fill="currentColor"/>',
  progress: '<path d="M4 20h16M6.5 16.500v-4M12 16.500V9M17.5 16.500V5"/>',
  back: '<path d="M14.5 5 7.5 12l7 7"/>', prev: '<path d="M14.5 5 7.5 12l7 7"/>', next: '<path d="m9.5 5 7 7-7 7"/>',
  undo: '<path d="M8.5 5 4 9.5 8.5 14"/><path d="M4 9.500h10a5.5 5.5 0 0 1 0 11h-3"/>',
  hint: '<path d="M9 17c0-2-3-3.5-3-7.200a6 6 0 0 1 12 0c0 3.7-3 5.2-3 7.200zM9.5 20.500h5"/>',
  more: '<path d="M5 5h14a1.5 1.5 0 0 1 1.5 1.500v9A1.5 1.5 0 0 1 19 17h-7l-4.5 3.500V17H5a1.5 1.5 0 0 1-1.5-1.500v-9A1.5 1.5 0 0 1 5 5zM8 9.500h8M8 12.800h5"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  voice: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.5 9.500zM15.5 9a4 4 0 0 1 0 6M18 6.500a7.5 7.5 0 0 1 0 11"/>',
  voiceoff: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.5 9.500zM16 9.500l5 5M21 9.500l-5 5"/>',
  settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  flag: '<path d="M6 21V4.500M6 5c4-2.5 8 2 12.5 0v8.500C14 15.5 10 11 6 13.5"/>',
  warn: '<path d="M12 4.5 20.5 19a.8.8 0 0 1-.7 1.2H4.2a.8.8 0 0 1-.7-1.2zM12 10v4.5M12 17.3v.1"/>',
  copy: '<rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2"/><path d="M15.5 8.500V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.500a2 2 0 0 0 2 2h2.5"/>',
  check: '<path d="m5 12.5 4.5 4.500L19 7"/>', close: '<path d="m6 6 12 12M18 6 6 18"/>',
  star: '<path d="m12 3.8 2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8z"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.500V8a4 4 0 0 1 8 0v2.5"/>',
  play: '<path d="M8 5.200v13.600c0 .8.9 1.3 1.6.8l9.4-6.800a1 1 0 0 0 0-1.600L9.6 4.400c-.7-.5-1.6 0-1.6.8z"/>',
  ask: '<path d="M8.4 9.200a3.600 3.600 0 1 1 5.800 2.900c-1.300 1-2.200 1.700-2.200 3.400M12 19v.1"/>',
  dots: '<path d="M12 5.500v.1M12 12v.1M12 18.500v.1" stroke-width="3"/>',
  pawn: '<circle cx="12" cy="6.6" r="2.900"/><path d="M9.300 10.200h5.400M10.300 10.200c0 3.300-1.100 5.300-3 7.300h9.400c-1.900-2-3-4-3-7.300M5.800 20.500h12.400v-1.200c0-1-.8-1.800-1.800-1.800H7.600c-1 0-1.800.8-1.800 1.800z"/>',
  flip: '<path d="M7.5 20V5M4 8.5 7.5 5 11 8.500M16.5 4v15M13 15.500l3.5 3.5 3.5-3.5"/>'
};
for (const k in icons) icons[k] = `<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icons[k]}</g>`;

root.Art = { pieces, coaches, icons };
if (typeof module !== 'undefined') module.exports = root.Art;
})(typeof self !== 'undefined' ? self : globalThis);
