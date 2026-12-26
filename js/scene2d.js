/* ===== Bản 2D dự phòng khi máy không chạy được 3D ===== */
function makeScene2D(canvas, stageEl, CH, IMG) {
  const g = canvas.getContext('2d');
  let W = 1280, H = 720, dpr = 1;
  let NS = 6; const SEAT = i => { const a = i * Math.PI * 2 / NS; return { x: 0.5 + Math.sin(a) * 0.3, y: 0.53 + Math.cos(a) * 0.3 }; };
  const blank = () => Array.from({ length: 16 }, () => []);
  let seatIds = [], extras = [], cards = blank(), bets = new Array(16).fill(0), anims = {}, intro = null, focus = null, focusT = 0, faceBox = null;
  const tweens = [];
  const tween = (dur, fn, done) => new Promise(res => tweens.push({ t: 0, dur, fn, done: () => { done && done(); res(); } }));
  function resize() { dpr = Math.min(2, window.devicePixelRatio || 1); W = stageEl.clientWidth || 1280; H = stageEl.clientHeight || 720; canvas.width = W * dpr; canvas.height = H * dpr; }
  new ResizeObserver(resize).observe(stageEl); resize();
  function face(id, x, y, r) {
    g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.closePath(); g.fillStyle = CH[id].top; g.fill(); g.clip();
    const im = IMG[id]; if (im && im.naturalWidth) g.drawImage(im, x - r, y - r, 2 * r, 2 * r); else { g.fillStyle = '#fff'; g.font = `800 ${r}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(CH[id].name[0], x, y); }
    g.restore(); g.lineWidth = Math.max(2, r * 0.08); g.strokeStyle = CH[id].top; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
  }
  function card(c, x, y, w, up) {
    const h = w * 1.42; g.save(); g.translate(x, y);
    g.fillStyle = up ? '#fbfaf6' : '#9e1b3b'; g.strokeStyle = '#00000040'; g.lineWidth = 1; g.beginPath(); g.roundRect ? g.roundRect(-w / 2, -h / 2, w, h, w * 0.1) : g.rect(-w / 2, -h / 2, w, h); g.fill(); g.stroke();
    if (up) { g.fillStyle = XD.red(c) ? '#c8102e' : '#16161d'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${w * 0.42}px "Be Vietnam Pro", Arial`; g.fillText(c.r, 0, -h * 0.16); g.font = `${w * 0.5}px Arial`; g.fillText(c.s, 0, h * 0.2); }
    else { g.strokeStyle = '#f5c3d2'; g.strokeRect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6); }
    g.restore();
  }
  function draw() {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (intro) {
      const k = Math.min(1, intro.t / 3);
      g.fillStyle = '#f7e3e8'; g.fillRect(0, 0, W, H); g.fillStyle = '#b98a5c'; g.fillRect(0, H * 0.72, W, H * 0.28);
      g.fillStyle = '#d94a7b'; g.fillRect(W * 0.3, H * 0.08, W * 0.4, H * 0.14); g.fillStyle = '#fff'; g.font = `800 ${H * 0.06}px "Baloo 2", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SHOP QUẦN ÁO ANH SƠN', W / 2, H * 0.15);
      for (let i = 0; i < 10; i++) { g.fillStyle = ['#e63946', '#2a9d8f', '#e9c46a', '#8e7dff', '#ff8fab'][i % 5]; g.fillRect(W * 0.05 + i * W * 0.025, H * 0.3, W * 0.02, H * 0.25); g.fillRect(W * 0.72 + i * W * 0.025, H * 0.3, W * 0.02, H * 0.25); }
      g.fillStyle = '#cfe7f288'; g.fillRect(W * 0.42 - k * W * 0.08, H * 0.3, W * 0.08, H * 0.42); g.fillRect(W * 0.5 + k * W * 0.08, H * 0.3, W * 0.08, H * 0.42);
      face(intro.id, W / 2, H * (0.95 - k * 0.4), H * (0.06 + k * 0.04));
      return;
    }
    g.fillStyle = '#efe9df'; g.fillRect(0, 0, W, H); g.strokeStyle = '#d8cfc2'; g.lineWidth = 2; for (let x = 0; x < W; x += H / 6) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 0; y < H; y += H / 6) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.fillStyle = '#c9a463'; g.fillRect(W * 0.2, H * 0.2, W * 0.6, H * 0.66); g.strokeStyle = '#a3262f'; g.lineWidth = 8; g.strokeRect(W * 0.22, H * 0.23, W * 0.56, H * 0.6);
    const cw = Math.min(W, H * 1.7) * 0.04;
    seatIds.forEach((id, i) => {
      if (!id) return; const s = SEAT(i), x = s.x * W, y = s.y * H;
      const a = anims[id], bob = a ? Math.sin(a.t * 12) * 4 : 0;
      face(id, (0.5 + (s.x - 0.5) * 1.42) * W, (0.53 + (s.y - 0.53) * 1.42) * H + bob, H * (NS > 8 ? 0.05 : 0.075));
      const cs = cards[i], cx = (0.5 + (s.x - 0.5) * 0.62) * W, cy = (0.53 + (s.y - 0.53) * 0.62) * H;
      cs.forEach((c, k) => card(c.card, c.x ?? cx + (k - (cs.length - 1) / 2) * cw * 0.8, c.y ?? cy, cw, c.up));
      if (bets[i]) { const bx = (0.5 + (s.x - 0.5) * 0.35) * W, by = (0.53 + (s.y - 0.53) * 0.35) * H; for (let n = 0; n < Math.min(6, Math.round(bets[i] / 5000)); n++) { g.fillStyle = ['#e63946', '#2a9d8f', '#3a86ff'][n % 3]; g.beginPath(); g.ellipse(bx, by - n * 4, cw * 0.4, cw * 0.2, 0, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.stroke(); } }
    });
    extras.forEach((id, i) => face(id, W * (i < 2 ? 0.06 : 0.94), H * (0.25 + (i % 2) * 0.4), H * 0.05));
    faceBox = null;
    if (focus && focusT > 0) { const x = W * 0.79, y = H * 0.16, w = W * 0.19, h = w * 1.12; g.fillStyle = '#00000088'; g.fillRect(x, y, w, h); const im = IMG[focus]; if (im && im.naturalWidth) g.drawImage(im, x, y + (h - w) / 2, w, w); faceBox = { id: focus, x: 79, y: 16, w: 19, h: h / H * 100 }; }
  }
  function frame(dt, input) {
    dt = Math.min(0.05, dt);
    for (let i = tweens.length - 1; i >= 0; i--) { const tw = tweens[i]; tw.t += dt; const e = Math.min(1, tw.t / tw.dur); tw.fn(e); if (e >= 1) { tweens.splice(i, 1); tw.done(); } }
    for (const k in anims) { anims[k].t += dt; if (anims[k].t > anims[k].dur) delete anims[k]; }
    if (intro) { intro.t += dt; if (intro.t > 3.3) { const r = intro.res; intro = null; r(); } }
    if (focusT > 0) { focusT -= dt; if (focusT <= 0) focus = null; }
    draw();
  }
  const pause = ms => new Promise(r => setTimeout(r, ms));
  return {
    kind: '2d',
    setCast(ids, ex) { seatIds = ids.slice(); NS = Math.max(6, ids.length); extras = ex.slice(0, 4); cards = blank(); bets = new Array(16).fill(0); },
    setDealerSeat() {}, setTurn() {}, get w() { return W; }, get h() { return H; }, cardCount(i) { return cards[i].length; }, resetView() {}, standUp() { return false; }, sitDown() { return Promise.resolve(); }, setPuppet() {}, myPos() { return null; }, get walking() { return false; },
    playIntro(id, greeter, onGreet) { return new Promise(res => { if (seatIds.indexOf(id) < 0) { onGreet && onGreet(); res(); return; } intro = { id, t: 0, res }; setTimeout(() => onGreet && onGreet(), 1400); }); },
    skipIntro() { if (intro) { const r = intro.res; intro = null; r(); } },
    async dealCard(seat, c, up, instant) { cards[seat].push({ card: c, up }); if (!instant) await pause(200); },
    async revealSeat(seat) { cards[seat].forEach(c => c.up = true); await pause(250); },
    async peekSeat(seat, ms) { const was = cards[seat].map(c => c.up); cards[seat].forEach(c => c.up = true); await pause(ms); cards[seat].forEach((c, k) => c.up = was[k]); },
    async clearCards() { cards = blank(); await pause(200); },
    async setBet(seat, amount) { bets[seat] = amount || 0; },
    async betBack(seat) { bets[seat] = 0; await pause(200); },
    async payout(seat) { bets[seat] = 0; await pause(350); },
    act(id, kind, quiet) { const dur = { eat: 2.4, drink: 2.2 }[kind] || 1; anims[id] = { t: 0, dur }; if (!quiet) { focus = id; focusT = dur + 0.4; } return pause(dur * 1000); },
    focusOn(id, s = 2.5) { focus = id; focusT = s; },
    headScreen(id) { const i = seatIds.indexOf(id); if (i < 0) { const e = extras.indexOf(id); if (e < 0) return null; return { x: e < 2 ? 6 : 94, y: 25 + (e % 2) * 40 - 8 }; } const s = SEAT(i); return { x: (0.5 + (s.x - 0.5) * 1.42) * 100, y: ((0.53 + (s.y - 0.53) * 1.42) - 0.11) * 100 }; },
    seatScreen(i) { const s = SEAT(i); return { x: (0.5 + (s.x - 0.5) * 0.62) * 100, y: (0.53 + (s.y - 0.53) * 0.62) * 100 }; },
    frame, refillCakes() {}, get faceBox() { return faceBox; }, get introOn() { return !!intro; }
  };
}
