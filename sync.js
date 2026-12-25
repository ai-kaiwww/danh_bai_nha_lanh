/* Xì dách nhà Lành, bản web riêng: phòng chơi chung qua Firebase Realtime Database.
   Tệp này đóng vai trò "phòng" thay cho Claude: mỗi người mở trang ghi trạng thái của mình
   vào rooms/<tên phòng>/peers/<mã máy>, ai cũng đọc được của nhau. Đóng trang là tự xoá. */
(function () {
  'use strict';
  window.__TXT_NO_ROOM = 'Chưa kết nối được máy chủ đồng bộ, nên bạn đang chơi với máy. Kiểm tra mạng rồi tải lại trang. Nếu vẫn vậy, người làm trang cần dán đúng cấu hình Firebase vào firebase-config.js.';
  window.__TXT_NO_ROOM_T = 'Chưa kết nối được máy chủ đồng bộ nên bạn đang chơi với máy. Tải lại trang thử nhé.';

  const cfg = window.FIREBASE_CONFIG || null;
  const hasCfg = !!(cfg && cfg.apiKey && cfg.databaseURL && !/DAN_|PASTE|xxx/i.test(cfg.apiKey + cfg.databaseURL));
  // tên phòng: mặc định "nha-lanh"; thêm ?phong=ten-khac vào link để mở phòng riêng
  let roomName = 'nha-lanh';
  try { const q = new URLSearchParams(location.search).get('phong'); if (q && /^[a-z0-9-]{1,32}$/.test(q.toLowerCase())) roomName = q.toLowerCase(); } catch (e) {}
  const rid = () => Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10);

  let fdb = null;
  function database() {
    if (fdb) return fdb;
    if (!hasCfg || !window.firebase) return null;
    try { const app = firebase.apps && firebase.apps.length ? firebase.app() : firebase.initializeApp(cfg); fdb = firebase.database(app); } catch (e) { console.warn('Firebase', e); fdb = null; }
    return fdb;
  }

  function makeRoom(db) {
    const peer = rid();
    const base = db.ref('rooms/' + roomName + '/peers'), myRef = base.child(peer);
    const others = new Map(); // peer -> {presence, updatedAt}
    let mine = {}, mineAt = Date.now(), snap = Object.freeze([]), subs = [], errSubs = [], dirty = true, flushT = 0, lastFlush = 0, connected = false, dead = false;
    const SERVER_NOW = (firebase.database && firebase.database.ServerValue && firebase.database.ServerValue.TIMESTAMP) || Date.now();

    function build() {
      if (!dirty) return snap; dirty = false;
      const me = Object.freeze({ peer, by: null, isMe: true, sameTab: true, kind: 'viewer', guest: false, presence: Object.freeze({ ...mine }), updatedAt: mineAt });
      const list = [me];
      for (const [p, o] of others) list.push(Object.freeze({ peer: p, by: null, isMe: false, sameTab: false, kind: 'viewer', guest: false, presence: o.presence, updatedAt: o.updatedAt }));
      snap = Object.freeze(list); return snap;
    }
    let notifyT = 0;
    function changed() { dirty = true; if (notifyT) return; notifyT = setTimeout(() => { notifyT = 0; const ps = build(); for (const f of subs.slice()) { try { f({ peers: ps, joined: [], left: [], updated: [] }); } catch (e) { console.error(e); } } }, 16); }
    function fail(code) { if (dead) return; dead = true; for (const f of errSubs) { try { f({ code, message: code }); } catch (e) {} } }

    function flush() {
      flushT = 0; lastFlush = Date.now();
      if (dead) return;
      myRef.set({ p: JSON.stringify(mine), t: SERVER_NOW }).catch(e => { console.warn('Không ghi được trạng thái', e && e.code); if (e && /permission/i.test(String(e.code || e.message))) fail('not_granted'); });
    }
    function schedule() { if (flushT) return; const wait = Math.max(0, 100 - (Date.now() - lastFlush)); flushT = setTimeout(flush, wait); }

    const read = s => { try { return Object.freeze(JSON.parse(s.val().p || '{}')); } catch (e) { return Object.freeze({}); } };
    // máy tắt đột ngột có thể để lại bản ghi cũ: bỏ qua bản ghi quá 2 phút không đổi (theo giờ máy chủ)
    let offset = 0; db.ref('.info/serverTimeOffset').on('value', s => { offset = +s.val() || 0; });
    const fresh = s => { const t = +(s.val() || {}).t; return !t || Date.now() + offset - t < 120000; };
    const put = s => { if (s.key === peer) return; if (!fresh(s)) { if (others.delete(s.key)) changed(); return; } others.set(s.key, { presence: read(s), updatedAt: Date.now(), t: +(s.val() || {}).t || 0 }); changed(); };
    base.on('child_added', put, e => fail('not_granted'));
    base.on('child_changed', put);
    setInterval(() => { const now = Date.now() + offset; let ch = false; for (const [k, o] of others) if (o.t && now - o.t > 150000) { others.delete(k); ch = true; } if (ch) changed(); }, 15000);
    base.on('child_removed', s => { if (others.delete(s.key)) changed(); });
    db.ref('.info/connected').on('value', s => {
      connected = !!s.val();
      if (connected) { myRef.onDisconnect().remove(); schedule(); }
    });
    window.addEventListener('pagehide', () => { try { myRef.remove(); } catch (e) {} });

    return {
      presence(patch) {
        for (const k in patch) { if (patch[k] === null) delete mine[k]; else mine[k] = JSON.parse(JSON.stringify(patch[k])); }
        mineAt = Date.now(); changed(); schedule(); return Promise.resolve();
      },
      peers: build,
      onPeers(fn, onErr) { subs.push(fn); if (onErr) errSubs.push(onErr); setTimeout(() => { try { fn({ peers: build(), joined: build(), left: [], updated: [] }); } catch (e) {} }, 0); return () => { subs = subs.filter(f => f !== fn); }; },
      emit() { return Promise.resolve(); },
      on() { return () => {}; },
      connected: () => connected,
      onConnection(fn) { const f = s => fn(!!s.val()); db.ref('.info/connected').on('value', f); return () => db.ref('.info/connected').off('value', f); },
    };
  }

  let roomP = null;
  function room() {
    if (roomP) return roomP;
    const db = database();
    if (!db) return (roomP = Promise.resolve(null));
    roomP = new Promise(res => {
      let done = false;
      const ok = s => { if (done || !s.val()) return; done = true; db.ref('.info/connected').off('value', ok); res(makeRoom(db)); };
      db.ref('.info/connected').on('value', ok);
      setTimeout(() => { if (!done) { done = true; db.ref('.info/connected').off('value', ok); res(null); } }, 15000);
    });
    return roomP;
  }

  function dbNs() {
    const db = database(); if (!db) return Promise.resolve(null);
    const ref = path => db.ref('rooms/' + roomName + '/data/' + String(path).replace(/[^a-z0-9_-]/gi, '_'));
    return Promise.resolve({
      doc(path) {
        return {
          get: () => ref(path).once('value').then(s => { let v = null; try { v = s.exists() ? JSON.parse(s.val()) : null; } catch (e) {} return { exists: v != null, data: () => v }; }),
          set: v => ref(path).set(JSON.stringify(v)),
        };
      },
    });
  }

  window.claude = {
    use(name) {
      if (name === 'room') return room();
      if (name === 'db') return dbNs();
      if (name === 'user') return Promise.resolve({ canEdit: () => Promise.resolve(true) });
      return Promise.resolve(null);
    },
  };
})();
