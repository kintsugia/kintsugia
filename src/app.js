// The app: the board of the rehearsal, one guess for each epoch, the countdown, receipts, other people's coins, the test claim.
// Every number here is read from the server, which reads it from the chain. Nothing is filled in when an answer is missing.
import gsap from 'gsap';
import { el, openLeaves, short, utc } from './koin.js';
import { openAsking } from './tanya.js';
const $ = id => document.getElementById(id), words = () => JSON.parse($('kata').textContent), calm = matchMedia('(prefers-reduced-motion: reduce)'), API = { chain: 46630, explorer: 'https://explorer.testnet.chain.robinhood.com' };
const get = async (p, o) => { const r = await fetch(p, o), d = await r.json().catch(() => ({})); return { ok: r.ok, code: r.status, d }; }, post = (p, b) => get(p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
const board = $('board'), cell = Object.fromEntries([...board.querySelectorAll('#cut g')].map(g => [g.dataset.p, g])), NS = 'http://www.w3.org/2000/svg';
const near = p => { const i = p - 1; return [i % 6 > 0 && p - 1, i % 6 < 5 && p + 1, i > 5 && p - 6, i < 18 && p + 6].filter(Boolean); }, openPlaces = set => Array.from({ length: 24 }, (_, i) => i + 1).filter(p => !set.includes(p) && (!set.length || near(p).some(n => set.includes(n))));
const did = { quiet: 'Quiet: fees were too low, so no piece was set', stock: 'Bought test shares', burn: 'Bought test coins and destroyed them', gift: 'Opened a test claim', void: 'A locked list that was never opened' };
let t = null, picked = 0, drawn = null, sending = false, skew = 0;

// The six leaves fold away once, then the open places are inked in. Nothing waits for it.
const leaves = document.querySelectorAll('.leaves-shut i');
function unfold() {
  if (calm.matches) { $('screen').classList.add('opened'); return; }
  gsap.timeline({ onComplete: () => $('screen').classList.add('opened') }).to(leaves, { rotateY: i => i % 2 ? -88 : 88, duration: .62, ease: 'power2.inOut', stagger: { each: .05, from: 'center' } }).to(leaves, { opacity: 0, duration: .18, stagger: { each: .05, from: 'center' } }, .42);
}
// ---- the board ----
function paint(set) {
  const fresh = drawn ? set.filter(p => !drawn.includes(p)) : []; drawn = [...set]; if (set.length && !$('paint').hasAttribute('href')) $('paint').setAttribute('href', '/aset/papan-app.webp');
  $('done').replaceChildren(...set.map(p => { const c = document.createElementNS(NS, 'path'); c.setAttribute('d', cell[p].firstChild.getAttribute('d')); return c; }));
  const open = t?.open && !t.mine ? openPlaces(set) : [];
  for (const [p, g] of Object.entries(cell)) { const n = +p, is = set.includes(n) ? 'set' : open.includes(n) ? 'open' : 'shut'; g.setAttribute('class', `${is}${picked === n ? ' picked' : ''}${t?.mine?.place === n ? ' mine' : ''}`); }
  for (const e of board.querySelectorAll('#gold path')) e.classList.toggle('on', set.includes(+e.dataset.a) && set.includes(+e.dataset.b));
  if (fresh.length && !calm.matches) for (const p of fresh) { gsap.from(cell[p], { scale: 1.12, transformOrigin: '50% 50%', duration: .7, ease: 'power3.out', clearProps: 'all' }); const g = [...board.querySelectorAll('#gold .on')].filter(e => +e.dataset.a === p || +e.dataset.b === p); if (g.length) gsap.fromTo(g, { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.1, delay: .45, ease: 'power1.inOut', stagger: .12, clearProps: 'all' }); }
  document.dispatchEvent(new CustomEvent('app:board', { detail: { set } }));
}
function choose(p) {
  if (!t?.open || t.mine || sending || !openPlaces(t.set).includes(p)) return; picked = p; const r = document.querySelector(`#places input[value="${p}"]`); if (r) r.checked = true;
  for (const [k, g] of Object.entries(cell)) g.classList.toggle('picked', +k === p); $('press').disabled = false; $('press').textContent = `Guess place ${p}`; $('say').textContent = '';
}
board.addEventListener('click', e => { const g = e.target.closest('[data-p]'); if (!g) return; const p = +g.dataset.p; if (g.classList.contains('open')) choose(p); else if (t?.open && !t.mine && g.classList.contains('shut')) $('say').textContent = `Place ${p} touches no set piece yet. Only the outlined places can come next.`; });
function places() {
  const open = openPlaces(t.set), f = document.activeElement?.name === 'place' ? +document.activeElement.value : 0;
  $('places').replaceChildren(...open.map(p => { const l = el('label'), i = el('input'), n = t.tally[p] || 0; i.type = 'radio'; i.name = 'place'; i.value = p; i.checked = p === picked; i.onchange = () => choose(p); l.append(i, el('b', String(p)), el('span', n ? `${n} ${n === 1 ? 'guess' : 'guesses'}` : 'no guess yet')); return l; }));
  if (f) document.querySelector(`#places input[value="${f}"]`)?.focus();
}
// ---- the guess ----
function mine() {
  const m = t?.mine, box = $('mine'); box.hidden = !m; if (!m) return; const copy = el('button', 'Copy', 'copy'), code = el('code', m.receipt); copy.type = 'button'; copy.dataset.copy = m.receipt; copy.dataset.done = 'Copied';
  const top = el('p'); top.append(el('b', `You guessed place ${m.place}.`)); box.replaceChildren(top, el('p', t.open ? `Kept for epoch ${t.epoch} since ${utc(m.at)}. Your guess receipt:` : `Sealed for epoch ${t.epoch}. Your guess receipt:`, 'dim'), code, copy);
}
// Looks the visitor's receipt up in the published list and recomputes the root in this browser.
async function proveGuess(p, out) {
  out.textContent = 'Reading the sealed list.';
  try {
    const { ok, d } = await get(`/api/guess/sealed?epoch=${p.epoch}`); if (!ok || !Array.isArray(d.leaves)) throw 0; const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
    let a = [...d.leaves].sort(); while (a.length > 1) a = await Promise.all(Array.from({ length: Math.ceil(a.length / 2) }, (_, i) => { const [x, y] = [a[i * 2], a[i * 2 + 1]].sort(); return y === undefined ? x : sha(x + y); }));
    const inside = d.leaves.includes(p.mine.receipt), same = '0x' + a[0] === p.root; out.textContent = inside && same && p.sealed ? `Your guess is in the list of ${d.count}, and the list gives the root that the contract holds.` : inside && same ? `Your guess is in the list of ${d.count}. The root has not been read from the contract yet.` : 'This does not add up. Please tell us.';
  } catch { out.textContent = 'The sealed list could not be read just now.'; }
}
function past() {
  const p = t?.past, box = $('past'); box.hidden = !p; if (!p) return; const right = p.right === true ? ` You guessed ${p.mine.place}. That was right.` : p.right === false ? ` You guessed ${p.mine.place}.` : p.mine ? ` You guessed ${p.mine.place}.` : '';
  box.replaceChildren(document.createTextNode(`${p.place ? `Epoch ${p.epoch} set piece ${p.place}.` : `Epoch ${p.epoch} set no piece.`}${right}${p.guesses ? ` ${p.guesses} ${p.guesses === 1 ? 'guess was' : 'guesses were'} sealed before it.` : ''}`));
  if (p.mine && p.root) { const b = el('button', 'Check my guess against the sealed list', 'copy'), o = el('span', '', 'proved'); o.setAttribute('role', 'status'); b.type = 'button'; b.onclick = () => proveGuess(p, o); box.append(document.createElement('br'), b, o); }
}
$('guess').addEventListener('submit', async e => {
  e.preventDefault(); if (!picked || sending || !t?.open) return; sending = true; const place = picked; $('press').disabled = true; $('press').textContent = 'Writing it down.';
  const { ok, d } = await post('/api/guess', { epoch: t.epoch, place }).catch(() => ({ ok: false, d: {} })); sending = false;
  if (ok || d.guess) { t = { ...t, mine: d.guess, tally: d.tally || t.tally }; picked = 0; show(); $('say').textContent = ok ? `Your guess is in. ${t.next ? 'The result comes with the next turn.' : 'It waits for the next turn.'}` : 'You already have a guess in this epoch.'; if (!calm.matches) { gsap.from(cell[d.guess.place], { scale: 1.1, transformOrigin: '50% 50%', duration: .45, ease: 'back.out(2.4)', clearProps: 'all' }); gsap.from($('mine').children, { opacity: 0, y: 8, duration: .35, stagger: .06, clearProps: 'all' }); } return; }
  $('say').textContent = { epoch: 'A turn has just passed. Choose again for the new epoch.', sealed: 'The guesses for this epoch are sealed. The next ones open after the turn.', place: 'That place is no longer open. Choose another.', limit: 'Too many guesses came from your network. Try again in the next epoch.', slow: 'That was a lot at once. Wait a minute and press again.' }[d.error] || 'The guess did not arrive. Press again.'; $('press').disabled = false; $('press').textContent = `Guess place ${place}`; if (['epoch', 'sealed', 'place'].includes(d.error)) { picked = 0; turn(); }
});
// ---- the clock ----
function tick() {
  const box = $('digits'), left = t?.next ? Math.max(0, Math.round((Date.parse(t.next) - Date.now() - skew) / 1000)) : -1; box.hidden = left < 0; if (left < 0) return;
  const s = [left / 3600, left / 60 % 60, left % 60].map(n => String(Math.floor(n)).padStart(2, '0')).join(':'); if (box.children.length !== s.length) box.replaceChildren(...[...s].map(c => el('span', c, c === ':' ? 'colon' : '')));
  [...s].forEach((c, i) => { const d = box.children[i]; if (d.textContent === c) return; d.textContent = c; if (!calm.matches) gsap.fromTo(d, { rotateX: -70 }, { rotateX: 0, duration: .28, ease: 'power2.out', overwrite: true }); });
}
setInterval(tick, 1000);
function show() {
  $('label').textContent = t.label; $('epoch').textContent = t.epoch ? `Epoch ${t.epoch}. ${t.set.length} of 24 set.` : t.why === 'complete' ? '24 of 24. The picture is whole.' : '';
  const when = t.why === 'unread' ? 'The chain did not answer. This page tries again by itself.' : t.why === 'planned' ? 'No epoch is running. The board opens for guesses with the first one.' : t.why === 'complete' ? 'This rehearsal is finished.' : !t.open ? 'Guesses are sealed. The keeper is taking its turn.' : t.next ? 'until the guesses are sealed and the keeper takes its turn' : t.runner === 'trouble' ? 'The keeper is late. Guesses stay open until it takes its turn.' : 'No turn is scheduled yet. Guesses stay open until the keeper takes one.'; if ($('when').textContent !== when) $('when').textContent = when;
  const can = t.open && !t.mine; $('guess').hidden = !can; $('elsewhere').hidden = t.why !== 'planned' && t.why !== 'unread'; $('lead').hidden = !t.epoch; if (can) { if (!openPlaces(t.set).includes(picked)) picked = 0; places(); $('press').disabled = !picked; $('press').textContent = picked ? `Guess place ${picked}` : 'Choose a place'; }
  mine(); past(); paint(t.set); tick();
}
async function turn() {
  if (sending) return; const was = t?.epoch; try { const r = await fetch('/api/guess'), d = await r.json(); if (!r.ok || !Array.isArray(d.set)) throw 0; const at = Date.parse(r.headers.get('date')); if (at) skew = Math.abs(at - Date.now()) > 5000 ? at - Date.now() : 0; if (sending) return; t = { tally: {}, ...d }; }
  catch { if (!t) t = { label: 'PLANNED', open: false, epoch: null, set: [], tally: {}, mine: null, why: 'unread' }; }
  if (was && t.epoch && t.epoch !== was) { picked = 0; $('say').textContent = `Epoch ${was} is finished. Epoch ${t.epoch} is open.`; receipts(); claim(); } show();
}
// ---- receipts ----
async function receipts(again = 3) {
  const { ok, d } = await get('/api/receipts').catch(() => ({ ok: false, d: {} })), w = words(), list = Array.isArray(d.receipts) ? d.receipts : [], keep = [...$('rows').querySelectorAll('details[open]')].map(x => x.dataset.e);
  if (!ok || d.state === 'failed') { $('rnote').textContent = w.unread; if (!$('rows').querySelector('details')) $('rows').replaceChildren(el('li', 'No line is shown until the chain answers.', 'none')); if (again) setTimeout(receipts, 12000, again - 1); return; }
  $('rnote').textContent = d.state === 'testnet' ? w.rehearsal : ''; if (!list.length) return $('rows').replaceChildren(el('li', 'No receipt exists yet. The first line appears after the first finished epoch.', 'none'));
  const eth = v => `${(Number(BigInt(v) / 10n ** 12n) / 1e6).toLocaleString('en', { maximumFractionDigits: 6 })}`;
  $('rows').replaceChildren(...list.slice(-24).reverse().map(r => {
    const li = el('li'), x = el('details'), s = el('summary'), say = el('span', '', 'what'), dl = el('dl'); x.dataset.e = r.epoch; x.open = keep.includes(String(r.epoch)); say.append(el('b', did[r.action]), el('small', utc(r.time))); s.append(el('span', String(r.epoch), 'num'), say, el('span', r.place ? `Piece ${r.place}` : 'No piece', 'piece')); s.setAttribute('aria-label', `Epoch ${r.epoch}: ${did[r.action]}. ${r.place ? `Piece ${r.place}` : 'No piece'}. Open the receipt`);
    const q = r.seasoning, rows = [['Receipt hash', r.hash], ['Spent', `${eth(r.spent)} test ETH`], ...(q ? [['Chosen by', q.source === 'anu' ? 'A number measured from quantum noise' : 'Fallback: a block hash, not quantum noise'], ['Places on the list', [...new Set(q.options.map(o => o.place))].join(', ')], ['First number', String(q.numbers[0])], ['Hash of the list', q.commitment]] : [['Chosen by', 'The published order']])]; for (const [a, b] of rows) dl.append(el('dt', a), el('dd', b));
    const a = el('a', 'Keeper contract in the explorer'); a.href = `${d.chain === API.chain ? API.explorer : 'https://robinhoodchain.blockscout.com'}/address/${d.keeper}`; a.rel = 'noopener'; a.target = '_blank'; x.append(s, dl, a); li.append(x); return li;
  }));
}
// ---- the test claim ----
let asked = 0, claiming = false;
async function claim(said = '') {
  const me = ++asked, w = window.kintsugiaWallet, account = w?.account || '', { ok, d } = await get(`/api/claim${account ? `?account=${account}` : ''}`).catch(() => ({ ok: false, d: {} })); if (me !== asked || claiming) return;
  const go = $('cgo'), say = s => { $('csay').textContent = said || s; }, gifts = $('gifts'); go.hidden = true; go.disabled = false; gifts.hidden = true; $('clabel').textContent = d.label || 'PLANNED';
  if (!ok) return say('The claim could not be read just now. Open this page again in a minute.'); if (!d.open) return say('There is no rehearsal at the moment, so there is nothing to claim.');
  const act = (text, f) => { go.textContent = text; go.onclick = f; go.hidden = false; };
  if (!account) { say('Connect a wallet to join the list. Only its address is used.'); return act('Connect a wallet', () => w.open()); }
  const ready = d.gifts.find(g => !g.claimed && Date.parse(g.closes) > Date.now());
  if (d.gifts.length) { gifts.hidden = false; gifts.replaceChildren(...d.gifts.map(g => { const li = el('li'); li.append(el('b', `${units(g.amount)} test shares`), el('span', `Epoch ${g.epoch}. ${g.claimed ? 'Claimed.' : Date.parse(g.closes) > Date.now() ? `Open until ${utc(g.closes)}.` : 'Closed.'}`, 'dim')); return li; })); }
  if (ready) { say(w.chain === API.chain ? 'Your wallet sends this claim itself, and the network fee is paid in test ETH.' : 'Your wallet is on another network. The claim is on the test network.'); return act(w.chain === API.chain ? `Claim ${units(ready.amount)} test shares` : 'Switch to the test network', () => w.chain === API.chain ? send(ready, d.vault) : w.goTo(API.chain).then(() => claim())); }
  if (d.listed) return say(`${short(account)} is on the list. The next gift turn reads it.`);
  say(`${short(account)} is not on the list yet.`); act('Put my address on the list', async () => { go.disabled = true; const r = await post('/api/claim', { account }).catch(() => ({ ok: false, d: {} })); claim(r.ok ? '' : r.d.error === 'limit' ? 'The list is full for now, or too many addresses came from your network.' : 'That did not arrive. Press again.'); });
}
const units = v => (Number(BigInt(v) / 10n ** 10n) / 1e8).toLocaleString('en', { maximumFractionDigits: 8 }), num = n => BigInt(n).toString(16).padStart(64, '0');
async function send(g, vault) {
  const w = window.kintsugiaWallet, go = $('cgo'); claiming = true; go.disabled = true; $('csay').textContent = 'Asking your wallet.'; let end = '';
  // claim(uint256 id, address account, uint256 amount, bytes32[] proof)
  const data = `0x2e7ba6ef${num(g.id)}${w.account.slice(2).toLowerCase().padStart(64, '0')}${num(g.amount)}${num(128)}${num(g.proof.length)}${g.proof.map(p => p.slice(2)).join('')}`;
  try {
    const hash = await w.send({ to: vault, data, value: '0x0' }); $('csay').textContent = `Sent: ${hash.slice(0, 10)}… Waiting for the test network.`; let r = null; for (let i = 0; i < 40 && !r; i++) { await new Promise(f => setTimeout(f, 1500)); r = await w.receipt(hash).catch(() => null); }
    end = !r ? `It is still on its way: ${hash.slice(0, 10)}… Open this page again in a minute.` : Number(r.status) === 1 ? `Claimed on the test network in transaction ${hash.slice(0, 10)}…` : 'The test network refused the claim. Nothing was moved.';
  } catch (e) { end = e?.code === 4001 ? 'You closed the request. Nothing was sent.' : 'The claim was not sent. Your wallet may need test ETH for the network fee.'; }
  claiming = false; claim(end);
}
document.addEventListener('wallet', () => claim()); document.addEventListener('walletready', () => claim());

openLeaves({ list: $('leaves'), read: $('read'), words }); openAsking(words);
requestAnimationFrame(() => (window.__door || Promise.resolve()).then(unfold)); turn(); receipts(); claim();
setInterval(() => { if (!document.hidden) turn(); }, 15000); document.addEventListener('visibilitychange', () => { if (!document.hidden) turn(); });
