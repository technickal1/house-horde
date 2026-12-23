// Draws the Skewer Crew icons from the game's own art:  node tools/skewer-icons.mjs
import { createRequire } from 'module';
import { mkdirSync } from 'fs';
const require = createRequire(import.meta.url), { chromium } = require('playwright'), A = require('../skewer-crew/art.js');
const at = (x, y, s, svg) => `<g transform="translate(${x} ${y}) scale(${s})">${svg.replace(/<\/?svg[^>]*>/g, '')}</g>`;
const lantern = x => `<g transform="translate(${x} 0)"><path d="M0 0V40" stroke="#3d1f12" stroke-width="7"/><circle cy="86" r="86" fill="#ffe2ae" opacity=".22"/><ellipse cy="82" rx="50" ry="45" fill="#f7e3bd" stroke="#2b1a14" stroke-width="7"/><path d="M-46 66H46M-49 84H49M-45 102H45" stroke="#b59768" stroke-width="5"/></g>`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="100%" height="100%"><defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="#0b1238"/><stop offset=".7" stop-color="#3a3070"/></linearGradient></defs><rect width="512" height="512" fill="url(#s)"/>
<g fill="#fff"><circle cx="256" cy="60" r="5"/><circle cx="196" cy="110" r="4"/><circle cx="322" cy="118" r="4"/></g>${lantern(92)}${lantern(420)}<rect y="400" width="512" height="112" fill="#9d6036"/><rect y="400" width="512" height="14" fill="#dda468"/>
<path d="M22 268H490" stroke="#2b1a14" stroke-width="30" stroke-linecap="round"/><path d="M22 268H490" stroke="#f0cf98" stroke-width="17" stroke-linecap="round"/>
${at(66, 208, 3.1, A.icon('chicken', { marks: true }))}${at(190, 212, 3, A.icon('corn', { marks: true }))}${at(312, 212, 3, A.icon('mushroom', { marks: true }))}</svg>`;
mkdirSync(new URL('../skewer-crew/icons/', import.meta.url), { recursive: true });
const b = await chromium.launch();
for (const s of [192, 512]) { const p = await b.newPage({ viewport: { width: s, height: s } }); await p.setContent(`<body style="margin:0">${svg}</body>`); await p.screenshot({ path: new URL(`../skewer-crew/icons/icon-${s}.png`, import.meta.url).pathname }); }
await b.close();
