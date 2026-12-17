// The season preview: one piece from the visitor, then a whole season sped up, then the empty board again. Nothing here is real data.
import gsap from 'gsap';
const QUIET = 9, EPOCHS = 25;      // 24 pieces and one Quiet epoch, because a real season may have them too

export function season({ board, say, still, changed }) {
  let on = false, n = 0, wait = false, clock = null, held = false;
  const count = () => [...board.set].filter(i => i < 24).length, later = (s, fn) => { clock?.kill(); clock = gsap.delayedCall(s, fn); if (held) clock.pause(); };
  const api = {
    get on() { return on; }, get epoch() { return n; }, get waiting() { return wait; },
    start() { if (on) return; on = true; n = 0; wait = false; board.begin(); say('demo.start'); changed(); board.gather(still()); if (still()) step(); else later(3.5, step); },
    step, place, pause(v) { held = v; clock?.paused(v); },
    // now: the visitor scrolled or walked away, so there is nobody to watch the pieces leave
    leave(now) { if (!on) return; clock?.kill(); on = wait = false; board.end(now || still()); say('demo.end'); changed(); },
  };
  function step() {
    if (!on || wait) return; n++; const calm = still(), k = n - 3, quick = calm ? 1 : Math.max(.55, .95 * .9 ** Math.max(0, k)), gap = Math.max(.6, 1.5 * .88 ** Math.max(0, k));
    if (n === 2) { wait = true; board.offer(calm); say('demo.turn', { n }); changed(); if (!calm) later(14, place); return; }
    if (n === QUIET) { say('demo.quiet', { n }); changed(); if (!calm) { board.refuse(board.next().i); later(2.2, step); } return; }
    if (n > EPOCHS) { finish(); return; }
    board.place(board.next(), calm, quick); say(n === 1 ? 'demo.first' : 'demo.epoch', { n, k: count() }); changed();
    if (!calm) later(n === 1 ? 2.3 : n === EPOCHS ? 2.1 : gap, n === EPOCHS ? finish : step);
  }
  function place() {
    if (!on || !wait) return; wait = false; clock?.kill(); board.place(board.loose, still()); say('demo.joined', { n }); changed(); if (!still()) later(2.4, step);
  }
  function finish() { if (board.set.has(24)) return api.leave(); board.place(board.unfit, still()); say('demo.full'); changed(); if (!still()) later(5, () => api.leave()); }
  return api;
}
