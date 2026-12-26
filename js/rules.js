window.__PRE = window.__PRE || {}; if (window.fetch && !window.__ASSET) for (const n of ['f03', 'f05', 'f08', 'f12', 'f14', 'm01', 'm07', 'm08', 'm10', 'm20'].map(k => 'people/' + k + '.glb')) { window.__PRE[n] = fetch(n).then(r => r.ok ? r.arrayBuffer() : Promise.reject(new Error(n))); window.__PRE[n].catch(() => {}); }
/* ===== Luật Xì dách (thuần logic, không đụng giao diện) ===== */
const XD = (() => {
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const SUITS = ['♠', '♣', '♦', '♥'];
  const isTen = c => c.r === '10' || c.r === 'J' || c.r === 'Q' || c.r === 'K';
  const red = c => c.s === '♦' || c.s === '♥';

  function newDeck(rng = Math.random) {
    const d = [];
    for (const s of SUITS) for (const r of RANKS) d.push({ r, s });
    for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
    return d;
  }
  // Át: 2 lá thì tính 1, 10 hoặc 11; 3 lá tính 1 hoặc 10; từ 4 lá chỉ tính 1
  function total(cs) {
    let base = 0, aces = 0;
    for (const c of cs) { if (c.r === 'A') aces++; else base += isTen(c) ? 10 : +c.r; }
    const n = cs.length, opts = n <= 2 ? [1, 10, 11] : n === 3 ? [1, 10] : [1];
    let best = -1, min = Infinity;
    const rec = (i, s) => {
      if (i === aces) { if (s <= 21 && s > best) best = s; if (s < min) min = s; return; }
      for (const o of opts) rec(i + 1, s + o);
    };
    rec(0, base);
    return best >= 0 ? best : min;
  }
  function kind(cs, dealer) {
    const n = cs.length;
    if (n === 2 && cs[0].r === 'A' && cs[1].r === 'A') return 'xiban';
    if (n === 2 && cs.some(c => c.r === 'A') && cs.some(isTen)) return 'xidach';
    const t = total(cs);
    if (t > 21) return 'quac';
    if (n === 5) return 'ngulinh';
    if (t < (dealer ? 15 : 16)) return 'non';
    return 'diem';
  }
  const SPECIAL = { xiban: 3, xidach: 2 };
  const LABEL = { xiban: 'Xì bàn', xidach: 'Xì dách', ngulinh: 'Ngũ linh', quac: 'Quắc', non: 'Non', diem: '' };
  function label(cs, dealer) { const k = kind(cs, dealer); return k === 'diem' ? total(cs) + ' điểm' : k === 'non' ? total(cs) + ' điểm (non)' : k === 'quac' ? 'Quắc ' + total(cs) : LABEL[k]; }

  // m > 0: người chơi ăn m lần tiền cược; m < 0: thua; 0: hòa
  function settle(p, d) {
    const kp = kind(p, false), kd = kind(d, true), tp = total(p), td = total(d);
    const a = SPECIAL[kp] || 0, b = SPECIAL[kd] || 0;
    if (a || b) {
      if (a > b) return { m: a, why: LABEL[kp] + ' ăn gấp ' + a };
      if (b > a) return { m: -b, why: 'Chủ sòng ' + LABEL[kd] + ', thua gấp ' + b };
      return { m: 0, why: 'Cùng ' + LABEL[kp] + ', hòa' };
    }
    if (kp === 'quac') return kd === 'quac' ? { m: 0, why: 'Cùng quắc, hòa' } : { m: -1, why: 'Quắc ' + tp + ' điểm' };
    if (kp === 'non') return { m: -1, why: 'Dằn non ' + tp + ' điểm bị phạt' };
    if (kp === 'ngulinh') return kd === 'ngulinh' ? { m: 0, why: 'Cùng ngũ linh, hòa' } : { m: 2, why: 'Ngũ linh ăn gấp 2' };
    if (kd === 'ngulinh') return { m: -2, why: 'Chủ sòng ngũ linh, thua gấp 2' };
    if (kd === 'quac') return { m: 1, why: 'Chủ sòng quắc' };
    if (tp > td) return { m: 1, why: tp + ' hơn ' + td };
    if (tp < td) return { m: -1, why: tp + ' thua ' + td };
    return { m: 0, why: 'Cùng ' + tp + ' điểm, hòa' };
  }
  // khả năng quắc nếu kéo thêm 1 lá, chỉ tính trên những lá mình chưa thấy
  function bustChance(cs, seen) {
    const left = newDeck(() => 0.5).filter(c => !seen.some(s => s.r === c.r && s.s === c.s));
    if (!left.length) return 0;
    let b = 0; for (const c of left) if (total([...cs, c]) > 21) b++;
    return b / left.length;
  }
  // máy quyết định kéo hay dằn; bold 0..1 là độ liều của từng người
  function botDraw(cs, bold = 0.5, rng = Math.random) {
    if (cs.length >= 5) return false;
    const t = total(cs);
    if (t < 16) return true;
    if (t <= 17) return rng() < 0.15 + bold * 0.35;
    if (t === 18 && cs.length === 4) return rng() < bold * 0.15;
    return false;
  }
  function dealerDraw(cs, rng = Math.random) {
    if (cs.length >= 5) return false;
    const t = total(cs);
    if (t < 15) return true;
    if (t <= 16) return rng() < 0.55;
    if (t === 17) return rng() < 0.15;
    return false;
  }
  return { RANKS, SUITS, red, isTen, newDeck, total, kind, label, settle, bustChance, botDraw, dealerDraw, SPECIAL };
})();


/* ===== Bộ điều khiển ván bài: chạy ở đúng một máy trong phòng (máy chủ phòng) =====
   Mọi người khác chỉ xem trạng thái máy chủ gửi qua và gửi thao tác của mình lên. */
const XDN = (() => { // mã hoá gọn lá bài để gửi qua mạng
  const S2 = { '♠': 's', '♣': 'c', '♦': 'd', '♥': 'h' }, S1 = { s: '♠', c: '♣', d: '♦', h: '♥' };
  const enc = cs => cs.map(c => (c.r === '10' ? 'T' : c.r) + S2[c.s]).join('');
  const dec = s => { const o = []; for (let i = 0; i + 1 < (s || '').length; i += 2) o.push({ r: s[i] === 'T' ? '10' : s[i], s: S1[s[i + 1]] }); return o; };
  return { enc, dec };
})();
