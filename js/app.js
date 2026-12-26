const $ = id => document.getElementById(id);
const CHARS = [
  // av: mẫu người trong people/, top + tint: màu áo và độ nhuộm (0 giữ nguyên áo gốc)
  { id: 'chien', name: 'Chiến', g: 'm', av: 'm10', top: '#b3202f', tint: 0 },
  { id: 'lanh', name: 'Lành', g: 'f', av: 'f05', top: '#f28cb8', tint: 0.75 },
  { id: 'trung', name: 'anh Trung', g: 'm', av: 'm08', top: '#6f8fc4', tint: 0 },
  { id: 'huy', name: 'Huy', g: 'm', av: 'm01', top: '#e8925a', tint: 0.9 },
  { id: 'khang', name: 'Khang', g: 'm', av: 'm20', top: '#1f8a7d', tint: 0.85 },
  { id: 'quynh', name: 'Quỳnh', g: 'f', av: 'f08', top: '#9a8be0', tint: 0.85 },
  { id: 'cam', name: 'Cầm', g: 'f', av: 'f08', top: '#eab53a', tint: 0.9 },
  { id: 'my', name: 'Mỹ', g: 'f', av: 'f12', top: '#4b83dc', tint: 0.9 },
  { id: 'tuyen', name: 'Tuyền', g: 'f', av: 'f14', top: '#f3efe6', tint: 0 },
  { id: 'hien', name: 'chị Hiền', g: 'f', av: 'f14', top: '#a8683f', tint: 0.85 },
  { id: 'nhan', name: 'mẹ Nhàn', staff: 1, g: 'f', av: 'f05', top: '#93344f', tint: 0.9, pic: 1 },
  { id: 'thuan', name: 'thầy Thuận', g: 'm', av: 'm07', top: '#1f3b5c', tint: 0, pic: 1 },
  { id: 'tuong', name: 'chị Tường', g: 'f', av: 'f12', top: '#d98592', tint: 0.9, pic: 1 },
  { id: 'mai', name: 'chị Mai', g: 'f', av: 'f08', top: '#4c9a74', tint: 0.9, pic: 1 },
  { id: 'an', name: 'An', g: 'f', av: 'f14', top: '#f2b3c4', tint: 0.85, pic: 1 },
  // chỗ cho khách tự nhập tên (không có ảnh mặt, chỉ hiện khi có người thật giữ)
  { id: 'km1', name: 'Khách', guest: 1, g: 'm', av: 'm08', top: '#76894a', tint: 0.85 },
  { id: 'km2', name: 'Khách', guest: 1, g: 'm', av: 'm20', top: '#7a2e3a', tint: 0.85 },
  { id: 'kf1', name: 'Khách', guest: 1, g: 'f', av: 'f03', top: '#2e8b8b', tint: 0.85 },
  { id: 'kf2', name: 'Khách', guest: 1, g: 'f', av: 'f14', top: '#c0587e', tint: 0.85 },
];
const CH = Object.fromEntries(CHARS.map(c => [c.id, c]));
const IMG = {};
for (const c of CHARS) if (FACES3D[c.id]) { const im = new Image(); im.src = FACES3D[c.id]; IMG[c.id] = im; }
const START = 1000000, DEALER = 'lanh';
let NSEAT = 6, DS = 3, PSEATS = [0, 1, 2, 4, 5]; // số chỗ ngồi đổi theo số người, chủ sòng ngồi ở giữa danh sách
function setSeats(n) { NSEAT = n; DS = n >> 1; PSEATS = []; for (let i = 0; i < n; i++) if (i !== DS) PSEATS.push(i); }
const fmt = n => (n < 0 ? '-' : '') + Math.abs(Math.round(n)).toLocaleString('vi-VN') + 'đ';
const fmtk = n => Math.round(n / 1000).toLocaleString('vi-VN') + 'k';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const pick = a => a[(Math.random() * a.length) | 0];
const nameOf = id => CH[id] ? CH[id].name : 'Khách';
const cleanName = t => String(t || '').replace(/[<>&"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
function syncGuests() { // tên khách lấy từ người đang giữ chỗ khách đó
  const cl = NET.claims();
  for (const c of CHARS) if (c.guest) { const o = cl[c.id]; c.name = o ? (cleanName(o.p.presence.gname) || 'Khách') : 'Khách'; }
}

/* ---------- âm thanh nhỏ ---------- */
let AC = null, soundOn = true;
function beep(f = 600, d = 0.05, type = 'triangle', v = 0.06) {
  if (!soundOn) return; try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, AC.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + d); o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + d + 0.02); } catch (e) {}
}
const SND = { card: () => beep(1800 + Math.random() * 400, 0.04, 'square', 0.025), coin: () => { beep(1320, 0.08, 'sine', 0.05); setTimeout(() => beep(1760, 0.12, 'sine', 0.05), 70); }, bad: () => beep(220, 0.25, 'sawtooth', 0.04), msg: () => beep(990, 0.06, 'sine', 0.035) };

/* ---------- lưu ví (máy chủ phòng lưu) ---------- */
const cap = name => { try { return window.claude && window.claude.use ? window.claude.use(name) : Promise.resolve(null); } catch (e) { return Promise.resolve(null); } };
const withTimeout = (p, ms) => Promise.race([p, sleep(ms).then(() => null)]).catch(() => null);
let DB = null, CAN_WRITE = false;
cap('db').then(d => { DB = d; }).catch(() => {});
cap('user').then(async u => { if (!u) return; try { CAN_WRITE = !!(await u.canEdit()); if (CAN_WRITE) NET.set({ w: 1 }); } catch (e) {} }).catch(() => {});
async function loadWallets() {
  let w = null; try { w = JSON.parse(localStorage.getItem('xd_w2') || 'null'); } catch (e) {}
  const db = DB || await withTimeout(cap('db'), 2500);
  if (db) { const snap = await withTimeout(db.doc('xd/wallets').get(), 2500); if (snap && snap.exists && snap.data().w) w = snap.data().w; }
  return w;
}
function saveWallets(w) {
  try { localStorage.setItem('xd_w2', JSON.stringify(w)); } catch (e) {}
  if (DB && CAN_WRITE) DB.doc('xd/wallets').set({ w, at: Date.now() }).catch(() => {});
}

/* ---------- mạng: ai đang ở trong phòng, ai giữ nhân vật nào, ai làm máy chủ ---------- */
const APP = 'xd2';
const NET = (() => {
  const me = { app: APP, since: Date.now(), hb: 0, ac: 0, char: null, ct: 0, acts: [], st: null, w: 0, pos: null };
  let room = null, seq = 0, lastInput = Date.now(), myHbAt = Date.now(), myAcAt = Date.now();
  const seen = {}, subs = [];
  const localPeer = () => ({ peer: 'local', isMe: true, sameTab: true, kind: 'viewer', presence: me, updatedAt: Date.now() });
  function peers() { const ps = room ? room.peers() : []; return ps.length ? ps : [localPeer()]; }
  function notify() { for (const f of subs) { try { f(); } catch (e) { console.error(e); } } }
  const bytes = o => unescape(encodeURIComponent(JSON.stringify(o))).length;
  function fit(patch) { // phòng chỉ nhận tối đa 4 KiB cho cả gói của mỗi người: cắt bớt chat, sự kiện cũ cho vừa
    if (me.acts && me.acts.length > 4) { me.acts = me.acts.slice(-4); if ('acts' in patch) patch.acts = me.acts; }
    let st = me.st;
    if (st && bytes(me) > 3800) {
      st = { ...st, ch: (st.ch || []).slice(), ev: (st.ev || []).slice() };
      while (bytes({ ...me, st }) > 3800 && st.ch.length) st.ch.shift();
      while (bytes({ ...me, st }) > 3800 && st.ev.length > 2) st.ev.shift();
      me.st = st; patch.st = st;
    }
    while (bytes(me) > 3900 && me.acts && me.acts.length > 1) { me.acts = me.acts.slice(1); patch.acts = me.acts; }
    return patch;
  }
  function set(patch) {
    for (const k in patch) { if (patch[k] === null) me[k] = null; else me[k] = patch[k]; }
    fit(patch);
    if (room) room.presence(patch).catch(e => console.warn('presence', e && e.code, e && e.message));
    notify();
  }
  function track() {
    const now = Date.now();
    for (const p of peers()) {
      const pr = p.presence || {}; if (pr.app !== APP) continue;
      let r = seen[p.peer]; if (!r) r = seen[p.peer] = { hb: pr.hb, ac: pr.ac, hbAt: now, acAt: now };
      if (pr.hb !== r.hb) { r.hb = pr.hb; r.hbAt = now; }
      if (pr.ac !== r.ac) { r.ac = pr.ac; r.acAt = now; }
    }
  }
  const mine = p => p.isMe && p.sameTab;
  const alive = p => (p.presence || {}).app === APP && (mine(p) || Date.now() - (seen[p.peer]?.hbAt || 0) < 150000);
  const activeChar = p => { const pr = p.presence || {}; if (!pr.char) return false; return mine(p) ? Date.now() - lastInput < 300000 : Date.now() - (seen[p.peer]?.acAt || 0) < 330000; };
  function claims() { // nhân vật -> người giữ (ai chọn trước thì giữ)
    const out = {};
    for (const p of peers()) {
      if (!alive(p) || !activeChar(p)) continue; const c = p.presence.char, ct = p.presence.ct || 0;
      const cur = out[c]; if (!cur || ct < cur.ct || (ct === cur.ct && p.peer < cur.peer)) out[c] = { peer: p.peer, ct, p };
    }
    return out;
  }
  function host() {
    const cand = peers().filter(alive);
    cand.sort((a, b) => ((b.presence.w || 0) - (a.presence.w || 0)) || ((a.presence.since || 0) - (b.presence.since || 0)) || (a.peer < b.peer ? -1 : 1));
    return cand[0] || null;
  }
  function act(kind, arg) { seq++; me.acts = [...(me.acts || []).slice(-5), [seq, kind, arg]]; set({ acts: me.acts }); }
  function poke() { lastInput = Date.now(); }
  setInterval(() => { // nhịp tim: còn mở trang và còn đang chơi
    me.hb = (me.hb || 0) + 1; const patch = { hb: me.hb };
    if (Date.now() - lastInput < 300000 && !document.hidden) { me.ac = (me.ac || 0) + 1; patch.ac = me.ac; }
    if (room) room.presence(patch).catch(() => {});
    track(); notify();
  }, 20000);
  setInterval(() => { track(); notify(); }, 2000);
  let roomState = 'wait'; // wait | ok | none
  cap('room').then(r => {
    if (!r) { roomState = 'none'; notify(); return; } room = r; roomState = 'ok';
    r.presence(fit({ ...me })).catch(e => console.warn('presence', e && e.code));
    r.onPeers(() => { track(); notify(); }, e => { room = null; roomState = 'none'; console.warn('room', e && e.code); notify(); });
    track(); notify();
  }).catch(() => { roomState = 'none'; notify(); });
  return { set, peers, claims, host, act, poke, sub: f => subs.push(f), mine, alive, get me() { return me; }, get room() { return room; }, get roomState() { return roomState; }, get idleMs() { return Date.now() - lastInput; } };
})();

/* ---------- máy chủ phòng chạy luật ---------- */
let ENG = null, lastSt = null;
const lastSeq = {};
function realIds() { return Object.entries(NET.claims()).sort((a, b) => a[1].ct - b[1].ct).map(([c]) => c); }
function hostTick() {
  syncGuests();
  const h = NET.host(), iAmHost = h && NET.mine(h);
  if (iAmHost && !ENG) {
    for (const p of NET.peers()) { const a = (p.presence || {}).acts || []; lastSeq[p.peer] = a.length ? a[a.length - 1][0] : 0; }
    ENG = makeEngine(CHARS, CH, { publish: st => NET.set({ st }), isReal: id => !!NET.claims()[id], realIds, saveWallets });
    const prev = lastSt; loadWallets().then(w => { if (ENG) ENG.start(prev, w); });
  } else if (!iAmHost && ENG) { ENG.stop(); ENG = null; NET.set({ st: null }); }
  if (!ENG || !ENG.running) return;
  const cl = NET.claims();
  const key = Object.keys(cl).sort().join(); if (key !== hostTick.key) { hostTick.key = key; ENG.realsChanged(); }
  for (const p of NET.peers()) {
    if (!NET.alive(p)) continue; const pr = p.presence; const acts = pr.acts || [];
    if (!(p.peer in lastSeq)) { lastSeq[p.peer] = acts.length ? acts[acts.length - 1][0] : 0; continue; }
    const owner = pr.char && cl[pr.char] && cl[pr.char].peer === p.peer ? pr.char : '';
    for (const a of acts) { if (a[0] <= lastSeq[p.peer]) continue; lastSeq[p.peer] = a[0]; if (owner || a[1] === 'chat') ENG.intent(owner, a); }
  }
}

/* ---------- màn chọn nhân vật ---------- */
let V = { me: null, watch: false, inGame: false };
const NO_ROOM = window.__TXT_NO_ROOM || 'Trang này chưa vào được phòng chơi chung, nên bạn chỉ chơi với máy. Để chơi cùng nhau, người tạo game mời bạn bằng email trong nút Share (quyền Commenter trở lên), rồi bạn mở game bằng đường link được mời và đăng nhập Claude.';
function renderSelect() {
  const cl = NET.claims(), n = NET.peers().filter(NET.alive).length;
  $('lobby').textContent = NET.room ? (n > 1 ? `Đang có ${n} người mở game này.` : 'Chưa có ai khác trong phòng, bạn sẽ chơi với máy trước.') : NET.roomState === 'none' ? NO_ROOM : 'Đang kết nối phòng chơi...';
  $('lobby').classList.toggle('warn', NET.roomState === 'none');
  const html = CHARS.filter(c => !c.guest).map(c => { const o = cl[c.id], taken = o && !NET.mine(o.p); return `<button class="pick" data-id="${c.id}" ${taken ? 'disabled' : ''}>${taken ? '<span class="dot g"></span>' : ''}<img src="${FACES[c.id] || avatarOf(c)}" alt=""><b>${c.name}</b><em>${taken ? 'Đang có người chơi' : c.id === DEALER ? 'Làm chủ sòng' : c.staff ? 'Bán hàng, tính tiền' : ''}</em></button>`; }).join('');
  if (html !== renderSelect.last) { $('grid').innerHTML = html; renderSelect.last = html; }
}
$('grid').addEventListener('click', e => { const b = e.target.closest('.pick'); if (b && !b.disabled) choose(b.dataset.id); });
$('watchBtn').onclick = () => choose(null);
function avatarOf(c) { // chưa có ảnh mặt: dùng ảnh chụp nhân vật 3D, không có nữa thì vòng tròn màu áo với chữ cái đầu của tên
  if (c.pic) return `people/${c.id}.jpg`;
  const w = c.name.split(' '), ch = (w[w.length - 1] || '?')[0].toUpperCase();
  return 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${c.top}"/><circle cx="32" cy="32" r="22" fill="#ffffff2e"/><text x="32" y="42" font-family="sans-serif" font-size="28" font-weight="700" text-anchor="middle" fill="#fff">${ch}</text></svg>`);
}
const GUEST_IMG = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#3a2a33"/><circle cx="32" cy="25" r="12" fill="#d9a07a"/><path d="M10 62c2-14 11-20 22-20s20 6 22 20z" fill="#8a6f80"/></svg>');
$('guestForm').addEventListener('submit', e => e.preventDefault());
$('guestForm').addEventListener('click', e => {
  const b = e.target.closest('button[data-g]'); if (!b) return;
  const nm = cleanName($('guestName').value);
  if (!nm) { $('guestMsg').textContent = 'Bạn nhập tên trước nhé.'; $('guestName').focus(); return; }
  if (CHARS.some(c => !c.guest && c.name.toLowerCase() === nm.toLowerCase())) { $('guestMsg').textContent = `Có ${nm} ở trên rồi, bạn bấm vào ảnh đó nhé.`; return; }
  const cl = NET.claims(), slot = CHARS.find(c => c.guest && c.g === b.dataset.g && (!cl[c.id] || NET.mine(cl[c.id].p)));
  if (!slot) { $('guestMsg').textContent = 'Chỗ cho khách đang kín, bạn đợi chút hoặc chọn bên còn lại nhé.'; return; }
  $('guestMsg').textContent = ''; try { localStorage.setItem('xd_gname', nm); } catch (e2) {}
  choose(slot.id, nm);
});
try { const g = localStorage.getItem('xd_gname'); if (g) $('guestName').value = g; } catch (e) {}
// biển hiệu và mặt lá bài vẽ chữ lên canvas một lần duy nhất, nên phải có phông trước khi dựng cảnh (chờ tối đa 2,5 giây)
const FONTS = document.fonts ? Promise.race([Promise.all(['800 60px "Baloo 2"', '600 50px "Be Vietnam Pro"', '700 50px "Be Vietnam Pro"'].map(f => document.fonts.load(f, 'Aạầđ'))).catch(() => {}), sleep(2500)]) : Promise.resolve();
async function choose(id, gname) {
  NET.poke();
  if (id) {
    NET.set({ char: id, ct: Date.now(), ac: (NET.me.ac || 0) + 1, gname: gname || null });
    await sleep(1200);
    const o = NET.claims()[id];
    if (!o || !NET.mine(o.p)) { NET.set({ char: null }); toastSel(`Bạn khác vừa chọn ${nameOf(id)} rồi, chọn người khác nhé.`); return; }
  } else NET.set({ char: null });
  await FONTS;
  V = { me: id, watch: !id, inGame: true, castKey: '', st: null, shown: [0, 0, 0, 0, 0, 0], rev: [], round: -1, lastEv: -1, lastCh: -1, q: Promise.resolve(), seen: [], introDone: false, pending: 0, puppetOn: {} };
  $('select').classList.add('hide'); $('game').classList.remove('hide'); $('away').classList.remove('on');
  ensureScene();
  syncGuests();
  $('hudImg').src = id && FACES[id] ? FACES[id] : id && CH[id] && !CH[id].guest ? avatarOf(CH[id]) : GUEST_IMG; $('hud').style.display = id ? '' : 'none'; $('hudName').textContent = id ? nameOf(id) : '';
  $('chatLog').innerHTML = '';
  onNet();
}
function toastSel(t) { $('lobby').textContent = t; }
$('back').onclick = () => leaveGame('');
$('awayBtn').onclick = () => leaveGame('');
function leaveGame(msg) {
  if (!V.inGame && !V.me) return; V.inGame = false; V.me = null; // đánh dấu đã rời trước khi báo phòng, nếu không onNet gọi lại hàm này mãi
  NET.set({ char: null, pos: null });
  $('game').classList.add('hide'); $('select').classList.remove('hide'); renderSelect.last = ''; renderSelect(); if (msg) toastSel(msg);
}

/* ---------- cảnh ---------- */
function webglOK() { try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; } }
let S = null;
function ensureScene() {
  if (S) return;
  if (window.THREE && webglOK()) { try { S = makeScene3D($('c3'), $('stage'), CH, IMG); return; } catch (e) { console.warn('3D lỗi, chuyển sang 2D', e); } }
  $('c3').classList.add('hide'); $('c2').classList.remove('hide');
  S = makeScene2D($('c2'), $('stage'), CH, IMG);
}

/* ---------- lời thoại, nhãn tên ---------- */
const bubbles = {};
function say(id, text, ms = 2600) {
  if (!id) return;
  let el = bubbles[id]?.el; if (!el) { el = document.createElement('div'); el.className = 'bub'; $('bubbles').appendChild(el); }
  el.textContent = text; el.classList.toggle('me', id === V.me && !S?.walking); if (S && S.talk) S.talk(id, Math.min(ms || 2600, 500 + text.length * 65));
  el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  clearTimeout(bubbles[id]?.to); bubbles[id] = { el, w: el.offsetWidth, h: el.offsetHeight, to: setTimeout(() => { el.remove(); delete bubbles[id]; }, ms || 2600) };
}
let toastTo;
function toast(text, cls = '', ms = 3600) { const t = $('toast'); t.textContent = text; t.className = 'toast on ' + cls; clearTimeout(toastTo); toastTo = setTimeout(() => t.className = 'toast', ms); }
const tagEls = {};
document.addEventListener('click', () => { for (const k in tagEls) tagEls[k].classList.remove('open'); });
function updateTags() {
  const st = V.st; if (!st) return;
  const cl = NET.claims(), all = [...st.s.map(x => x[0]), ...st.x];
  for (const id in tagEls) if (!all.includes(id) || id === V.me) { tagEls[id].remove(); delete tagEls[id]; }
  for (const id of all) {
    if (id === V.me) continue;
    let el = tagEls[id]; if (!el) { el = tagEls[id] = document.createElement('div'); el.className = 'tag'; el.addEventListener('click', e => { e.stopPropagation(); const on = !el.classList.contains('open'); for (const k in tagEls) tagEls[k].classList.remove('open'); el.classList.toggle('open', on); }); $('tags').appendChild(el); }
    const si = st.s.findIndex(x => x[0] === id), w = st.w[CHARS.findIndex(c => c.id === id)] * 1000;
    let info;
    if (si >= 0) { const x = st.s[si]; info = `${fmt(w)}${x[1] && !(x[3] & 16) ? ` · cược ${fmtk(x[1])}` : ''}${x[4] ? ` · <span class="st">${esc(x[4])}</span>` : ''}`; }
    else info = 'đang xem đồ';
    const html = `<b><span class="dot ${cl[id] ? 'g' : 'r'}"></span>${nameOf(id)}</b><i>${id === DEALER ? 'Chủ sòng · ' : ''}${info}</i>`; // trên đầu chỉ có tên và chấm, bấm hoặc rê chuột mới hiện chi tiết
    if (el.dataset.h !== html) { el.innerHTML = html; el.dataset.h = html; }
    el.classList.toggle('extra', si < 0);
  }
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function placeOverlays() {
  if (!S) return;
  const fb0 = S.faceBox, hideAll = S.introOn, sw = S.w / 100, sh = S.h / 100;
  const put = (el, x, y) => { const v = (x * sw).toFixed(1) + 'px ' + (y * sh).toFixed(1) + 'px'; if (el._at !== v) { el._at = v; el.style.translate = v; } }, vis = (el, on) => { if (el._on !== on) { el._on = on; el.style.display = on ? '' : 'none'; } }; // dời bằng translate, không bắt trình duyệt dàn trang lại
  for (const id in tagEls) { const p = S.headScreen(id), el = tagEls[id]; if (hideAll || !p || p.x < -5 || p.x > 105 || p.y < 0 || (fb0 && p.x > fb0.x - 6 && p.x < fb0.x + fb0.w + 6 && p.y > fb0.y - 2 && p.y < fb0.y + fb0.h + 4)) { vis(el, false); continue; } vis(el, true); put(el, p.x, p.y); }
  for (const id in bubbles) { const el = bubbles[id].el; const isMe = id === V.me && !S.walking; el.classList.toggle('me', isMe); if (isMe) { vis(el, true); if (el._at) { el._at = ''; el.style.translate = ''; } continue; } const p = S.headScreen(id); if (!p) { vis(el, false); continue; } vis(el, true); const hw = (bubbles[id].w / 2 + 8) / sw, top = (bubbles[id].h + 30 + (innerWidth > 760 ? 84 : 128)) / sh; put(el, Math.max(hw, Math.min(100 - hw, p.x)), Math.max(top, p.y)); } // không lọt ra ngoài mép, không đè dòng trạng thái
  const fc = $('fcam');
  if (fb0) { fc.classList.remove('hide'); const k = [fb0.id, fb0.x, fb0.y, fb0.w, fb0.h].join(); if (fc._k !== k) { fc._k = k; Object.assign(fc.style, { left: fb0.x + '%', top: fb0.y + '%', width: fb0.w + '%', height: fb0.h + '%' }); fc.firstChild.textContent = nameOf(fb0.id); } }
  else fc.classList.add('hide');
}

/* ---------- vẽ theo trạng thái máy chủ gửi ---------- */
const decodeSeats = st => st.s.map(x => ({ id: x[0], bet: x[1], cards: XDN.dec(x[2]), f: x[3], note: x[4], m: x[5] }));
let mySeat = -1;
const loc = i => mySeat >= 0 ? (i - mySeat + NSEAT) % NSEAT : i;
const Q = fn => { V.q = V.q.then(fn).catch(e => console.error(e)); return V.q; };
function applyState(st) {
  const fresh = !V.st || V.st.g !== st.g;
  V.offset = Date.now() - st.now;
  const seats = decodeSeats(st);
  if (seats.length !== NSEAT) setSeats(seats.length);
  mySeat = V.me ? seats.findIndex(s => s.id === V.me) : -1;
  const key = seats.map(s => s.id).join() + '|' + st.x.join() + '|' + mySeat;
  let instant = false;
  if (key !== V.castKey) {
    V.castKey = key; instant = true;
    const L = []; seats.forEach((s, i) => { L[loc(i)] = s.id; });
    S.setCast(L, st.x, V.me); S.setDealerSeat(loc(DS)); V.nearKey = null;
    V.shown = new Array(16).fill(0); V.rev = []; V.q = Promise.resolve(); V.round = st.r; V.puppetOn = {};
    if (!V.introDone) { V.introDone = true; const greet = V.me ? pick([`Ơ ${nameOf(V.me)} tới rồi! Ngồi xuống đây chơi vài ván đi.`, `${nameOf(V.me)} vô đây, chỗ trống chờ nãy giờ nè!`, `Vào đi ${nameOf(V.me)}, bánh với nước có sẵn trên mâm.`]) : 'Vào xem thì cứ tự nhiên nha!'; const run = () => { $('stage').classList.remove('loading'); if (!V.inGame) return; $('skip').classList.toggle('on', mySeat >= 0); S.playIntro(V.me, DEALER, () => { if (V.me !== DEALER) say(DEALER, greet, 3200); }).then(() => $('skip').classList.remove('on')); }; if (S.humansReady) { $('stage').classList.add('loading'); S.humansReady.then(() => Promise.race([S.sceneReady, sleep(8000)])).then(run); } else run(); }
  }
  if (fresh) { V.lastEv = st.ev.length ? st.ev[st.ev.length - 1][0] : 0; V.lastCh = st.ch.length ? st.ch[st.ch.length - 1][0] - Math.min(6, st.ch.length) : 0; }
  if (st.r !== V.round) { V.round = st.r; V.shown = new Array(16).fill(0); V.rev = []; V.seen = []; V.pending = 0; $('betIn').value = 0; Q(() => S.clearCards()); Q(() => { for (let i = 0; i < 16; i++) S.setBet(i, 0, true); S.refillCakes(); }); }
  // bài
  seats.forEach((s, i) => {
    const want = s.cards.length, li = loc(i), revealed = !!(s.f & 2);
    if (want > V.shown[i]) { const from = V.shown[i]; V.shown[i] = want; for (let k = from; k < want; k++) { const c = s.cards[k], up = i === mySeat || revealed; Q(() => S.dealCard(li, c, up, instant)); } }
    if (revealed && !V.rev[i]) { V.rev[i] = true; if (i !== mySeat) { Q(() => S.revealSeat(li)); for (const c of s.cards) V.seen.push(c); } }
  });
  // sự kiện
  for (const e of st.ev) if (e[0] > V.lastEv) { V.lastEv = e[0]; handleEv(e, seats); }
  // tiền cược trên sàn
  seats.forEach((s, i) => { if (s.f & 16) return; if (i === mySeat && st.ph === 'bet' && !s.bet) return; const li = loc(i), b = s.bet; Q(() => S.setBet(li, b, instant)); });
  // chat
  for (const c of st.ch) if (c[0] > V.lastCh) { V.lastCh = c[0]; addChat(c[1], c[2]); }
  V.st = st; V.seats = seats;
  S.setTurn((st.ph === 'turn' || st.ph === 'dealer') && st.tu >= 0 ? loc(st.tu) : -1);
  updateTags(); renderUI();
}
function handleEv(e, seats) {
  const [, k, a, b, c, d] = e;
  if (k === 's') say(a, b, c || 2600);
  else if (k === 'a') S.act(a, b, !!c);
  else if (k === 'f') S.focusOn(a, b);
  else if (k === 't') { if (a === V.me || a === '*') toast(b, c || ''); }
  else if (k === 'bb') { const li = loc(a); Q(() => S.betBack(li)); if (a === mySeat) { V.pending = 0; $('betIn').value = 0; } }
  else if (k === 'pay') { const li = loc(a); Q(() => S.payout(li, b, c)); }
  else if (k === 'snd') { (SND[a] || (() => {}))(); }
  else if (k === 'pk') { if (a === V.me) { const cs = XDN.dec(c); V.seen.push(...cs); showPeek(b, cs); } }
  else if (k === 'q') { if (b === V.me) askMe(a); }
}
function showPeek(seat, cs) {
  const id = V.seats[seat]?.id;
  $('peekTitle').textContent = `Bài của ${nameOf(id)}`; $('peekRow').innerHTML = '';
  $('peekCards').innerHTML = cs.map(c => `<div class="pc ${XD.red(c) ? 'r' : ''}" style="width:9cqw"><span>${c.r}<i>${c.s}</i></span><em>${c.s}</em><span class="br">${c.r}<i>${c.s}</i></span></div>`).join('') + `<div style="align-self:center;font-weight:700">${XD.label(cs, seat === DS)}</div>`;
  $('peekPop').classList.add('on'); S.peekSeat(loc(seat), 2600).then(closePeek); renderHand();
}
let askFrom = null, askTo = 0;
function askMe(from) { askFrom = from; $('askTxt').textContent = `${nameOf(from)} xin xem bài bạn:`; $('gAsk').classList.remove('hide'); clearTimeout(askTo); askTo = setTimeout(() => answerAsk(false), 10000); }
function answerAsk(yes) { if (!askFrom) return; clearTimeout(askTo); $('gAsk').classList.add('hide'); NET.act('ans', [askFrom, yes]); say(V.me, yes ? 'Nè, xem đi.' : 'Bí mật nha!', 1400); askFrom = null; }
function addChat(id, text) {
  const d = document.createElement('div'); const b = document.createElement('b'); b.textContent = nameOf(id) + ':'; d.append(b, document.createTextNode(' ' + text));
  const log = $('chatLog'); log.appendChild(d); while (log.children.length > 60) log.firstChild.remove(); log.scrollTop = log.scrollHeight;
  if (id) say(id, text, 4200); if (id !== V.me) SND.msg();
  if (!$('chat').classList.contains('on')) { $('chatNew').textContent = ++unread; $('chatNew').classList.remove('hide'); }
}

/* ---------- thanh điều khiển ---------- */
function mySeatData() { return mySeat >= 0 ? V.seats[mySeat] : null; }
function myTurn() { const st = V.st; if (!st || mySeat < 0) return false; return (st.ph === 'turn' && st.tu === mySeat) || (st.ph === 'dealer' && st.tu === DS && mySeat === DS); }
function renderUI() {
  const st = V.st; if (!st) { $('waitTxt').textContent = 'Đang vào phòng...'; return; }
  const me = mySeatData(), inRound = ['deal', 'others', 'turn', 'dealer'].includes(st.ph);
  const canBet = me && st.ph === 'bet' && PSEATS.includes(mySeat) && !me.bet && !(me.f & 32);
  $('gBet').classList.toggle('hide', !canBet);
  $('gTurn').classList.toggle('hide', !myTurn());
  if (myTurn()) { const t = XD.total(me.cards); $('stand').firstChild.textContent = t < (mySeat === DS ? 15 : 16) ? 'Dằn (non)' : 'Dằn'; $('draw').disabled = me.cards.length >= 5; }
  const tuId = st.tu >= 0 ? V.seats[st.tu]?.id : null;
  let w = '';
  if (!me && V.me) w = 'Sòng đã đủ người, bạn đứng xem và chờ có chỗ trống ở ván sau.';
  else if (st.ph === 'bet') w = canBet ? 'Đặt cược đi:' : 'Mọi người đang đặt cược...';
  else if (st.ph === 'deal') w = 'Chủ sòng đang chia bài...';
  else if (st.ph === 'others' || st.ph === 'turn' || st.ph === 'dealer') w = myTurn() ? 'Tới lượt bạn:' : `Lượt của ${nameOf(tuId)}`;
  else if (st.ph === 'settle') w = 'Đang xét bài...';
  else if (st.ph === 'end') w = 'Ván mới bắt đầu sau';
  $('waitTxt').textContent = w;
  $('eat').disabled = !me || !!(me.f & 4);
  $('drink').disabled = !me || !!(me.f & 8) || !inRound || !me.cards.length;
  $('peek').disabled = !me || !inRound || !me.cards.length;
  $('walkBtn').firstChild.textContent = S && S.walking ? 'Về chỗ chơi bài' : 'Đứng dậy đi dạo';
  $('walkBtn').disabled = !V.me || (S && S.kind !== '3d');
  updateHud(); renderHand();
  $('roundInfo').textContent = S && S.walking && ROOM[S.room] ? ROOM[S.room] : `Ván ${st.r}, chủ sòng ${nameOf(DEALER)}`;
  $('game').classList.toggle('game-bet', !!canBet); $('game').classList.toggle('game-main', myTurn());
}
function tickCountdown() {
  const st = V.st; if (!st || !st.dl) { if ($('cd').textContent) $('cd').textContent = ''; return; }
  const left = Math.max(0, Math.ceil((st.dl - (Date.now() - V.offset)) / 1000)); const tx = left ? left + ' giây' : ''; if ($('cd').textContent !== tx) { $('cd').textContent = tx; $('cd').classList.toggle('hurry', left > 0 && left <= 5 && ['bet', 'turn', 'dealer'].includes(st.ph)); }
}
function updateHud() { if (!V.me || !V.st) return; const k = CHARS.findIndex(c => c.id === V.me); rollMoney(V.st.w[k] * 1000); }
const CALM_UI = !!(window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches);
let moneyAt = null, moneyWho = null, moneyRun = 0;
function rollMoney(v) { // tiền chạy số, thắng thua hiện con số bay lên
  const el = $('hudMoney'), from = moneyAt; if (from === v && moneyWho === V.me) return;
  const same = moneyWho === V.me && from != null; moneyWho = V.me; moneyAt = v; const run = ++moneyRun;
  if (!same || CALM_UI) { el.textContent = fmt(v); return; }
  const d = document.createElement('div'); d.className = 'gain ' + (v > from ? 'up' : 'down'); d.textContent = (v > from ? '+' : '') + fmt(v - from); $('hud').appendChild(d); setTimeout(() => d.remove(), 1700);
  const t0 = performance.now(); (function step(now) { if (run !== moneyRun) return; const k = Math.min(1, Math.max(0, (now - t0) / 700)); el.textContent = fmt(Math.round((from + (v - from) * (1 - (1 - k) ** 3)) / 1000) * 1000); if (k < 1) requestAnimationFrame(step); })(t0);
}
function renderHand() {
  const me = mySeatData(); if (!me || !me.cards.length) { if ($('hand').dataset.h) { $('hand').innerHTML = ''; $('hand').dataset.h = ''; } renderHand.n = 0; return; }
  const cs = me.cards, k = XD.kind(cs, mySeat === DS), lab = XD.label(cs, mySeat === DS);
  let hint = '';
  if ((me.f & 4) && myTurn() && cs.length < 5 && XD.total(cs) <= 21) hint = `<div class="hint">Ăn bánh xong tỉnh hẳn: kéo thêm thì khả năng quắc khoảng ${Math.round(XD.bustChance(cs, V.seen.concat(cs)) * 100)}%</div>`;
  const html = `${hint}<div class="cards">${cs.map(c => `<div class="pc ${XD.red(c) ? 'r' : ''}"><span>${c.r}<i>${c.s}</i></span><em>${c.s}</em><span class="br">${c.r}<i>${c.s}</i></span></div>`).join('')}</div><div class="sum">Bài bạn: ${lab}</div>`;
  if ($('hand').dataset.h !== html) { const had = renderHand.n || 0; $('hand').innerHTML = html; $('hand').dataset.h = html; $('hand').querySelectorAll('.pc').forEach((el, i) => { if (i < had) el.style.animation = 'none'; else el.style.animationDelay = (i - had) * 0.08 + 's'; }); renderHand.n = cs.length; } // chỉ lá mới rút mới bay vào
}

/* ---------- thao tác của mình: gửi lên máy chủ phòng ---------- */
async function chipAdd(k) {
  if ($('gBet').classList.contains('hide')) return;
  const v = Math.max(0, (+$('betIn').value || 0) + k); $('betIn').value = v; V.pending = v * 1000; SND.coin();
  S.setBet(loc(mySeat), V.pending);
}
function placeBet() {
  if ($('gBet').classList.contains('hide')) return;
  const v = Math.round((+$('betIn').value || 0) * 1000);
  if (v >= 1000) S.setBet(loc(mySeat), v);
  NET.act('bet', v);
}
async function sitIfWalking() { if (S && S.walking) { await S.sitDown(); NET.set({ pos: null }); renderUI(); } }
async function playerDraw() { if (!myTurn()) return; await sitIfWalking(); NET.act('draw'); }
async function playerStand() { if (!myTurn()) return; await sitIfWalking(); NET.act('stand'); }
function eat() { if ($('eat').disabled) return; NET.act('eat'); }
function drink() { if ($('drink').disabled) return; NET.act('drink'); }
function openPeek() {
  if ($('peek').disabled) return;
  $('peekTitle').textContent = 'Xin xem bài ai?'; $('peekCards').innerHTML = '';
  $('peekRow').innerHTML = V.seats.map((_, i) => i).filter(i => i !== mySeat && V.seats[i] && V.seats[i].cards.length).map(i => { const s = V.seats[i]; return `<button class="who" data-seat="${i}"><img src="${FACES[s.id] || (CH[s.id] ? avatarOf(CH[s.id]) : GUEST_IMG)}" alt=""><span>${nameOf(s.id)}${i === DS ? ' (chủ sòng)' : ''}</span></button>`; }).join('');
  $('peekPop').classList.add('on'); $('peekRow').querySelector('button')?.focus();
}
function closePeek() { $('peekPop').classList.remove('on'); }
$('peekRow').addEventListener('click', e => { const b = e.target.closest('.who'); if (b) { closePeek(); NET.act('peek', +b.dataset.seat); } });
$('peekClose').onclick = closePeek;
function toggleWalk() {
  if (!S || !V.me || S.kind !== '3d') return;
  if (S.walking) { S.sitDown().then(() => { NET.set({ pos: null }); renderUI(); }); }
  else if (S.standUp()) { toast(TOUCH ? 'Kéo cần tròn bên phải để đi, kéo màn hình để nhìn quanh.' : 'Đi bằng W A S D hoặc phím mũi tên. Bấm F để ngồi lại.', '', 3000); }
  renderUI();
}
$('chatForm').addEventListener('submit', e => { e.preventDefault(); const t = $('chatIn').value.trim(); if (!t) return; NET.act('chat', t.slice(0, 120)); $('chatIn').value = ''; NET.poke(); });
$('chatIn').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') $('chatIn').blur(); });
document.querySelectorAll('[data-add]').forEach(b => b.onclick = () => chipAdd(+b.dataset.add));
$('betIn').addEventListener('input', () => { V.pending = Math.round((+$('betIn').value || 0) * 1000); });
$('betIn').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); placeBet(); } e.stopPropagation(); });
$('betClr').onclick = () => { $('betIn').value = 0; V.pending = 0; S.betBack(loc(mySeat)); };
$('betOk').onclick = placeBet;
$('draw').onclick = playerDraw; $('stand').onclick = playerStand;
$('eat').onclick = eat; $('drink').onclick = drink; $('peek').onclick = openPeek;
$('askYes').onclick = () => answerAsk(true); $('askNo').onclick = () => answerAsk(false);
$('skip').onclick = () => S && S.skipIntro();
$('walkBtn').onclick = toggleWalk; $('viewBtn').onclick = () => S && S.resetView();
$('sound').onclick = () => { soundOn = !soundOn; $('sound').setAttribute('aria-pressed', soundOn); $('sound').title = soundOn ? 'Tắt âm thanh' : 'Bật âm thanh'; };
const showRules = on => { $('rulesPop').classList.toggle('on', on); (on ? $('rulesClose') : $('rulesBtn')).focus(); };
$('rulesBtn').onclick = () => showRules(true); $('rulesClose').onclick = () => showRules(false);
$('rulesPop').addEventListener('click', e => { if (e.target === $('rulesPop')) showRules(false); });
let unread = 0;
function openChat(on) { $('chat').classList.toggle('on', on); $('chatBtn').setAttribute('aria-expanded', on); if (on) { unread = 0; $('chatNew').classList.add('hide'); $('chatLog').scrollTop = $('chatLog').scrollHeight; } }
$('chatBtn').onclick = () => openChat(!$('chat').classList.contains('on'));
if (matchMedia('(min-width:1181px)').matches) openChat(true);
/* cần tròn để đi lại trên màn hình cảm ứng */
const stick = { x: 0, z: 0, id: null };
{ const el = $('stick'), knob = el.firstElementChild, move = e => { const r = el.getBoundingClientRect(), R = r.width / 2, dx = (e.clientX - r.left - R) / R, dy = (e.clientY - r.top - R) / R, l = Math.max(1, Math.hypot(dx, dy)); stick.x = dx / l; stick.z = -dy / l; knob.style.transform = `translate(${stick.x * R * 0.6}px,${-stick.z * R * 0.6}px)`; if (Math.hypot(stick.x, stick.z) < 0.18) stick.x = stick.z = 0; };
  el.addEventListener('pointerdown', e => { stick.id = e.pointerId; try { el.setPointerCapture(e.pointerId); } catch (_) {} move(e); }); el.addEventListener('pointermove', e => { if (e.pointerId === stick.id) move(e); });
  const up = e => { if (e.pointerId !== stick.id) return; stick.id = null; stick.x = stick.z = 0; knob.style.transform = ''; }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); }
const TOUCH = matchMedia('(pointer:coarse)').matches;
const keys = {};
const MOVE = { w: [0, 1], arrowup: [0, 1], s: [0, -1], arrowdown: [0, -1], a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0] };
document.addEventListener('keydown', e => {
  NET.poke();
  if (!V.inGame || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if ($('peekPop').classList.contains('on')) { if (k === 'escape') closePeek(); return; }
  if ($('rulesPop').classList.contains('on')) { if (k === 'escape') showRules(false); return; }
  if (S && S.walking && MOVE[k]) { keys[k] = true; e.preventDefault(); return; }
  if (S && S.walking && k === 'e') { e.preventDefault(); chairAct(); return; }
  else if ((k === ' ' || k === 'enter') && S && S.introOn) { e.preventDefault(); S.skipIntro(); }
  else if (k === 'enter') { e.preventDefault(); placeBet(); }
  else if (k === 't') { e.preventDefault(); openChat(true); $('chatIn').focus(); }
  else if (k === 'f') toggleWalk(); else if (k === 'v') S && S.resetView();
  else if (k === '1') chipAdd(5); else if (k === '2') chipAdd(10); else if (k === '3') chipAdd(20);
  else if (k === '0') $('betClr').click();
  else if (k === 'k') playerDraw(); else if (k === 'd') playerStand();
  else if (k === 'b') eat(); else if (k === 'n') drink(); else if (k === 'x') openPeek();
  else if (k === 'y' && askFrom) answerAsk(true);
});
document.addEventListener('keyup', e => { delete keys[e.key.toLowerCase()]; });
window.addEventListener('blur', () => { for (const k in keys) delete keys[k]; });
for (const ev of ['pointerdown', 'wheel', 'touchstart']) document.addEventListener(ev, () => NET.poke(), { passive: true });

/* ---------- mỗi lần phòng thay đổi ---------- */
function onNet() {
  hostTick();
  const h = NET.host(), st = h && h.presence ? h.presence.st : null;
  if (st && st.v === 2) lastSt = st;
  if (!V.inGame) { renderSelect(); return; }
  if (NET.roomState === 'none' && !V.noRoomShown) { V.noRoomShown = 1; toast(window.__TXT_NO_ROOM_T || 'Trang này chưa vào được phòng chơi chung nên bạn đang chơi với máy. Muốn chơi cùng bạn bè thì người tạo game mời bạn bằng email trong nút Share nhé.', '', 9000); }
  // bị mất nhân vật (vắng lâu hoặc có người giữ trước)
  if (V.me) {
    const o = NET.claims()[V.me];
    if (!o || !NET.mine(o.p)) {
      if (NET.idleMs > 290000) { $('awayTxt').textContent = 'Bạn vắng lâu quá nên nhân vật đã được nhường cho máy chơi.'; $('away').classList.add('on'); V.inGame = false; NET.set({ char: null, pos: null }); return; }
      leaveGame(`${nameOf(V.me)} đã có người khác chơi, chọn người khác nhé.`); return;
    }
  }
  if (st && st !== V.st && st.v === 2) applyState(st);
  // người thật khác đang đứng dậy đi dạo
  if (S && V.st) {
    const cl = NET.claims(), seenNow = {};
    for (const c in cl) { if (c === V.me) continue; const pos = cl[c].p.presence.pos; if (Array.isArray(pos)) { seenNow[c] = 1; S.setPuppet(c, { x: pos[0], z: pos[1], yaw: pos[2], c: pos.length > 3 ? pos[3] : -1 }); V.puppetOn[c] = 1; } }
    for (const c in V.puppetOn) if (!seenNow[c]) { S.setPuppet(c, null); delete V.puppetOn[c]; }
    if (S.setNear) { const nk = cl.huy && !cl.an ? 'huy' : ''; if (nk !== V.nearKey) { V.nearKey = nk; S.setNear(nk ? { an: 'huy' } : {}); } }
    updateTags();
  }
}
NET.sub(onNet);
renderSelect();

/* ---------- ghế: lại gần thì hiện nút Ngồi ---------- */
const chairBtn = document.createElement('button'); chairBtn.id = 'chairBtn'; chairBtn.className = 'btn chair-btn'; chairBtn.style.display = 'none'; document.body.appendChild(chairBtn);
let chairState = '';
function chairUI() {
  const st = !S || !S.walking || !S.nearChair ? '' : S.onChair ? 'up' : S.nearChair() >= 0 ? 'sit' : '';
  if (st === chairState) return; chairState = st;
  chairBtn.style.display = st ? '' : 'none';
  chairBtn.innerHTML = st === 'up' ? 'Đứng lên<kbd>E</kbd>' : 'Ngồi<kbd>E</kbd>';
}
function chairAct() {
  if (!S || !S.walking || !S.nearChair) return;
  if (S.onChair) S.standChair(); else { const i = S.nearChair(); if (i >= 0) S.sitChair(i); }
  NET.poke();
}
chairBtn.onclick = chairAct;
chairUI();
const ROOM = { street: 'Trước cửa tiệm', shop: 'Shop Anh Sơn', hall: 'Hành lang', living: 'Phòng khách', corridor: 'Hành lang trong', kitchen: 'Nhà bếp', study: 'Phòng bé Ngọc', bedroom: 'Phòng ngủ', wc: 'Nhà vệ sinh', yard: 'Sân sau' };
let roomNow = null;
function walkUI() { // đang đi dạo: hiện tên phòng và cần đi
  const r = S && S.walking && S.room ? S.room : ''; if (r === roomNow) return; roomNow = r;
  $('stick').classList.toggle('hide', !r || !TOUCH); if (V.st) renderUI();
}

/* ---------- vòng vẽ ---------- */
let last = performance.now(), posT = 0;
function loop(now) {
  const dt = (now - last) / 1000; last = now;
  if (S && V.inGame) {
    const inp = { x: stick.x, z: stick.z }; for (const k in keys) if (MOVE[k]) { inp.x += MOVE[k][0]; inp.z += MOVE[k][1]; }
    try { S.frame(dt, inp); } catch (e) { console.error(e); }
    placeOverlays(); tickCountdown(); chairUI(); walkUI();
    if (S.walking) { posT -= dt; if (posT <= 0) { posT = 0.15; const p = S.myPos(); if (p) { const v = [p.x, p.z, p.yaw, p.c]; if (JSON.stringify(v) !== JSON.stringify(NET.me.pos)) NET.set({ pos: v }); } } }
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
window.__xd = { get V() { return V; }, get S() { return S; }, NET, choose, placeBet, playerDraw, playerStand, eat, drink, openPeek, get ENG() { return ENG; } };
