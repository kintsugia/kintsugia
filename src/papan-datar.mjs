// The flat board of the app, drawn from the same cut as the living one. Places are numbered 1 to 24, six to a row, like the
// six leaves of the screen behind them. The drawing is for the eye and the finger; the radio buttons beside it say the same.
import { readFileSync } from 'node:fs';
const d = JSON.parse(readFileSync(new URL('./aset/papan.json', import.meta.url), 'utf8')), [W, H] = [d.view[0], Math.round(d.view[1])], X = x => Math.round(x * d.s + d.cx), Y = y => Math.round(d.cy - y * d.s);
// Points that lie on the line between their neighbours are dropped. Corners always stay.
function thin(p, off = 1.2) {
  if (p.length < 3) return p; const [a, b] = [p[0], p.at(-1)], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy); let far = 0, at = 0;
  for (let i = 1; i < p.length - 1; i++) { const d = len ? Math.abs(dy * (p[i][0] - a[0]) - dx * (p[i][1] - a[1])) / len : Math.hypot(p[i][0] - a[0], p[i][1] - a[1]); if (d > far) { far = d; at = i; } }
  return far <= off ? [a, b] : [...thin(p.slice(0, at + 1), off).slice(0, -1), ...thin(p.slice(at), off)];
}
const line = p => `M${thin(p.map(q => [X(q[0]), Y(q[1])])).map(q => q.join(' ')).join('L')}`;
const centre = p => { const x = p.map(q => X(q[0])), y = p.map(q => Y(q[1])); return [(Math.min(...x) + Math.max(...x)) / 2, (Math.min(...y) + Math.max(...y)) / 2].map(Math.round); };
const leaf = W / 6;
export const board = `<svg id="board" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false"><defs><linearGradient id="la"><stop stop-color="#2b201b"/><stop offset="1" stop-color="#1a1310"/></linearGradient><linearGradient id="lb"><stop stop-color="#120d0b"/><stop offset="1" stop-color="#221a16"/></linearGradient><clipPath id="done"></clipPath></defs>`
  + Array.from({ length: 6 }, (_, i) => `<rect x="${Math.round(i * leaf)}" width="${Math.ceil(leaf)}" height="${H}" fill="url(#${i % 2 ? 'lb' : 'la'})"/>`).join('')
  + `<image id="paint" width="${W}" height="${H}" clip-path="url(#done)" preserveAspectRatio="none"/>`
  + `<g id="cut">${d.pieces.map((p, i) => { const [x, y] = centre(p.p); return `<g data-p="${i + 1}"><path d="${line(p.p)}Z"/><text x="${x}" y="${y}">${i + 1}</text></g>`; }).join('')}</g>`
  + `<g id="gold">${d.edges.filter(e => e.a < 24 && e.b < 24).map(e => `<path data-a="${e.a + 1}" data-b="${e.b + 1}" d="${line(e.p)}" pathLength="1"/>`).join('')}</g></svg>`;
