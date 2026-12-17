// Turns the string tables and the live config into pages. The server calls it again whenever the config changes, so an
// address or a ticker is never written in two places.
import { readFileSync } from 'node:fs';
import fixed from './situs.config.mjs';
import { slot, docsSilhouettes, X, GH, PURSE } from './ikon-sebaris.mjs';
import { board } from './papan-datar.mjs';
export const langs = []; for (const l of ['en', 'ko', 'ja', 'zh-hk', 'vi']) langs.push((await import(`./kata/${l}.mjs`)).default);
const body = Object.fromEntries(['home', 'app', 'behind', 'docs', 'contracts', '404', 'away'].map(n => [n, readFileSync(new URL(`./halaman/${n}.html`, import.meta.url), 'utf8')]));
export const pages = [['home', '/'], ['app', '/app/'], ['behind', '/behind/'], ['docs', '/docs/'], ['contracts', '/contracts/'], ['404', null], ['away', null]];
// The app is written in English only, so it has one address and no language menu.
const APP = { 'app.title': 'App: guess the next piece | KINTSUGIA', 'app.desc': 'The board of the rehearsal: guess which of 24 pieces comes next, read the receipts and see five coins at the edge.' }, once = src => src === 'app';
const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const short = a => `${a.slice(0, 6)}…${a.slice(-4)}`;

// live: { ticker, ca, x, github, message }   opts: { ask: questions are answered, test: a rehearsal is named, open, tags }
export function render(live, { ask = false, test = false, open = false, tags = {} } = {}) {
  const site = { ...fixed, ...live }, out = new Map(), tag = p => tags[p] ? `${p}?v=${tags[p]}` : p;
  const social = [[site.x, 'X', X], [site.github, 'GitHub', GH]].filter(s => s[0]).map(([u, t, i]) => `<a class="icon" href="${esc(u)}" rel="noopener" aria-label="${t}">${i}</a>`).join('');
  for (const t of langs) for (const [src, path] of pages) { if (once(src) && t !== langs[0]) continue;
    const base = t.path ? `/${t.path}/` : '/', to = p => base + p.slice(1), isHome = src === 'home', away = src === 'away';
    const vars = { home: base, app: '/app/', docs: to('/docs/'), chain: site.chain, domain: new URL(site.url).host, ...site.coins }, say = k => { if (APP[k]) return APP[k]; if (typeof t[k] !== 'string') throw new Error(`${t.lang}: ${k}`); return t[k].replace(/\{(\w+)\}/g, (m, v) => vars[v] ?? m); };
    const copy = `<button type="button" class="copy" data-copy="${esc(site.ca)}" data-done="${esc(t.copied)}" data-t="copy"></button>`;
    const raw = { slot, docsSilhouettes, board, plan: test ? 'TESTNET' : 'PLANNED', guessMore: test ? 'guessTest' : 'guessMore', live: site.ca ? 'Live' : '', slotText: site.ca && site.ticker ? `<p>${esc(site.ticker)}</p>` : '<p data-t="ca.none"></p>',
      strip: site.ca ? `<p class="strip"><span>${esc(site.ticker)}</span> <a href="${to('/contracts/')}" aria-label="${esc(t['board.contract'])} ${esc(site.ca)}">${short(site.ca)}</a> ${copy}</p>` : site.ticker ? `<p class="strip"><span>${esc(site.ticker)}</span> <span data-t="board.caOnly"></span></p>` : '<p class="strip" data-t="board.ca"></p>',
      address: site.ca ? `<td><code data-address>${esc(site.ca)}</code> ${copy} <a href="${esc(site.explorer)}/address/${esc(site.ca)}" rel="noopener" data-t="ca.explorer"></a></td>` : '<td data-t="ca.none"></td>',
      message: site.message ? `<p class="note-owner">${esc(site.message)}</p>` : '' };
    const fill = s => s.replace(/<!--(ask|noask|test)-->([\s\S]*?)<!--\/\1-->/g, (_, k, x) => ({ ask, noask: !ask, test })[k] ? x : '').replace(/\{\{\{(\w+)\}\}\}/g, (_, k) => raw[k]).replace(/\{\{([\w.]+)\}\}/g, (_, k) => esc(say(k)))
      .replace(/(<(\w+)\b[^>]*\sdata-t="([\w.]+)"[^>]*>)(<\/\2>)/g, (_, a, __, k, z) => a + say(k) + z).replaceAll('{home}', base).replace(/(src|href)="(\/js\/\w+\.js)"/g, (_, k, u) => `${k}="${tag(u)}"`);
    const nav = away ? '' : [['/app/', 'App'], ['/behind/', 'Behind'], ['/docs/', 'Docs'], ['/contracts/', 'Contracts']].map(([u, x]) => `<a href="${u === '/app/' ? u : to(u)}"${u === path ? ' aria-current="page"' : ''}>${x}</a>`).join('');
    const menu = !once(src), panels = langs.map(l => `<a href="${l.path ? `/${l.path}` : ''}${path || '/'}" hreflang="${l.lang}" lang="${l.lang}"${l === t ? ' aria-current="true"' : ''}><span>${l.name}</span></a>`).join('');
    const alternate = path && menu ? langs.map(l => `<link rel="alternate" hreflang="${l.lang}" href="${site.url}${l.path ? `/${l.path}` : ''}${path}">`).join('') + `<link rel="alternate" hreflang="x-default" href="${site.url}${path}">` : '';
    const url = path && site.url + to(path), font = f => `<link rel="preload" href="/aset/${f}.woff2" as="font" type="font/woff2" crossorigin>`;
    const kata = isHome ? t.js : src === 'behind' || src === 'app' ? { ...t.back, explorer: t['ca.explorer'], copy: t.copy, copied: t.copied } : null;
    const isInner = ['app', 'behind', 'docs', 'contracts'].includes(src);
    const bodyClass = isHome ? ' class="home"' : isInner ? ` class="inner page-${src}"` : '';
    const motionBtn = isInner ? `<button id="ambientToggle" type="button" class="foot-motion" data-pause="${esc(t.js.pause)}" data-play="${esc(t.js.play)}" hidden>${esc(t.js.pause)}</button>` : '';
    const ambientScript = isInner ? `<script type="module" src="${tag('/js/suasana.js')}"></script>` : '';
    out.set(`${t.path ? `/${t.path}` : ''}${path || `/${src}`}`, `<!doctype html>
<html lang="${t.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${say(`${src}.title`)}</title>
<meta name="description" content="${esc(say(`${src}.desc`))}">
<meta name="theme-color" content="#17110F">
${path ? `<link rel="canonical" href="${url}">${alternate}
<meta property="og:type" content="website"><meta property="og:site_name" content="${site.name}"><meta property="og:locale" content="${{ en: 'en_US', ko: 'ko_KR', ja: 'ja_JP', 'zh-HK': 'zh_HK', vi: 'vi_VN' }[t.lang]}">
<meta property="og:title" content="${esc(say(`${src}.title`))}"><meta property="og:description" content="${esc(say(`${src}.desc`))}"><meta property="og:url" content="${url}">
<meta property="og:image" content="${site.url}/og.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${esc(say('og.alt'))}">
<meta name="twitter:card" content="summary_large_image">` : ''}${!path || !open ? '<meta name="robots" content="noindex">' : ''}
<link rel="icon" href="/favicon.ico" sizes="32x32"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/manifest.webmanifest">
${font('alegreya-sans-latin-400-normal')}${t.path ? font(`huruf/${t.path}-isi`) : ''}${t.lang === 'en' && !isHome ? font('im-fell-french-canon-latin-400-normal') : ''}
<link rel="stylesheet" href="${tag('/gaya.css')}">${isHome ? `<link rel="stylesheet" href="${tag('/home.css')}">` : src === 'behind' || src === 'app' ? `<link rel="stylesheet" href="${tag(`/${src}.css`)}">` : ''}<script src="${tag('/js/pintu.js')}"></script>
</head>
<body${bodyClass}>
<a class="skip" href="#${isHome ? 'track' : 'isi'}" data-t="skip">${say('skip')}</a>
<header id="bar"><a id="logo" href="${base}"><img src="/aset/lockup.svg" width="222" height="34" alt="${isHome ? 'KINTSUGIA' : esc(say('homeLink'))}"></a>${away ? '' : `<nav aria-label="${esc(say('site'))}">${nav}${menu ? `<details class="lang"><summary aria-label="${esc(say('choose'))}"><span data-now>${t.short}</span></summary><div class="folds">${panels}</div></details>` : ''}${social ? `<span class="out">${social}</span>` : ''}<button id="wallet" type="button" aria-haspopup="dialog" data-label="${esc(say('wallet'))}" data-none="${esc(say('noWallet'))}" aria-label="${esc(say('wallet'))}">${PURSE}<span>${esc(say('wallet'))}</span></button></nav>`}</header>
${kata ? `<script type="application/json" id="kata">${JSON.stringify(kata).replace(/</g, '\\u003c')}</script>\n` : ''}${fill(body[src])}${isHome || away ? '' : `<footer class="foot"><p data-t="credit">${say('credit')}</p><span class="out">${social}</span>${motionBtn}<a href="/licences.txt" data-t="licences">${say('licences')}</a></footer>\n`}${away ? '' : `${ambientScript}<script src="${tag('/js/bahasa.js')}" defer></script><script src="${tag('/js/dompet.js')}" defer></script>`}
</body>
</html>
`);
  }
  out.set('/manifest.webmanifest', JSON.stringify({ name: site.name, short_name: site.name, start_url: '/', display: 'browser', background_color: '#17110F', theme_color: '#17110F', icons: [192, 512].map(s => ({ src: `/icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png' })) }, null, 2));
  out.set('/robots.txt', open ? `User-agent: *\nAllow: /\nSitemap: ${site.url}/sitemap.xml\n` : 'User-agent: *\nDisallow: /\n');
  out.set('/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${langs.flatMap(l => pages.filter(p => p[1] && (!once(p[0]) || l === langs[0])).map(p => `<url><loc>${site.url}${l.path ? `/${l.path}` : ''}${p[1]}</loc></url>`)).join('')}</urlset>\n`);
  return out;
}
