#!/usr/bin/env node
// Draws docs/network.svg, and docs/network.png from it with Chrome: the network as a puzzle on top of Skyfall.
// The tools under each piece are the ones network/stage.mjs gives it.
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const W = 1600, H = 920, CW = 250, X0 = 50, TOP = 220, ROW = 112, SHORT = TOP + 3 * ROW, FLOOR = 690, BAR = 120;
const col = (i) => X0 + i * CW;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const text = (x, y, s, size, extra = '') => `<text x="${x}" y="${y}" font-size="${size}" ${extra}>${esc(s)}</text>`;

/** A piece with knobs on its right side at `out`. Drawn right to left, a knob lies in its neighbour like in a socket. */
function piece(x, y, w, h, fill, out = []) {
  const knobs = out.map((cy) => `V${cy - 11} a20,20 0 1 1 0,22`).join(' ');
  return `<path d="M${x + 12},${y} H${x + w} ${knobs} V${y + h} H${x + 12} q-12,0 -12,-12 V${y + 12} q0,-12 12,-12 Z" fill="${fill}" stroke="#0a0a0a" stroke-width="5" stroke-linejoin="round"/>`;
}
const mids = [0, 1, 2].map((i) => TOP + ROW * i + ROW / 2);
const mid = mids[1];
const words = (x, y, name, lines) => text(x + 52, y, name, 30, 'font-weight="700"') + lines.map((l, i) => text(x + 52, y + 32 + i * 25, l, 19)).join('');
const tools = (i, list) => text(col(i) + CW / 2, FLOOR - 62, list, 19, 'text-anchor="middle" font-weight="700"');

const LOOK = '#22d3ee', THINK = '#a78bfa', VOTE = '#facc15', YOU = '#f472b6', HANDS = '#ff9f43', SKY = '#e8eef7';
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Avenir Next, Helvetica Neue, Arial, sans-serif" fill="#0a0a0a">
<rect width="${W}" height="${H}" fill="#0a0a0a"/>
<g fill="#fff">${text(X0, 82, 'Many minds, one pair of hands', 46, 'font-weight="700"')}${text(X0, 122, 'Only the pieces that plug into Skyfall can reach the Mac. Only one of them can act.', 24, 'fill="#b8b8b8"')}</g>
<path d="M${col(2) + CW / 2},${TOP + 4} C${col(2) + CW / 2},${TOP - 62} ${col(5) + CW / 2},${TOP - 62} ${col(5) + CW / 2},${TOP + 4}" fill="none" stroke="${VOTE}" stroke-width="3" stroke-dasharray="3 9" stroke-linecap="round"/>
${text(col(4), TOP - 58, 'no to-dos: nobody is asked, nothing is touched', 18, `text-anchor="middle" fill="${VOTE}"`)}
${piece(col(5), TOP, CW, FLOOR - TOP, LOOK)}${words(col(5), TOP + 62, 'checker', ['Looks again.', 'Done means it is', 'on the screen, not', 'that hands said so.'])}
${piece(col(4), TOP, CW, FLOOR - TOP, HANDS, [mid])}${words(col(4), TOP + 62, 'hands', ['Types what you', 'approved, one step', 'at a time. Stops at', 'the first no.'])}
${piece(col(3), TOP, CW, SHORT - TOP, YOU, [mid])}${words(col(3), TOP + 62, 'you', ['Approve the whole', 'list once, or change', 'it. Say no, and', 'nothing happens.'])}
${piece(col(2), TOP, CW, SHORT - TOP, VOTE, [mid])}${words(col(2), TOP + 62, 'agree', ['Two of three', 'must choose a line.', 'What was left out', 'is shown to you.'])}
${mids.map((m, i) => piece(col(1), TOP + ROW * i, CW, ROW, THINK, [m]) + words(col(1), TOP + ROW * i + 50, `thinker ${i + 1}`, [['Any agent you like.', 'Names line numbers.', 'Never sees the Mac.'][i]])).join('\n')}
${piece(col(0), TOP, CW, FLOOR - TOP, LOOK, mids)}${words(col(0), TOP + 62, 'eyes', ['Reads the note', 'that is open.', 'Cannot click', 'or type.'])}
<g fill="#8a8a8a">${text(col(2) + CW / 2, SHORT + 62, 'No line to the Mac', 26, 'text-anchor="middle" font-weight="700"')}${text(col(2) + CW / 2, SHORT + 94, 'A note that fools a thinker still cannot click.', 19, 'text-anchor="middle"')}</g>
${tools(0, 'look')}${tools(4, 'open · look · press · type')}${tools(5, 'look')}
<path d="M${X0 + 14},${FLOOR} ${[0, 4, 5].map((i) => `H${col(i) + CW / 2 - 13} a24,24 0 1 1 26,0`).join(' ')} H${col(6) - 14} q14,0 14,14 V${FLOOR + BAR - 14} q0,14 -14,14 H${X0 + 14} q-14,0 -14,-14 V${FLOOR + 14} q0,-14 14,-14 Z" fill="${SKY}" stroke="#0a0a0a" stroke-width="5"/>
${text(X0 + 34, FLOOR + 56, 'Skyfall', 36, 'font-weight="700"')}${text(X0 + 34, FLOOR + 90, 'Reads the window and does exactly that step, on that very control. You allow each app and confirm each risky step.', 21)}
${[[0, 1, 'Notes'], [4, 2, 'Reminders']].map(([i, n, name]) => `<rect x="${col(i) + 8}" y="${FLOOR + BAR + 22}" width="${CW * n - 16}" height="56" rx="12" fill="none" stroke="#777" stroke-width="2"/>${text(col(i) + (CW * n) / 2, FLOOR + BAR + 58, name, 22, 'text-anchor="middle" fill="#d0d0d0"')}`).join('')}
</svg>
`;
const docs = resolve(import.meta.dirname, '../docs');
mkdirSync(docs, { recursive: true });
writeFileSync(join(docs, 'network.svg'), svg);
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const r = spawnSync(chrome, ['--headless', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=2', `--window-size=${W},${H}`, `--screenshot=${join(docs, 'network.png')}`, `file://${join(docs, 'network.svg')}`], { encoding: 'utf8', timeout: 30_000 });
if (r.status !== 0) throw new Error(r.stderr || String(r.error ?? r.signal));
