// Inline drawings used by the pages, derived directly from the 24-piece board geometry (papan.json).
import { readFileSync } from 'node:fs';
const papan = JSON.parse(readFileSync(new URL('./aset/papan.json', import.meta.url), 'utf8'));

function pieceSvg(index, { stroke = '#E9E1D3', fill = '#0B0706', strokeWidth = 2.4, step = 3 } = {}) {
  const pts = papan.pieces[index].p.filter((_, i) => i % step === 0);
  const xs = pts.map(p => p[0]), ys = pts.map(p => -p[1]);
  const x0 = Math.min(...xs) - .03, y0 = Math.min(...ys) - .03;
  const w = Math.max(...xs) - x0 + .03, h = Math.max(...ys) - y0 + .03, n = v => +(v * 400).toFixed(1);
  return `<svg viewBox="0 0 ${n(w)} ${n(h)}" width="${Math.round(n(w))}" height="${Math.round(n(h))}" aria-hidden="true" focusable="false"><path d="M${pts.map(p => `${n(p[0] - x0)} ${n(-p[1] - y0)}`).join('L')}Z" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}" stroke-linejoin="round"/></svg>`;
}

// The empty place on Contracts: the real outline of piece 15.
export const slot = pieceSvg(14, { stroke: '#E9E1D3', fill: '#0B0706', strokeWidth: 2.4 });

// Subtle background piece silhouettes for Docs scroll parallax (real contours from pieces 4, 12, and 20).
export const docsSilhouettes = `<div class="docs-silhouettes" aria-hidden="true">`
  + `<span class="doc-sil doc-sil-1" data-speed="-14">${pieceSvg(3, { stroke: '#D9A441', fill: '#120D0B', strokeWidth: 1.6, step: 4 })}</span>`
  + `<span class="doc-sil doc-sil-2" data-speed="16">${pieceSvg(11, { stroke: '#D9A441', fill: '#120D0B', strokeWidth: 1.6, step: 4 })}</span>`
  + `<span class="doc-sil doc-sil-3" data-speed="-10">${pieceSvg(19, { stroke: '#D9A441', fill: '#120D0B', strokeWidth: 1.6, step: 4 })}</span>`
  + `</div>`;

export const X = '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path fill="currentColor" d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>';
export const GH = '<svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true"><path fill="currentColor" d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg>';
export const PURSE = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 7.5h15.5v12H4zM4 7.5 16 4v3.5M15 12h4.5v3.5H15z"/></svg>';
