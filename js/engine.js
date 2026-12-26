function makeEngine(CHARS, CH, io) {
  const START = 1000000, MAXBET = 50000, DEALER = 'lanh', MAXN = 16;
  // số chỗ ngồi: 6 khi ít người, thêm chỗ khi đông người thật, tối đa 16; chủ sòng ngồi giữa danh sách
  let N = 6, DS = 3, PSEATS = [0, 1, 2, 4, 5], ORDER = [4, 5, 0, 1, 2];
  function setN(n) { N = n; DS = n >> 1; PSEATS = []; ORDER = []; for (let i = 0; i < n; i++) if (i !== DS) PSEATS.push(i); for (let i = DS + 1; i < n; i++) ORDER.push(i); for (let i = 0; i < DS; i++) ORDER.push(i); }
  const decksFor = n => n >= 9 ? 2 : 1;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const pick = a => a[(Math.random() * a.length) | 0];
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const fmtk = n => Math.round(n / 1000).toLocaleString('vi-VN') + 'k';
  const fmt = n => Math.round(n).toLocaleString('vi-VN') + 'đ';
  let G = null, alive = false, evs = [], evN = 0, chat = [], chatN = 0, pubT = 0;
  const waits = {};
  const nm = id => CH[id] ? CH[id].name : 'Khách';

  function ev(...e) { evN++; evs.push([evN, ...e]); if (evs.length > 18) evs.shift(); pub(); }
  const say = (id, t, ms) => ev('s', id, String(t).slice(0, 140), ms || 0);
  const actE = (id, k, quiet) => ev('a', id, k, quiet ? 1 : 0);
  const focus = (id, sec) => ev('f', id, sec || 2.5);
  const toast = (id, t, cls) => ev('t', id, t, cls || '');
  function pub() { if (pubT) return; pubT = setTimeout(() => { pubT = 0; if (alive) io.publish(state()); }, 0); }
  function state() {
    const s = G.seats.map(x => [x.id, x.bet, XDN.enc(x.cards), (x.done ? 1 : 0) | (x.rev ? 2 : 0) | (x.ate ? 4 : 0) | (x.drank ? 8 : 0) | (x.paid ? 16 : 0) | (x.out ? 32 : 0), x.note || '', x.m ?? null]);
    const st = { v: 2, g: G.g, r: G.round, ph: G.ph, tu: G.tu, dl: G.dl, now: Date.now(), s, x: G.extras, w: CHARS.map(c => Math.round((G.w[c.id] ?? START) / 1000)), ev: evs.slice(), ch: chat.slice() };
    // giữ gói trạng thái dưới giới hạn gửi của phòng
    const size = o => unescape(encodeURIComponent(JSON.stringify(o))).length;
    while (size(st) > 3000 && st.ch.length > 2) st.ch.shift();
    while (size(st) > 3000 && st.ev.length > 4) st.ev.shift();
    return st;
  }
  const seatOf = id => G.seats.find(s => s.id === id);
  const isDealerSeat = s => s.i === DS;

  /* ---------- xếp chỗ: người thật được ngồi vào vòng trước ---------- */
  function resize(n, noBot) {
    const dealer = G.seats[DS] ? G.seats[DS].id : DEALER, others = G.seats.filter(s => s.i !== DS).map(s => s.id);
    let keep = others.filter(id => io.isReal(id)).concat(others.filter(id => !io.isReal(id)));
    keep = keep.slice(0, n - 1);
    const pool = io.realIds().filter(id => id !== dealer && !keep.includes(id)).concat(shuffle(CHARS.map(c => c.id).filter(id => id !== dealer && !keep.includes(id) && !noBot(id) && !io.isReal(id))));
    while (keep.length < n - 1 && pool.length) keep.push(pool.shift());
    setN(keep.length + 1); // không đủ người thì bớt chỗ, không để chỗ trống
    const ids = []; let k = 0; for (let i = 0; i < N; i++) ids.push(i === DS ? dealer : keep[k++]);
    G.seats = ids.map((id, i) => freshSeat(id, i));
  }
  function allocate(canResize) {
    const reals = io.realIds().filter(id => id !== DEALER);
    const want = reals.slice(0, MAXN - 1);
    const isG0 = 0, changed = [], isG = id => CH[id] && CH[id].guest, anNear = io.isReal('huy') && !io.isReal('an');
    const noBot = id => CH[id] && (CH[id].guest || CH[id].staff || (id === 'an' && anNear)); // khách, người bán hàng, An đang ở cạnh Huy: không vào vòng làm máy
    // khách vào lần đầu thì ví mới 1 triệu; khách đã về thì nhường chỗ cho bạn khác
    G.gIn = G.gIn || {};
    const n = Math.min(MAXN, Math.max(6, want.length + 1));
    if (canResize && n !== G.seats.length) { const was = G.seats.length; resize(n, noBot); if (decksFor(n) !== decksFor(was)) say(DEALER, decksFor(n) > 1 ? `Đông vui quá, ${n} người rồi! Chia thêm một bộ bài nữa nha, 104 lá luôn.` : 'Bớt người rồi, quay lại một bộ bài 52 lá nha.', 3000); }
    const cur = G.seats.map(s => s.id);
    for (const c of CHARS) if (c.guest) { const on = io.isReal(c.id); if (on && !G.gIn[c.id]) G.w[c.id] = START; G.gIn[c.id] = on; }
    cur.forEach((id, i) => { if (i !== DS && noBot(id) && !io.isReal(id) && !want.includes(id)) { const free = shuffle(CHARS.map(c => c.id)).find(x => !noBot(x) && x !== DEALER && !cur.includes(x) && !want.includes(x)); if (free) { cur[i] = free; changed.push(i); } } });
    for (const r of want) {
      if (cur.includes(r)) continue;
      const i = PSEATS.find(i => !want.includes(cur[i]));
      if (i === undefined) break;
      cur[i] = r; if (!changed.includes(i)) changed.push(i);
    }
    for (const i of changed) { const s = G.seats[i]; s.id = cur[i]; s.bet = 0; s.cards = []; s.done = false; s.rev = false; s.note = ''; }
    G.extras = CHARS.map(c => c.id).filter(id => !cur.includes(id) && (!isG(id) || io.isReal(id)));
    if (changed.length) pub();
    return changed.length;
  }

  function freshSeat(id, i) { return { id, i, bet: 0, cards: [], done: false, rev: false, ate: false, drank: false, peeks: 0, peeked: {}, note: '', paid: false, out: false, m: null, warned: false }; }
  async function start(prev, wallets) {
    alive = true;
    const ids = CHARS.map(c => c.id);
    if (prev && prev.s && prev.s.length >= 6 && prev.s.length <= MAXN) {
      setN(prev.s.length);
      G = { g: prev.g, round: prev.r || 0, ph: 'end', tu: -1, dl: 0, seats: prev.s.map((x, i) => freshSeat(x[0], i)), extras: prev.x || [], w: {} };
      CHARS.forEach((c, k) => { G.w[c.id] = (prev.w && prev.w[k] != null ? prev.w[k] : START / 1000) * 1000; });
      evN = (prev.ev && prev.ev.length ? prev.ev[prev.ev.length - 1][0] : 0) + 5; chatN = (prev.ch && prev.ch.length ? prev.ch[prev.ch.length - 1][0] : 0); chat = (prev.ch || []).slice();
      evs = [];
    } else {
      const rest = shuffle(ids.filter(id => id !== DEALER && !CH[id].guest && !CH[id].staff));
      setN(6); const seatIds = [rest[0], rest[1], rest[2], DEALER, rest[3], rest[4]];
      G = { g: Math.random().toString(36).slice(2, 8), round: 0, ph: 'end', tu: -1, dl: 0, seats: seatIds.map((id, i) => freshSeat(id, i)), extras: rest.slice(5), w: {} };
      for (const id of ids) G.w[id] = wallets && wallets[id] != null ? wallets[id] : START;
      evs = []; evN = 0; chat = []; chatN = 0;
    }
    allocate(true); pub();
    if (prev && prev.ph && prev.ph !== 'end') { say(DEALER, 'Mạng chập chờn, ván vừa rồi chia lại nha mọi người!', 2600); await sleep(1800); }
    loop();
    ambient(); khangLoop(); trungOnce();
  }
  function stop() { alive = false; for (const k in waits) { try { waits[k].res(null); } catch (e) {} delete waits[k]; } }
  async function loop() { while (alive) { try { await round(); } catch (e) { console.error(e); await sleep(2000); } } }

  function waitFor(key, ms) { return new Promise(res => { const t = setTimeout(() => { delete waits[key]; res(null); }, ms); waits[key] = { res: v => { clearTimeout(t); delete waits[key]; res(v); } }; }); }
  const resolve = (key, v) => { if (waits[key]) waits[key].res(v); };

  async function round() {
    if (!alive) return;
    G.round++;
    G.seats.forEach((s, i) => { const id = s.id; G.seats[i] = freshSeat(id, i); });
    allocate(true);
    for (const s of G.seats) if (G.w[s.id] < (io.isReal(s.id) ? 1000 : 50000)) { G.w[s.id] = START; say(s.id, io.isReal(s.id) ? (s.i === DS ? 'Hết vốn, nạp lại 1 triệu làm cái tiếp!' : 'Hết tiền rồi, Lành cho mượn lại 1 triệu nha!') : (s.i === DS ? 'Hết vốn rồi, nạp lại 1 triệu làm cái tiếp!' : 'Cháy túi rồi, xin mẹ thêm 1 triệu nè.')); await sleep(900); }
    G.ph = 'bet'; G.tu = -1; G.dl = Date.now() + 25000; pub();
    say(DEALER, pick(['Đặt cược đi mọi người, tối đa 50k một ván nha!', 'Ván mới nè, đặt đi, kịch trần 50k thôi.', 'Ai đặt gì đặt lẹ, tối đa 50k nha.']), 2400);
    for (const i of PSEATS) {
      const s = G.seats[i]; if (io.isReal(s.id)) continue; await sleep(380); if (!alive) return; if (io.isReal(s.id)) continue;
      if (Math.random() < 0.12) {
        const over = pick([60000, 80000, 100000]);
        s.bet = over; say(s.id, `Mình đặt ${fmtk(over)}!`, 1500); await sleep(800);
        say(DEALER, `Tối đa chỉ được đặt 50k thôi ${nm(s.id)} ơi, rút lại đi!`, 2400); actE(DEALER, 'shake', 1); s.bet = 0; ev('bb', i); await sleep(900);
      }
      s.bet = Math.min(G.w[s.id], pick([5000, 10000, 10000, 15000, 20000, 20000, 25000, 30000, 40000, 50000])); ev('snd', 'coin');
    }
    // chờ người thật đặt cược
    const pendingReal = () => PSEATS.map(i => G.seats[i]).filter(s => io.isReal(s.id) && !s.bet);
    while (alive && pendingReal().length && Date.now() < G.dl) { await waitFor('bet', 500); }
    for (const s of pendingReal()) { s.out = true; s.note = 'nghỉ ván này'; toast(s.id, 'Hết giờ đặt cược, ván này bạn ngồi xem nhé.', ''); }
    for (const i of PSEATS) { const s = G.seats[i]; if (!s.bet && !s.out) { s.out = true; s.note = 'nghỉ ván này'; } }
    await deal();
  }
  function intentBet(id, v) {
    const s = seatOf(id); if (!s || G.ph !== 'bet' || isDealerSeat(s) || s.bet || s.out) return;
    v = Math.round(+v || 0);
    if (v > MAXBET) {
      say(DEALER, `Tối đa chỉ được đặt 50k thôi nha ${nm(id)}! Rút tiền lại đi.`, 3000); actE(DEALER, 'shake', 0); ev('bb', s.i); ev('snd', 'bad');
      toast(id, `Bạn đặt ${fmtk(v)}, chủ sòng nhắc tối đa 50k. Tiền đã rút lại về ví, đặt lại nhé.`, 'bad'); return;
    }
    if (v < 1000) { toast(id, 'Đặt ít nhất 1k nha.'); return; }
    if (v > G.w[id]) { toast(id, `Ví chỉ còn ${fmt(G.w[id])} thôi.`, 'bad'); return; }
    s.bet = v; say(id, `Mình đặt ${fmtk(v)}.`, 1500); ev('snd', 'coin'); resolve('bet', 1);
  }
  async function deal() {
    G.ph = 'deal'; G.dl = 0; G.deck = decksFor(G.seats.length) > 1 ? shuffle(XD.newDeck().concat(XD.newDeck())) : XD.newDeck(); pub();
    say(DEALER, pick(['Chia nè!', 'Bài lên!', 'Cầu trời cho chủ sòng xì dách...']), 1500);
    for (let r = 0; r < 2; r++) for (const i of ORDER.concat([DS])) { const s = G.seats[i]; if (s.out) continue; s.cards.push(G.deck.pop()); pub(); await sleep(300); }
    const D = G.seats[DS], dk = XD.kind(D.cards, true);
    if (XD.SPECIAL[dk]) {
      D.rev = true; focus(DEALER, 3); actE(DEALER, 'laugh', 1);
      say(DEALER, dk === 'xiban' ? 'Xì bàn! Chủ sòng ăn gấp 3 cả bàn nha!' : 'Xì dách! Chủ sòng ăn gấp 2 nha!', 3200); await sleep(1600);
      for (const i of ORDER) await settleSeat(i);
      return endRound();
    }
    for (const i of ORDER) {
      const s = G.seats[i]; if (s.out) continue; const k = XD.kind(s.cards, false);
      if (XD.SPECIAL[k]) { s.rev = true; focus(s.id, 2.6); actE(s.id, 'laugh', 1); say(s.id, k === 'xiban' ? 'Xì bàn nè! Ăn gấp 3!' : 'Xì dách! Lật luôn!'); await sleep(900); await settleSeat(i); }
    }
    if (Math.random() < 0.3) botAsks();
    await turns();
  }
  async function botAsks() {
    const reals = ORDER.map(i => G.seats[i]).filter(s => io.isReal(s.id) && !s.done && !s.out);
    const bots = ORDER.map(i => G.seats[i]).filter(s => !io.isReal(s.id) && !s.out);
    if (!reals.length || !bots.length) return;
    const t = pick(reals), b = pick(bots);
    say(b.id, pick(['Cho mình ngó bài với!', 'Bài sao rồi, cho coi xíu đi.', 'Ê, cho xem bài cái coi.']), 2200);
    ev('q', b.id, t.id);
    const yes = await waitFor('ans:' + t.id + ':' + b.id, 12000);
    if (!alive) return;
    if (yes) { const tt = XD.total(t.cards); say(b.id, tt > 21 ? 'Ối dồi ôi...' : tt >= 19 ? 'Bài ngon vậy trời!' : tt < 16 ? 'Non quá, kéo tiếp đi!' : 'Cũng được đó, hehe.'); actE(b.id, tt >= 19 ? 'laugh' : 'nod', 1); }
    else say(b.id, 'Keo ghê!', 1600);
  }
  async function turns() {
    for (const i of ORDER) {
      const s = G.seats[i]; if (s.done || s.out || !alive) continue;
      if (io.isReal(s.id)) { await realTurn(s, false); continue; }
      G.ph = 'others'; G.tu = i; G.dl = 0; s.note = 'đang nghĩ...'; pub(); focus(s.id, 2.4);
      actE(s.id, 'think', 1); await sleep(900);
      while (XD.botDraw(s.cards, CH[s.id].bold) && alive) {
        say(s.id, pick(['Kéo!', 'Thêm lá nữa.', 'Kéo luôn!', 'Liều cái coi...']), 1200); actE(s.id, 'draw', 1);
        s.cards.push(G.deck.pop()); ev('snd', 'card'); focus(s.id, 1.8); await sleep(800);
      }
      const t = XD.total(s.cards);
      if (t > 21) { actE(s.id, 'sad', 1); say(s.id, pick(['Dằn... (mặt méo xệch)', 'Thôi dằn.', 'Dằn, hên xui.']), 1800); }
      else if (s.cards.length === 5) { actE(s.id, 'laugh', 1); say(s.id, 'Đủ 5 lá, dằn!', 1600); }
      else say(s.id, pick(['Dằn!', 'Dằn nha.', 'Đủ rồi, dằn.', 'Dằn, run quá.']), 1400);
      s.note = 'đã dằn'; pub(); await sleep(700);
    }
    await dealerTurn();
  }
  async function realTurn(s, dealer) {
    G.ph = dealer ? 'dealer' : 'turn'; G.tu = s.i; G.dl = Date.now() + 30000; s.note = 'tới lượt'; s.warned = false; pub(); focus(s.id, 1.8);
    const need = dealer ? 15 : 16;
    while (alive) {
      if (!io.isReal(s.id)) break;
      const a = await waitFor('turn:' + s.id, Math.max(0, G.dl - Date.now()));
      if (!alive) return;
      if (a === null) { // hết giờ: máy chơi giúp
        say(s.id, 'Hết giờ, để máy chơi giúp nha.', 1800);
        while ((dealer ? XD.dealerDraw(s.cards) : XD.botDraw(s.cards, 0.3)) && s.cards.length < 5) { s.cards.push(G.deck.pop()); ev('snd', 'card'); pub(); await sleep(700); }
        break;
      }
      if (a === 'draw') {
        if (s.cards.length >= 5) continue;
        actE(s.id, 'draw', 1); s.cards.push(G.deck.pop()); ev('snd', 'card'); pub();
        const t = XD.total(s.cards);
        if (t > 21) { actE(s.id, 'sad', 1); toast(s.id, `Quắc ${t} điểm rồi! Giữ bí mật, chờ ${dealer ? 'so bài' : 'chủ sòng xét bài'} nhé.`, 'bad'); await sleep(1100); break; }
        if (s.cards.length === 5) { toast(s.id, 'Đủ 5 lá rồi.', 'good'); await sleep(900); break; }
        G.dl = Math.max(G.dl, Date.now() + 15000); pub(); continue;
      }
      if (a === 'stand') {
        const t = XD.total(s.cards);
        if (dealer && t < need) { toast(s.id, `Chủ sòng phải có từ ${need} điểm mới được dằn, kéo thêm đi.`, 'bad'); continue; }
        if (!dealer && t < need && !s.warned) { s.warned = true; toast(s.id, `Mới ${t} điểm, dằn bây giờ là dằn non, bị phạt thua. Bấm Dằn lần nữa nếu vẫn muốn dằn.`, 'bad'); continue; }
        say(s.id, t < need ? 'Dằn luôn, liều!' : 'Dằn!', 1400); break;
      }
    }
    if (!io.isReal(s.id) && alive && !dealer) { while (XD.botDraw(s.cards, CH[s.id].bold)) { s.cards.push(G.deck.pop()); pub(); await sleep(600); } }
    s.note = 'đã dằn'; G.dl = 0; pub(); await sleep(500);
  }
  async function dealerTurn() {
    const D = G.seats[DS];
    if (io.isReal(DEALER)) { say(DEALER, 'Tới chủ sòng nè.', 1400); await realTurn(D, true); D.rev = true; pub(); await sleep(800); }
    else {
      G.ph = 'dealer'; G.tu = DS; G.dl = 0; pub();
      focus(DEALER, 3); say(DEALER, 'Tới chủ sòng nè.', 1400); D.rev = true; pub(); await sleep(1100);
      while (XD.dealerDraw(D.cards) && alive) {
        say(DEALER, pick(['Kéo thêm lá...', 'Chưa đủ, kéo!', 'Hên xui nè.']), 1200); actE(DEALER, 'draw', 1);
        D.cards.push(G.deck.pop()); ev('snd', 'card'); focus(DEALER, 2); pub(); await sleep(900);
      }
    }
    const lab = XD.label(D.cards, true), k = XD.kind(D.cards, true);
    if (k === 'quac') { actE(DEALER, 'sad', 1); say(DEALER, `Quắc ${XD.total(D.cards)} rồi, chung tiền cả bàn!`, 2400); }
    else say(DEALER, `Chủ sòng ${lab}. Xét bài nha!`, 2000);
    D.note = lab; pub(); await sleep(1100);
    G.ph = 'settle'; G.tu = -1; pub();
    for (const i of ORDER) if (!G.seats[i].done) await settleSeat(i);
    return endRound();
  }
  async function settleSeat(i) {
    const s = G.seats[i], D = G.seats[DS]; if (s.done || s.out) return;
    s.rev = true; pub(); await sleep(450);
    const r = XD.settle(s.cards, D.cards); s.done = true; s.m = r.m;
    let amt = s.bet * Math.abs(r.m); if (r.m < 0) amt = Math.min(amt, G.w[s.id]);
    if (r.m > 0) { G.w[s.id] += amt; G.w[DEALER] -= amt; } else if (r.m < 0) { G.w[s.id] -= amt; G.w[DEALER] += amt; }
    s.note = (r.m > 0 ? '+' + fmtk(amt) : r.m < 0 ? '-' + fmtk(amt) : 'hòa') + ' · ' + XD.label(s.cards, false);
    s.paid = true; ev('pay', i, r.m, s.bet); if (r.m) ev('snd', 'coin');
    if (s.id === 'huy' && r.m > 0 && io.isReal('huy') && !io.isReal('an')) say('an', pick(L.anWin), 2600);
    if (io.isReal(s.id)) { toast(s.id, r.m > 0 ? `Bạn ăn ${fmt(amt)}! ${r.why}.` : r.m < 0 ? `Bạn thua ${fmt(amt)}. ${r.why}.` : `Hòa. ${r.why}.`, r.m > 0 ? 'good' : r.m < 0 ? 'bad' : ''); actE(s.id, r.m > 0 ? 'laugh' : r.m < 0 ? 'sad' : 'nod', 1); }
    else if (Math.random() < 0.6) say(s.id, r.m > 0 ? pick(['Hehe ăn rồi!', 'Ngon!', 'Chủ sòng chung tiền đi!']) : r.m < 0 ? pick(['Tiếc ghê!', 'Thua nữa rồi...', 'Ván sau gỡ!']) : 'Hòa, huề vốn.', 1800);
    pub(); await sleep(900);
  }
  async function endRound() {
    G.ph = 'end'; G.tu = -1; G.dl = Date.now() + 9000; pub();
    try { io.saveWallets({ ...G.w }); } catch (e) {}
    while (alive && Date.now() < G.dl) await waitFor('next', 400);
  }

  /* ---------- ăn bánh, uống nước, xin xem bài ---------- */
  const inRound = () => ['deal', 'others', 'turn', 'dealer'].includes(G.ph);
  function intentEat(id) {
    const s = seatOf(id); if (!s) { actE(id, 'eat', 0); say(id, 'Bánh nhà Lành ngon ghê!', 1800); return; }
    if (s.ate) { toast(id, 'Ăn một miếng thôi, để phần người khác nữa!'); return; }
    s.ate = true; actE(id, 'eat', 0);
    say(id, pick(['Bánh nhà Lành ngon ghê!', 'Ăn miếng bánh lấy hên.', 'Nhóp nhép...']), 2000);
    setTimeout(() => alive && say(DEALER === id ? pick(G.seats.filter(x => x.id !== id)).id : DEALER, pick(['Ăn đi, còn nhiều.', 'Bánh mới mua sáng nay đó.', 'Ăn lẹ còn chơi!']), 1800), 1300);
    toast(id, 'No bụng, tỉnh táo hơn: tới lượt bạn sẽ thấy khả năng quắc nếu kéo thêm.', 'good');
  }
  function intentDrink(id) {
    const s = seatOf(id); if (!s) { actE(id, 'drink', 0); return; }
    if (s.drank) { toast(id, 'Uống nhiều quá đi vệ sinh hoài đó!'); return; }
    if (!s.cards.length || !inRound()) { toast(id, 'Chờ chia bài rồi hãy uống, để còn ngó mặt chủ sòng.'); return; }
    s.drank = true; actE(id, 'drink', 0); say(id, 'Uống miếng nước cho bình tĩnh...', 1800);
    if (isDealerSeat(s)) return;
    setTimeout(() => {
      if (!alive) return;
      const D = G.seats[DS], t = XD.total(D.cards); let mood = t >= 18 ? 2 : t >= 15 ? 1 : 0;
      if (Math.random() < 0.15) mood = (mood + 1 + ((Math.random() * 2) | 0)) % 3;
      const n = nm(DEALER);
      if (!io.isReal(DEALER)) actE(DEALER, mood === 2 ? 'laugh' : mood === 0 ? 'think' : 'nod', 1);
      toast(id, io.isReal(DEALER) ? `Uống xong liếc qua: ${n} giữ mặt kỹ quá, chẳng đoán được gì.` : ['Uống xong liếc qua: ' + n + ' gãi đầu, nhíu mày. Chắc bài chủ sòng đang non.', 'Uống xong liếc qua: ' + n + ' mặt tỉnh bơ, khó đoán ghê.', 'Uống xong liếc qua: ' + n + ' cười tủm tỉm. Coi chừng bài chủ sòng đẹp.'][mood], '');
    }, 2300);
  }
  async function intentPeek(id, seat) {
    const s = seatOf(id), t = G.seats[seat]; if (!s || !t || t === s || !inRound() || !t.cards.length) return;
    if (s.peeks >= 2) { toast(id, 'Xin xem 2 lần rồi, ván sau nha.'); return; }
    if (s.peeked[seat]) { toast(id, 'Xin người này rồi, ván sau nha.'); return; }
    s.peeks++; s.peeked[seat] = 1; pub();
    say(id, `${nm(t.id)} ơi, cho mình xem bài với!`, 1800); focus(t.id, 3.2);
    let yes;
    if (io.isReal(t.id)) { ev('q', id, t.id); yes = await waitFor('ans:' + t.id + ':' + id, 12000); if (!yes) { say(t.id, 'Không cho xem đâu!', 1800); actE(t.id, 'shake', 1); return; } }
    else {
      await sleep(1300);
      if (isDealerSeat(t)) { actE(t.id, 'shake', 1); say(t.id, pick(['Bài chủ sòng là bí mật quốc gia!', 'Mơ đi cưng!', 'Xem bài chủ sòng là phạt 50k đó nha!']), 2600); return; }
      yes = Math.random() < 0.45 + (t.done ? 0.2 : 0) + (s.ate ? 0.1 : 0);
      if (!yes) { actE(t.id, 'shake', 1); say(t.id, pick(['Không cho! Tự đánh đi.', 'Bí mật nha bạn ơi.', 'Đưa miếng bánh đây rồi tính.', 'Xem bài người ta là xui đó!']), 2400); return; }
    }
    actE(t.id, 'nod', 1); say(t.id, pick(['Nè, xem lẹ đi!', 'Cho xem nè, đừng la lên nha.', 'Xem đi, bài xấu lắm...']), 2200);
    ev('pk', id, seat, XDN.enc(t.cards));
  }
  function intent(id, a) {
    if (!alive || !G || !Array.isArray(a)) return;
    const [, k, arg] = a;
    if (k === 'chat') { const t = String(arg || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 120); if (!t) return; chatN++; chat.push([chatN, id, t]); if (chat.length > 12) chat.shift(); pub(); return; }
    if (k === 'bet') return intentBet(id, arg);
    if (k === 'draw' || k === 'stand') return resolve('turn:' + id, k);
    if (k === 'eat') return intentEat(id);
    if (k === 'drink') return intentDrink(id);
    if (k === 'peek') return intentPeek(id, +arg);
    if (k === 'ans' && Array.isArray(arg)) return resolve('ans:' + id + ':' + arg[0], !!arg[1]);
  }
  function realsChanged() { if (!alive || !G) return; if (G.ph === 'bet' || G.ph === 'end') allocate(G.ph === 'end'); else { G.extras = CHARS.map(c => c.id).filter(id => !G.seats.some(s => s.id === id)); pub(); } }

  const L = { anWin: ['Anh giỏi quá! Kem nha anh!', 'Thấy chưa, có em ngồi cạnh là thắng liền.', 'Chồng sắp cưới của em đỉnh ghê!'] };
  /* ---------- chuyện phiếm: người máy nói chuyện qua lại mỗi 15 đến 30 giây ---------- */
  // @x: một người đang dạo trong shop, @s và @t: hai người đang ngồi chơi (đều là máy); số đầu mỗi dòng là người nói theo thứ tự trong need
  const SCRIPTS = [
    { need: ['thuan', 'tuong'], lines: [[0, 'Em ơi, sáng nay ai rửa chén vậy ta?'], [1, 'Anh chứ ai, tối qua anh hứa rồi mà.'], [0, 'Hồi chưa cưới anh đâu có hứa nhiều vậy...', 'laugh']] },
    { need: ['thuan', 'tuong'], lines: [[1, 'Album cưới tuần sau lấy rồi đó anh.'], [0, 'Tấm nào anh cũng cười tít mắt hết.'], [1, 'Tại anh vui quá mà!', 'laugh']] },
    { need: ['thuan', 'tuong'], lines: [[0, 'Tháng này mình để dành tiền đi Đà Lạt nha em.'], [1, 'Trăng mật đợt hai hả?'], [0, 'Đợt hai, đợt ba, đợt nào cũng được!', 'laugh']] },
    { need: ['thuan', 'tuong'], lines: [[1, 'Mẹ chồng dạy em nấu canh chua rồi đó.'], [0, 'Hèn chi dạo này anh lên hai ký.'], [1, 'Vậy mai em nấu cháo trắng thôi nha.', 'laugh'], [0, 'Thôi thôi, canh chua đi em.']] },
    { need: ['thuan', 'tuong'], lines: [[0, 'Cưới rồi mới biết đi chợ chung vui ghê.'], [1, 'Vui vì có người xách đồ hả anh?'], [0, 'Vui vì có em trả giá giùm.', 'nod']] },
    { need: ['thuan', 'tuong', '@x'], lines: [[2, 'Thầy Thuận cưới rồi thấy khác gì không thầy?'], [0, 'Khác nhiều lắm, giờ đi đâu cũng có người nhắc mang áo khoác.'], [1, 'Tại anh hay quên mà.', 'laugh']] },
    { need: ['thuan', 'tuong'], lines: [[1, 'Tiền mừng cưới em ghi sổ hết rồi đó.'], [0, 'Giỏi quá, để sau này mình đi lại cho đủ.'], [1, 'Tháng sau có ba đám cưới bạn em luôn.', 'think']] },
    { need: ['thuan', 'tuong'], lines: [[0, 'Bữa nay em lựa giùm anh cái áo mới nha.'], [1, 'Áo xanh này hợp anh đó.'], [0, 'Vợ chọn là chuẩn rồi.', 'nod']] },
    { need: ['huy', 'an'], lines: [[1, 'Anh ơi, mình chụp ảnh cưới ở biển hay trên Đà Lạt?'], [0, 'Chỗ nào có em là đẹp hết.'], [1, 'Trả lời vậy là chưa được đâu nha!', 'laugh']] },
    { need: ['huy', 'an'], lines: [[0, 'Em chọn được váy cưới chưa?'], [1, 'Em đang phân vân giữa hai mẫu, mai anh đi coi với em nha.'], [0, 'Anh đi liền, xin nghỉ luôn cũng được.', 'nod']] },
    { need: ['huy', 'an'], lines: [[1, 'Danh sách khách mời bên anh nhiêu người rồi?'], [0, 'Chắc ba trăm, tính cả hội chơi bài ở đây nữa.'], [1, 'Vậy là phải đặt thêm mười bàn!', 'think']] },
    { need: ['huy', 'an'], lines: [[0, 'Nhẫn vừa tay em không?'], [1, 'Vừa lắm, em đeo hoài không muốn tháo.'], [0, 'Vậy là anh chọn đúng rồi.', 'laugh']] },
    { need: ['huy', 'an', 'lanh'], lines: [[2, 'Chừng nào đám cưới mời tụi chị nha!'], [1, 'Chắc chắn rồi chị, chị ngồi bàn đầu luôn.'], [0, 'Nhưng chị đừng mang bộ bài theo nha!', 'laugh']] },
    { need: ['huy', 'an'], lines: [[1, 'Mình ăn cưới món gì ngon đây anh?'], [0, 'Có lẩu thái với gà nướng là anh vui rồi.'], [1, 'Vậy thêm bánh kem ba tầng nữa nha.', 'nod']] },
    { need: ['huy', 'an'], lines: [[0, 'Cưới xong mình đi trăng mật ở Phú Quốc nha.'], [1, 'Dạ, em muốn coi hoàng hôn ở đó.'], [0, 'Anh đặt vé từ giờ luôn.']] },
    { need: ['huy', 'an', '@x'], lines: [[2, 'Nghe nói Huy cầu hôn thành công rồi hả?'], [1, 'Dạ, ảnh quỳ xuống giữa quán cà phê luôn.'], [0, 'Hồi hộp muốn xỉu luôn đó.', 'laugh']] },
    { need: ['hien', '@x'], lines: [[0, 'Ai có anh nào độc thân giới thiệu chị với.'], [1, 'Có ông anh họ em, hiền lắm chị.'], [0, 'Hiền với Hiền là hợp rồi, cho chị số nha!', 'laugh']] },
    { need: ['hien', 'tuong'], lines: [[0, 'Tường ơi, bí quyết lấy chồng là gì vậy?'], [1, 'Chị cứ vui vẻ, duyên tới là tới thôi.'], [0, 'Chị vui cả năm rồi mà duyên chưa tới nè.', 'sad']] },
    { need: ['hien', '@s'], lines: [[0, 'Ván này mà thắng là năm nay chị lấy chồng.'], [1, 'Vậy chị phải thắng thiệt lớn nha.'], [0, 'Thua thì để năm sau, hihi.', 'laugh']] },
    { need: ['hien', 'mai'], lines: [[1, 'Tết này về quê chắc bị hỏi chuyện chồng con quá.'], [0, 'Chị luyện sẵn câu trả lời rồi: đang chọn lọc kỹ.'], [1, 'Chọn lâu quá là hết hàng đó chị!', 'laugh']] },
    { need: ['hien', 'thuan'], lines: [[1, 'Chị Hiền ơi, đám cưới tui xong rồi, tới lượt chị đó.'], [0, 'Thầy kiếm giùm chị một người như thầy đi.'], [1, 'Để tui hỏi trong trường coi.', 'nod']] },
    { need: ['nhan', '@x'], lines: [[1, 'Mẹ Nhàn ơi, áo thun này còn size L không?'], [0, 'Còn con, để mẹ lấy trong kho cho.', 'nod'], [1, 'Bao nhiêu vậy mẹ?'], [0, 'Một trăm hai, lấy hai cái mẹ bớt còn hai trăm.']] },
    { need: ['nhan', '@x'], lines: [[0, 'Váy hoa này mới về hôm qua đó con.'], [1, 'Đẹp quá, cho con thử nha mẹ.'], [0, 'Phòng thử bên kia, chật thì mẹ đổi size.']] },
    { need: ['nhan', '@x'], lines: [[1, 'Mẹ ơi, con quét mã được không?'], [0, 'Được con, mã ở trên quầy đó.'], [1, 'Con chuyển rồi nha mẹ.'], [0, 'Mẹ nhận rồi, cảm ơn con nha!', 'wave']] },
    { need: ['nhan', '@x'], lines: [[1, 'Giày đá banh này có số 42 không mẹ?'], [0, 'Có, màu xanh với màu cam, con lựa đi.'], [1, 'Lấy đôi cam cho nổi bật!', 'laugh']] },
    { need: ['nhan', '@x'], lines: [[1, 'Mẹ Nhàn ơi, áo này giặt có phai màu không?'], [0, 'Vải cotton tốt lắm, giặt nước lạnh là bền.'], [1, 'Vậy con lấy hai cái.']] },
    { need: ['nhan', '@x'], lines: [[0, 'Áo khoác mùa lạnh về rồi nè, con coi thử đi.'], [1, 'Có màu đen không mẹ?'], [0, 'Có đen, xám với kem, mặc ấm lắm.']] },
    { need: ['nhan', 'lanh'], lines: [[0, 'Lành ơi, chơi xong nhớ phụ mẹ xếp đồ nha.'], [1, 'Dạ mẹ, ván này xong con xếp liền.'], [0, 'Đừng có ham chơi quá đó!', 'shake']] },
    { need: ['@s', '@t'], lines: [[0, 'Ván trước xui ghê, toàn quắc.'], [1, 'Ván này đổi vận nè, tin tui.'], [0, 'Tin thì tin, mà rút lá nào cũng run.', 'laugh']] },
    { need: ['@s', 'lanh'], lines: [[0, 'Chủ sòng chia bài đẹp chút đi mà.'], [1, 'Bài trời chia, chị đâu có chọn được.', 'laugh'], [0, 'Vậy em cầu trời vậy.']] },
    { need: ['@s', '@t'], lines: [[1, 'Bánh này ai mua vậy, ngon quá.'], [0, 'Tiệm đầu hẻm đó, mai mua thêm.'], [1, 'Mua nhiều nhiều nha, chơi tới khuya luôn.', 'eat']] },
    { need: ['@s', '@t', '@x'], lines: [[2, 'Mấy người chơi gì mà vui vậy?'], [0, 'Xì dách nè, vô chơi chung đi.'], [1, 'Tối đa năm chục thôi, chơi cho vui.', 'wave']] },
    { need: ['@s', '@t'], lines: [[0, 'Tuần sau đi đá banh không?'], [1, 'Đi chứ, sân cũ tối thứ bảy nha.'], [0, 'Mua giày mới ở đây luôn cho tiện.', 'nod']] },
    { need: ['@s', 'lanh'], lines: [[1, 'Ai thắng ván này bao trà sữa nha!'], [0, 'Chủ sòng thắng thì sao?'], [1, 'Thì chủ sòng bao, công bằng mà.', 'laugh']] },
    { need: ['@s', '@t'], lines: [[1, 'Nước hết rồi kìa, ai rót thêm đi.'], [0, 'Để tui, mà ván sau tui được chia trước nha.'], [1, 'Rót nước mà cũng đòi điều kiện!', 'laugh']] },
    { need: ['mai', '@x'], lines: [[0, 'Shop dạo này đông khách ghê.'], [1, 'Tại đồ đẹp mà giá mềm đó chị.'], [0, 'Chị cũng mới mua cái áo khoác ở đây.', 'nod']] },
    { need: ['mai', 'tuong'], lines: [[0, 'Tường ơi, ảnh cưới đăng lên chưa?'], [1, 'Chưa chị, chờ in xong em gửi cả nhà coi.'], [0, 'Nhớ gửi chị trước nha!', 'wave']] },
    { need: ['mai', '@s'], lines: [[1, 'Chị Mai vô chơi ván không?'], [0, 'Thôi chị coi thôi, chị chơi là thua liền.'], [1, 'Chơi vui mà chị, có năm chục à.', 'laugh']] },
    { need: ['@x', '@y'], lines: [[0, 'Cái váy đỏ trong tủ kính đẹp quá.'], [1, 'Mặc đi đám cưới là hợp luôn.'], [0, 'Đám cưới Huy với An nè!', 'laugh']] },
    { need: ['@x', '@y'], lines: [[1, 'Áo đá banh số mười kia nhìn ngầu ghê.'], [0, 'Mua đồng phục cho cả đội đi.'], [1, 'Để hỏi mẹ Nhàn có bớt giá không.', 'think']] },
    { need: ['@x', '@y'], lines: [[0, 'Ê, bé Ngọc đang ôn thi đó, nói nhỏ nhỏ thôi.'], [1, 'Ừ, lớp mười hai căng lắm.'], [0, 'Thi xong mình dẫn bé đi ăn mừng.', 'nod']] },
  ];
  const AN_REAL_HUY = ['Anh Huy cố lên, em ở đây nè!', 'Thắng ván này anh dẫn em đi ăn kem nha.', 'Mai mình đi coi váy cưới nha anh.', 'Anh nhớ uống nước nha, đừng mải chơi quá.', 'Nhẫn anh tặng em đẹp quá trời luôn.', 'Khách mời bên em chốt rồi đó anh.'];
  const bot = id => CH[id] && !io.isReal(id) && (G.extras.includes(id) || G.seats.some(s => s.id === id));
  const recent = [];
  function castFor(sc) {
    const used = [], pool = {
      x: () => G.extras.filter(id => bot(id) && !CH[id].staff && !CH[id].guest && !used.includes(id)),
      s: () => G.seats.filter(s => s.i !== DS && bot(s.id) && !used.includes(s.id)).map(s => s.id) };
    for (const n of sc.need) {
      let id = null;
      if (n[0] === '@') { const c = n === '@x' || n === '@y' ? pool.x() : pool.s(); if (!c.length) return null; id = pick(c); }
      else { if (!bot(n) || used.includes(n)) return null; id = n; }
      used.push(id);
    }
    return used;
  }
  async function runScript() {
    const ok = SCRIPTS.map((sc, i) => [sc, i]).filter(([sc, i]) => !recent.includes(i)).map(([sc, i]) => [sc, i, castFor(sc)]).filter(x => x[2]);
    if (io.isReal('huy') && bot('an') && Math.random() < 0.5) { say('an', pick(AN_REAL_HUY), 3000); actE('an', Math.random() < 0.5 ? 'wave' : 'laugh', 1); return; }
    if (!ok.length) return;
    const [sc, i, cast] = pick(ok); recent.push(i); if (recent.length > 14) recent.shift();
    for (const [who, text, act] of sc.lines) {
      if (!alive || !G) return; const id = cast[who]; if (!bot(id)) return;
      const ms = Math.min(4200, 1800 + text.length * 45); say(id, text, ms); if (act) actE(id, act, 1);
      await sleep(ms + 450);
    }
  }
  async function ambient() {
    await sleep(6000);
    while (alive) {
      if (!G) { await sleep(2000); continue; }
      try { await runScript(); } catch (e) {}
      const gap = 15000 + Math.random() * 15000, t0 = Date.now();
      // giữa hai câu chuyện thỉnh thoảng có người ăn bánh, uống nước
      await sleep(gap * (0.35 + Math.random() * 0.3)); if (!alive || !G) return;
      const botsS = G.seats.filter(s => !io.isReal(s.id) && s.i !== DS);
      if (botsS.length && Math.random() < 0.5) { const s = pick(botsS), k = Math.random() < 0.5 ? 'eat' : 'drink'; actE(s.id, k, 1); }
      await sleep(Math.max(0, gap - (Date.now() - t0)));
    }
  }

  /* ---------- Khang ghẹo Quỳnh mỗi 15 giây, Quỳnh cáu ---------- */
  const KQ = [
    'Quỳnh béo ơi, ăn bánh ít thôi kẻo sập sàn!',
    'Quỳnh còn nhắn tin với người cũ không đó?',
    'Ê Quỳnh béo, nay lên ký nữa hả?',
    'Hôm qua thấy Quỳnh online khuya, nhắn người cũ hả?',
    'Quỳnh có biết mùa thu không? Thu người cưỡng, thương người cũ.',
    'Quỳnh béo mà đánh bài cũng béo tiền ghê ta.',
    'Người cũ của Quỳnh dạo này sao rồi, kể nghe coi?',
    'Muốn một cái áo cũ thành mới thì sao? Thì đi date với anh mới!',
  ];
  const KQ_DATE = ['Tuần này Quỳnh đi date mấy anh rồi?', 'Quỳnh ơi, lịch hẹn hò kín tới tháng sau chưa?', 'Nghe nói Quỳnh đi date anh thứ năm rồi hả?', 'Quỳnh có cần anh làm thư ký xếp lịch hẹn không?', 'Anh nào cũng khen Quỳnh, Quỳnh chọn ai đây?', 'Quỳnh đi date nhiều quá, mấy anh xếp hàng dài luôn.'];
  const QK = ['Im đi Khang!!!!', 'Khang im ngay!!!', 'Nói nữa là ăn dép nha Khang!', 'Không vui đâu nha Khang!!!', 'Mắc mệt ghê, im đi!!!', 'Khang nói thêm câu nữa thử coi!!!', 'Trời ơi, im đi mà!!!'];
  const here = id => CH[id] && G && (G.extras.includes(id) || G.seats.some(s => s.id === id));
  let kqGen = 0;
  async function khangLoop() {
    const my = ++kqGen; let k = 0, lastQ = -1;
    await sleep(20000);
    while (alive && my === kqGen) {
      if (G && here('khang') && here('quynh') && !io.isReal('khang')) {
        const line = k < KQ.length ? KQ[k] : pick(KQ_DATE.filter((_, i) => i !== lastQ)); if (k >= KQ.length) lastQ = KQ_DATE.indexOf(line);
        k++; say('khang', line, 3200); actE('khang', 'laugh', 1);
        if (!io.isReal('quynh')) { await sleep(2400); if (!alive) return; say('quynh', Math.random() < 0.45 ? 'Im đi Khang!!!!' : pick(QK), 2600); actE('quynh', 'shake', 1); }
      }
      await sleep(15000);
    }
  }
  /* ---------- anh Trung hỏi vợ Lành một lần sau phút đầu ---------- */
  let trungAsked = false;
  async function trungOnce() {
    await sleep(62000);
    if (!alive || trungAsked || !G || !here('trung') || io.isReal('trung')) return;
    trungAsked = true; say('trung', 'Nay em tính nấu món gì cho anh ăn đây em yêu?', 3400); actE('trung', 'wave', 1);
    if (!io.isReal(DEALER)) { await sleep(3000); if (!alive) return; say(DEALER, 'Canh chua cá lóc với thịt kho trứng nha anh yêu, chơi xong về ăn!', 3600); actE(DEALER, 'laugh', 1); }
  }
  return { start, stop, intent, realsChanged, get running() { return alive; } };
}
