// Behind the byobu: five leaves of other people's coins, the receipts, and one question line.
import { el, openLeaves } from './koin.js';
import { openAsking } from './tanya.js';
const $ = id => document.getElementById(id), words = () => JSON.parse($('kata').textContent);
openLeaves({ list: $('leaves'), read: $('read'), words }); openAsking(words);

// Receipts arrive already checked by the server. Nothing is drawn unless it says they were read from a chain.
let book = null;
function ledger() {
  const d = book, w = words(); if (!d || d.state === 'planned') return; $('rstate').textContent = { live: 'LIVE', testnet: 'TESTNET' }[d.state] || 'PLANNED';
  $('rnote').textContent = d.state === 'failed' ? w.unread : d.state === 'testnet' ? w.rehearsal : ''; if (d.state === 'failed' || !d.receipts.length) return;
  $('book').replaceChildren(...d.receipts.slice(-24).reverse().map(r => {
    const tr = el('tr'), did = el('td', w[r.action]), proof = el('td'); if (r.seasoning) did.append(el('small', r.seasoning.source === 'anu' ? w.measured : w.fallback));
    const code = d.state === 'live' ? el('a', r.hash.slice(0, 8) + '…') : el('code', r.hash.slice(0, 8) + '…'); if (code.href !== undefined) { code.href = `https://robinhoodchain.blockscout.com/address/${d.keeper}`; code.rel = 'noopener'; } proof.append(code); tr.append(el('td', String(r.epoch)), did, el('td', r.place ? String(r.place) : w.noPiece), proof); return tr;
  }));
  document.dispatchEvent(new CustomEvent('behind:receipts'));
  $('sstate').textContent = { live: 'LIVE', testnet: 'TESTNET', fallback: 'FALLBACK' }[d.seasoning] || 'PLANNED'; const r = d.receipts.findLast(x => x.seasoning), q = r?.seasoning; if (!q) return;
  $('draw').hidden = false; $('draw').replaceChildren(...[[w.dEpoch, String(r.epoch)], [w.dSource, q.source === 'anu' ? w.measured : w.fallback], [w.dLocked, q.commitment], [w.c3, [...new Set(q.options.map(o => o.place))].join(', ')], [w.c2, [...new Set(q.options.map(o => w[o.action]))].join(' / ')], [w.dNumber, String(q.numbers[0])], [w.dResult, `${r.place}: ${w[r.action]}`]].flatMap(([a, b]) => [el('dt', a), el('dd', b)]));
}
const fetched = again => fetch('/api/receipts').then(r => r.ok ? r.json() : Promise.reject()).then(d => Array.isArray(d.receipts) ? d : Promise.reject()).catch(() => ({ state: 'failed', receipts: [] })).then(d => { book = d; ledger(); if (d.state === 'failed' && again) setTimeout(fetched, 15000, again - 1); });
fetched(2); document.addEventListener('bahasa', ledger);
