// The tagline is written once, when the board first appears. The lettering is a still image; a second image says when the brush reaches each point.
import gsap from 'gsap';
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

export function tagline(art, canvas) {
  let state = 'waiting', tween = null; art.classList.add('unwritten');
  const finish = () => { tween?.kill(); state = 'done'; art.classList.remove('unwritten'); canvas.hidden = true; };
  return {
    finish, get state() { return state; },
    async write(seconds = 2.2) {
      if (state !== 'waiting') return; state = 'writing';
      try {
        const img = art.querySelector('img'); await img.decode(); const src = img.currentSrc, times = await load(src.replace('.webp', '-waktu.webp'));
        const w = canvas.width = img.naturalWidth, h = canvas.height = img.naturalHeight, g = canvas.getContext('2d', { willReadFrequently: true });
        g.drawImage(times, 0, 0); const when = g.getImageData(0, 0, w, h).data; g.clearRect(0, 0, w, h); g.drawImage(img, 0, 0); const ink = g.getImageData(0, 0, w, h), full = ink.data.slice();
        const draw = t => { for (let i = 3, n = full.length; i < n; i += 4) { if (full[i]) { const q = (t - when[i - 3]) * .25; ink.data[i] = q <= 0 ? 0 : q >= 1 ? full[i] : full[i] * q; } } g.putImageData(ink, 0, 0); };
        if (state !== 'writing') return; draw(0); canvas.hidden = false; const s = { t: 0 };
        tween = gsap.to(s, { t: 260, duration: seconds, ease: 'sine.inOut', onUpdate: () => draw(s.t), onComplete: finish });
      } catch { finish(); }
    },
  };
}
