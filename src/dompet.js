// The wallet. It finds the visitor's own wallet (EIP-6963), asks for an address, and can ask the wallet to change networks.
// It never signs anything by itself. Only the test claim in the app uses send(), and only on the test network.
// Everything on this site can be read without it, and the guess does not need it.
(() => {
  const NETS = {
    4663: { name: 'Robinhood Chain', add: { chainId: '0x1237', chainName: 'Robinhood Chain', nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: ['https://rpc.mainnet.chain.robinhood.com'], blockExplorerUrls: ['https://robinhoodchain.blockscout.com'] } },
    46630: { name: 'Robinhood Chain Testnet', add: { chainId: '0xb626', chainName: 'Robinhood Chain Testnet', nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: ['https://rpc.testnet.chain.robinhood.com'], blockExplorerUrls: ['https://explorer.testnet.chain.robinhood.com'] } },
  };
  const bar = document.getElementById('wallet'), found = new Map(), short = a => `${a.slice(0, 6)}…${a.slice(-4)}`, KEY = 'wallet'; if (!bar) return;
  const el = (t, s, c) => { const e = document.createElement(t); if (s) e.textContent = s; if (c) e.className = c; return e; }, btn = (s, f, c) => { const b = el('button', s, c); b.type = 'button'; b.onclick = f; return b; };
  const memory = { get: () => { try { return localStorage.getItem(KEY); } catch { return null; } }, set: v => { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch {} } };
  const st = { provider: null, id: '', name: '', account: '', chain: 0, note: '', busy: false, holder: null };
  const box = el('dialog', '', 'wallet-box'); box.id = 'walletBox'; box.lang = 'en'; box.setAttribute('aria-labelledby', 'walletTitle'); document.body.append(box); box.addEventListener('click', e => { if (e.target === box) box.close(); });
  const told = () => { draw(); document.dispatchEvent(new CustomEvent('wallet', { detail: { account: st.account, chain: st.chain } })); };

  addEventListener('eip6963:announceProvider', e => {
    const { info, provider } = e.detail || {}; if (!info?.uuid || typeof provider?.request !== 'function') return; const id = String(info.rdns || info.uuid).slice(0, 80); if (found.has(id)) return;
    found.set(id, { id, name: String(info.name || 'Wallet').slice(0, 40), provider, icon: /^data:image\/(png|webp|jpeg|svg\+xml)[;,]/.test(info.icon || '') ? info.icon : '' });
    if (memory.get() === id && !st.account) use(found.get(id), true); if (box.open) draw();
  });

  const why = e => e?.code === 4001 ? 'You closed the request in your wallet.' : e?.code === -32002 ? 'Your wallet is already asking. Open it to answer.' : 'The wallet did not answer. Open it and try again.';
  const seen = list => { st.account = Array.isArray(list) && /^0x[0-9a-fA-F]{40}$/.test(list[0] || '') ? list[0] : ''; };
  const onAccounts = a => { seen(a); if (!st.account) leave(false); else { st.holder = null; told(); check(); } }, onChain = c => { st.chain = Number(c) || 0; told(); };
  async function use(w, silent) {
    if (st.busy) return; st.busy = true; st.note = silent ? '' : `Asking ${w.name}.`; draw();
    try {
      seen(await w.provider.request({ method: silent ? 'eth_accounts' : 'eth_requestAccounts' })); if (!st.account) { if (silent) memory.set(''); st.note = ''; return; }
      st.provider?.removeListener?.('accountsChanged', onAccounts); st.provider?.removeListener?.('chainChanged', onChain); Object.assign(st, { provider: w.provider, id: w.id, name: w.name, note: '', holder: null }); st.chain = Number(await w.provider.request({ method: 'eth_chainId' })) || 0;
      w.provider.on?.('accountsChanged', onAccounts); w.provider.on?.('chainChanged', onChain); memory.set(w.id); check();
    } catch (e) { st.note = silent ? '' : why(e); } finally { st.busy = false; told(); }
  }
  // Forgets the wallet here. Where the wallet allows it, the permission is handed back too.
  function leave(ask = true) { const p = st.provider; p?.removeListener?.('accountsChanged', onAccounts); p?.removeListener?.('chainChanged', onChain); if (ask) p?.request({ method: 'wallet_revokePermissions', params: [{ eth_accounts: {} }] }).catch(() => {}); Object.assign(st, { provider: null, id: '', name: '', account: '', chain: 0, note: '', holder: null }); memory.set(''); told(); }
  async function goTo(id) {
    if (!st.provider) return false; const n = NETS[id]; st.note = `Asking ${st.name} to change to ${n.name}.`; draw();
    try {
      try { await st.provider.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: n.add.chainId }] }); } catch (e) { if (e?.code !== 4902 && e?.data?.originalError?.code !== 4902) throw e; await st.provider.request({ method: 'wallet_addEthereumChain', params: [n.add] }); }
      st.chain = Number(await st.provider.request({ method: 'eth_chainId' })) || 0; st.note = st.chain === id ? '' : `Your wallet is still on another network.`;
    } catch (e) { st.note = why(e); } told(); return st.chain === id;
  }
  // Only when an official address exists. Reads the balance, changes nothing.
  async function check() { const a = st.account; try { const r = await fetch(`/api/holder?account=${a}`), d = await r.json(); if (a === st.account) { st.holder = r.ok ? d : { state: 'failed' }; draw(); } } catch { if (a === st.account) { st.holder = { state: 'failed' }; draw(); } } }
  const units = (v, d) => { const s = BigInt(v).toString().padStart(d + 1, '0'), whole = s.slice(0, -d).replace(/\B(?=(\d{3})+$)/g, ','), rest = s.slice(-d, -d + 4).replace(/0+$/, ''); return rest ? `${whole}.${rest}` : whole; };

  function row(id, text) {
    const n = NETS[id], on = st.chain === id, li = el('li', '', on ? 'on' : ''), say = el('div'); say.append(el('b', n.name), el('span', `${text} Chain ${id}.`, 'dim')); li.append(say, on ? el('span', 'You are here', 'here') : btn('Switch', () => goTo(id), 'plainly')); return li;
  }
  function draw() {
    const on = !!st.account, odd = on && !NETS[st.chain]; bar.querySelector('span').textContent = on ? short(st.account) : bar.dataset.label; bar.classList.toggle('on', on); bar.classList.toggle('odd', odd); bar.setAttribute('aria-label', on ? `${bar.dataset.label}: ${short(st.account)}` : bar.dataset.label);
    if (!box.open) return; const at = document.activeElement, spot = box.contains(at) ? [...box.querySelectorAll('button,a')].indexOf(at) : -1, h = el('h2', on ? 'Your wallet' : 'Connect a wallet'), parts = [h]; h.id = 'walletTitle';
    if (!on) {
      parts.push(el('p', 'Reading this site and guessing need no wallet. It is only used to check what you hold and to try the test claim.', 'dim')); const ul = el('ul', '', 'wallets');
      for (const w of found.values()) { const li = el('li'), b = btn('', () => use(w)); b.disabled = st.busy; if (w.icon) { const i = new Image(28, 28); i.alt = ''; i.src = w.icon; b.append(i); } b.append(el('span', w.name)); li.append(b); ul.append(li); }
      parts.push(found.size ? ul : el('p', bar.dataset.none));
    } else {
      const who = el('p', '', 'who'), code = el('code', st.account); code.dataset.address = ''; who.append(code); parts.push(who);
      if (odd) parts.push(el('p', 'Your wallet is on a network this site does not use. Choose one below.', 'warn'));
      const ul = el('ul', '', 'nets'); ul.append(row(4663, 'Where the token will be.'), row(46630, 'TESTNET. The rehearsal and the test claim, worthless tokens only.')); parts.push(ul);
      const k = st.holder; if (k) parts.push(el('p', k.state === 'none' ? 'There is no KINTSUGIA token yet, so there is nothing to hold.' : k.state === 'ok' ? k.holder ? `This address holds ${units(k.balance, k.decimals)} ${k.ticker}.` : `This address holds no ${k.ticker}.` : 'What this address holds could not be read just now.'));
    }
    const say = el('p', st.note, 'said'); say.setAttribute('role', 'status'); const ways = el('div', '', 'coin-ways'); ways.append(btn('Close', () => box.close(), 'plainly'), ...(on ? [btn('Disconnect', () => leave(), 'plainly')] : [])); parts.push(say, ways); box.replaceChildren(...parts);
    if (spot >= 0) { const all = box.querySelectorAll('button:not(:disabled),a'); (all[Math.min(spot, all.length - 1)] || box).focus(); }
  }
  const open = () => { st.note = ''; if (!box.open) box.showModal(); draw(); box.querySelector('button')?.focus(); }; bar.onclick = open; draw();
  // For the app: see who is connected, ask for a network, and hand a ready transaction to the wallet.
  window.kintsugiaWallet = { get account() { return st.account; }, get chain() { return st.chain; }, open, goTo, why, send: tx => st.provider.request({ method: 'eth_sendTransaction', params: [{ from: st.account, ...tx }] }), receipt: h => st.provider.request({ method: 'eth_getTransactionReceipt', params: [h] }) };
  // Asked last: a wallet may answer at once, and everything above has to exist by then.
  dispatchEvent(new Event('eip6963:requestProvider'));
  // An older wallet that does not announce itself.
  setTimeout(() => { if (!found.size && typeof window.ethereum?.request === 'function') { found.set('injected', { id: 'injected', name: 'Browser wallet', provider: window.ethereum, icon: '' }); if (memory.get() === 'injected' && !st.account) use(found.get('injected'), true); if (box.open) draw(); } }, 400);
  document.dispatchEvent(new Event('walletready')); document.addEventListener('bahasa', draw);
})();
