// The opening, once per visit: the living piece cracks, breaks into grains, the grains return to one piece, and the folding screen opens.
// It plays on the still image that is already on the page, so the picture itself is never delayed. Any input ends it at once.
(() => {
  const root = document.documentElement; if (!root.classList.contains('intro')) return;
  const $ = id => document.getElementById(id), still = $('still'), LONG = 1.7, log = window.__intro = { ran: false };
  let finish, over = false, gl, canvas, raf = 0; window.__door = Promise.all([window.__door, new Promise(r => { finish = r; })]);
  const FLAG = 'kintsugia_intro_seen';
  const seen = () => {
    try { sessionStorage.setItem('intro', '1'); sessionStorage.setItem(FLAG, '1'); } catch {
      try { if (!String(window.name || '').includes(FLAG)) window.name = (window.name ? window.name + ' ' : '') + FLAG; } catch {}
    }
  };
  seen(); // Mark seen immediately at intro start.
  const inputs = ['pointerdown', 'wheel', 'touchstart', 'keydown'];
  function end(why) {
    if (over) return; over = true; cancelAnimationFrame(raf); clearTimeout(guard); for (const e of inputs) removeEventListener(e, skip); seen();
    canvas?.remove(); gl?.getExtension('WEBGL_lose_context')?.loseContext();
    still.style.transition = 'none'; still.style.opacity = ''; still.offsetWidth;
    root.classList.remove('intro', 'opening', 'hening'); root.classList.add('opened');
    requestAnimationFrame(() => { still.style.transition = ''; });
    Object.assign(log, { why, ms: log.t0 ? Math.round(performance.now() - log.t0) : 0 }); finish();
  }
  const skip = () => end('skipped'), guard = setTimeout(() => end('late'), 2600); for (const e of inputs) addEventListener(e, skip, { passive: true });

  const VERT = `attribute vec2 uv, heart; attribute vec3 rnd; uniform vec4 box; uniform vec2 win; uniform float t, cell, dpr; varying vec2 vUv; varying float vGrain, vWhole;
    float ss(float a, float b, float x){ x = clamp((x - a) / (b - a), 0., 1.); return x * x * (3. - 2. * x); }
    void main(){ vec2 from = vec2(.52, .50), away = heart - from; float far = length(away); away = far > .001 ? away / far : vec2(0., 1.);
      float crack = ss(.08, .42, t), burst = 1. - pow(1. - clamp((t - .42) / .62, 0., 1.), 3.), loose = ss(.50 + rnd.x * .22, .82 + rnd.x * .16, t), back = ss(.92 + rnd.y * .16, 1.42 + rnd.y * .16, t);
      vec2 p = uv * box.zw, h = heart * box.zw; float a = burst * (rnd.z - .5) * 1.1; a *= step(.42, t);
      p = h + mat2(cos(a), sin(a), -sin(a), cos(a)) * (p - h); p += away * (crack * (2. + far * 7.) + burst * box.w * (.10 + far * .42));
      vec2 drift = vec2(sin(rnd.x * 40. + t * 2.2), cos(rnd.y * 50. + t * 1.8)); p += loose * (away * box.w * .34 * rnd.x + drift * box.w * .13 * (.3 + rnd.z));
      // The way home is a slow turn, not a straight line.
      float turn = (1. - back) * back * 1.5; vec2 c = from * box.zw, q = mix(p, uv * box.zw, back) - c; q = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * q; p = q + c + box.xy;
      vUv = uv; vGrain = loose * (1. - ss(.80, 1., back)); vWhole = back; gl_Position = vec4(p / win * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
      gl_PointSize = dpr * mix(cell * 1.18, 1.6 + rnd.z * 3.2, vGrain); }`;
  const FRAG = `precision highp float; uniform sampler2D pic; uniform vec2 step1, seeds[18]; uniform float t, ratio; varying vec2 vUv; varying float vGrain, vWhole;
    void main(){ vec2 d = gl_PointCoord - .5; vec4 c = texture2D(pic, vUv + d * step1 * 1.18 * (1. - vGrain)); if (vGrain > .3 && length(d) > .5) discard;
      vec2 at = (vUv + d * step1) * vec2(1., ratio); float a = 9., b = 9.; for (int i = 0; i < 18; i++) { float k = distance(at, seeds[i] * vec2(1., ratio)); if (k < a) { b = a; a = k; } else if (k < b) b = k; }
      float grow = clamp((t - .06) / .34, 0., 1.), line = (1. - smoothstep(.0015, .0075, b - a)) * step(distance(vUv, vec2(.52, .50)), grow * .75) * (1. - vWhole); c.rgb *= 1. - .93 * line * step(.001, t);
      // Broken off, the gold edge is only dust like the rest. It is gold again when the piece is whole.
      float l = dot(c.rgb, vec3(.3, .59, .11)) / max(c.a, .01); vec3 bone = vec3(.81, .775, .72) * (.30 + .85 * l); c.rgb = mix(c.rgb, bone * c.a, vGrain * .9); gl_FragColor = c * mix(1., .92, vGrain); }`;

  function run() {
    if (over) return; const r = still.getBoundingClientRect(), w = innerWidth, h = $('hero').offsetHeight, dpr = Math.min(devicePixelRatio, 2); canvas = document.createElement('canvas'); canvas.id = 'pecah'; canvas.width = w * dpr; canvas.height = h * dpr; canvas.setAttribute('aria-hidden', 'true');
    gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false }); if (!gl) return end('no webgl');
    const prog = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(x)); return end('shader'); } gl.attachShader(prog, x); }
    gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(prog)); return end('link'); } gl.useProgram(prog); const U = n => gl.getUniformLocation(prog, n);
    // About 9,000 grains, one for every small square of the piece.
    const cols = r.width < 500 ? 96 : 124, rows = Math.round(cols * r.height / r.width), tiny = document.createElement('canvas'); tiny.width = cols; tiny.height = rows; const g = tiny.getContext('2d', { willReadFrequently: true }); g.drawImage(still, 0, 0, cols, rows); const px = g.getImageData(0, 0, cols, rows).data;
    let n = 11; const rnd = () => (n = n * 16807 % 2147483647) / 2147483647, seeds = []; while (seeds.length < 18) { const a = rnd() * 6.28, d = Math.sqrt(rnd()) * .42; const q = [.505 + Math.cos(a) * d, .49 + Math.sin(a) * d]; if (seeds.every(o => Math.hypot(o[0] - q[0], o[1] - q[1]) > .13)) seeds.push(q); }
    const data = []; for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { if (px[(y * cols + x) * 4 + 3] < 8) continue; const u = (x + .5) / cols, v = (y + .5) / rows; let best = 9, s = seeds[0]; for (const q of seeds) { const d = Math.hypot(q[0] - u, (q[1] - v) * r.height / r.width); if (d < best) { best = d; s = q; } } data.push(u, v, s[0], s[1], rnd(), rnd(), rnd()); }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); let off = 0; for (const [k, c] of [['uv', 2], ['heart', 2], ['rnd', 3]]) { const l = gl.getAttribLocation(prog, k); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, c, gl.FLOAT, false, 28, off); off += c * 4; }
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, still); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.viewport(0, 0, canvas.width, canvas.height); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const top = $('hero').getBoundingClientRect().top;
    gl.uniform4f(U('box'), r.left, r.top - top, r.width, r.height); gl.uniform2f(U('win'), w, h); gl.uniform1f(U('cell'), r.width / cols); gl.uniform1f(U('dpr'), dpr); gl.uniform2f(U('step1'), 1 / cols, 1 / rows); gl.uniform1f(U('ratio'), r.height / r.width); gl.uniform2fv(U('seeds'), seeds.flat());
    const T = U('t'), count = data.length / 7; still.after(canvas); let t0 = 0, slow = 0, last = 0;
    (function frame(now) {
      if (over) return; raf = requestAnimationFrame(frame); if (!now) return; if (!t0) { t0 = log.t0 = now; log.ran = true; log.grains = count; } const t = (now - t0) / 1000; if (last) slow = Math.max(slow, now - last); last = now; log.slowest = Math.round(slow);
      if (t >= LONG) return end('played'); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform1f(T, t); gl.drawArrays(gl.POINTS, 0, count); still.style.opacity = 0; if (t > .98) root.classList.add('opening');
    })();
  }
  const door = window.__door; (still.decode ? still.decode() : Promise.resolve()).then(() => requestAnimationFrame(run), () => end('no image')); door.catch(() => {});
})();
