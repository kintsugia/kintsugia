// The question line. The server puts the form on the page only while it has proof that questions are answered.
export function openAsking(words) {
  const form = document.getElementById('ask'); if (!form) return; const out = document.getElementById('answer'), send = form.querySelector('button'), box = document.getElementById('q'); let key = '';
  const tell = k => { key = k; out.textContent = words()[k]; }; document.addEventListener('bahasa', () => { if (key) tell(key); });
  form.addEventListener('submit', async e => {
    e.preventDefault(); const q = box.value.trim(); if (!q || send.disabled) return; send.disabled = true; tell('wait');
    try { const r = await fetch('/api/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ q, lang: document.documentElement.lang }), signal: AbortSignal.timeout(20000) }), d = await r.json(); if (r.ok && typeof d.text === 'string') { key = ''; out.textContent = d.text; } else tell(d.error === 'limit' || d.error === 'slow' ? 'limit' : 'cannot'); } catch { tell('cannot'); }
    send.disabled = false;
  });
}
