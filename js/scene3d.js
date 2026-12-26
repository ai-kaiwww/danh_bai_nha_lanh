/* ===== Cảnh 3D: Shop quần áo Anh Sơn, nhà Lành (Three.js r128) ===== */
function makeScene3D(canvas, stageEl, CH, IMG) {
  const T = window.THREE;
  let SR = 1.38, NS = 6; const TOPY = 0.002, CARD_W = 0.1, CARD_H = 0.143, W = 5.2; // NS chỗ quanh mâm, đông người thì vòng rộng ra
  const seatAng = i => i * Math.PI * 2 / NS;
  const seatXZ = (i, r = SR) => [Math.sin(seatAng(i)) * r, Math.cos(seatAng(i)) * r];
  const faceYaw = i => { const a = seatAng(i); return Math.atan2(Math.cos(a), -Math.sin(a)); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = k => k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // các khu trong nhà [x0, x1, z0, z1] và cửa nối giữa chúng [khu, khu, trục, vị trí, từ, đến, cao]
  const H0 = -W - 4, H1 = H0 - 4.2, ROOM = [H1, H1 - 2.4, H1 - 4.8, H1 - 7.2, H1 - 9.5], dz = i => (ROOM[i] + ROOM[i + 1]) / 2;
  const Z = makeZones({ T, zones: { street: [-12, 12, W, W + 14], shop: [-W, W, -W, W], hall: [-6, -2.8, H0, -W], living: [-W, -0.9, H1, H0], corridor: [-W, -4.1, ROOM[4], H1], kitchen: [-4.1, -0.9, ROOM[1], ROOM[0]], study: [-4.1, -0.9, ROOM[2], ROOM[1]], bedroom: [-4.1, -0.9, ROOM[3], ROOM[2]], wc: [-4.1, -0.9, ROOM[4], ROOM[3]], yard: [-W, -0.9, ROOM[4] - 4, ROOM[4]] },
    portals: [['street', 'shop', 'z', W, -0.95, 0.95, 2.35], ['shop', 'hall', 'z', -W, -4.35, -3.25, 2.25], ['hall', 'living', 'z', H0, -4.75, -2.85, 2.5], ['living', 'corridor', 'z', H1, -W, -4.1, 2.2], ...['kitchen', 'study', 'bedroom', 'wc'].map((n, i) => ['corridor', n, 'x', -4.1, dz(i) - 0.42, dz(i) + 0.42, 2.15]), ['corridor', 'yard', 'z', ROOM[4], -5.07, -4.23, 2.15]] });
  const CALM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches);
  let renderer;
  const GL2 = !!(window.WebGL2RenderingContext && document.createElement('canvas').getContext('webgl2')); // có WebGL2 thì vẽ qua khung phụ (khử răng cưa, toả sáng, chỉnh màu)
  try { renderer = new T.WebGLRenderer({ canvas, antialias: !GL2, powerPreference: 'high-performance' }); }
  catch (e) { renderer = new T.WebGLRenderer({ canvas, antialias: false }); }
  const basePx = () => Math.min(window.devicePixelRatio || 1, 1.75, Math.max(0.8, Math.sqrt(2.4e6 / Math.max(1, (stageEl.clientWidth || 1280) * (stageEl.clientHeight || 720))))); // màn hình lớn thì giữ tổng số điểm ảnh vừa sức máy
  renderer.setPixelRatio(basePx());
  renderer.debug.checkShaderErrors = false; // khỏi đứng chờ biên dịch từng shader
  renderer.outputEncoding = T.sRGBEncoding;
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = window.__EXPO || 0.66;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;

  const scene = new T.Scene(); Z.setScene(scene); Z.patchShaders(GL2);
  scene.background = new T.Color('#2b1d22');
  const camera = new T.PerspectiveCamera(46, 16 / 9, 0.05, 90);
  const faceCam = new T.PerspectiveCamera(22, 1, 0.05, 20);

  /* ---------- tiện ích ---------- */
  function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function texOf(c, srgb = true, rep) {
    const t = new T.CanvasTexture(c); t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    if (srgb) t.encoding = T.sRGBEncoding;
    const pot = n => (n & (n - 1)) === 0;
    if (!pot(c.width) || !pot(c.height)) { t.generateMipmaps = false; t.minFilter = T.LinearFilter; }
    if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
    return t;
  }
  const lin = c => new T.Color(c).convertSRGBToLinear();
  const std = (color, rough = 0.75, o = {}) => new T.MeshStandardMaterial({ roughness: rough, metalness: 0, ...o, color: lin(o.color || color) });
  const shadowy = m => { m.castShadow = true; m.receiveShadow = true; return m; };
  const add = (m, p, parent = scene) => { if (p) m.position.set(p[0], p[1], p[2]); parent.add(m); return m; };
  const box = (w, h, d, mtl) => new T.Mesh(new T.BoxGeometry(w, h, d), mtl);
  const cyl = (r0, r1, h, mtl, seg = 24, open = false) => new T.Mesh(new T.CylinderGeometry(r0, r1, h, seg, 1, open), mtl);
  const sph = (r, mtl, ws = 16, hs = 12) => new T.Mesh(new T.SphereGeometry(r, ws, hs), mtl);
  function noiseCanvas(base, amp, size = 128, streak = 0) {
    const c = mkCanvas(size, size), g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, size, size);
    const im = g.getImageData(0, 0, size, size), d = im.data;
    for (let i = 0; i < d.length; i += 4) {
      const y = (i / 4 / size) | 0, n = (Math.random() - 0.5) * amp + (streak ? Math.sin(y * streak) * amp * 0.25 : 0);
      d[i] += n; d[i + 1] += n; d[i + 2] += n;
    }
    g.putImageData(im, 0, 0); return c;
  }
  const fabTex = texOf(noiseCanvas('#ffffff', 26, 64), true, [6, 6]);
  const fabric = (color, rough = 0.92) => std(color, rough, { map: fabTex });
  const PRIM = { tube: [], plant: [], pot: [], reg: [] }; const HOME = { oak: [] }; const HALL_BLOCKS = []; const CLOTH_MATS = []; let propFan = null, propClock = [];
  const PAL = ['#e63946', '#f4a261', '#2a9d8f', '#264653', '#e9c46a', '#ff8fab', '#8e7dff', '#3a86ff', '#f1faee', '#1d3557', '#c1121f', '#606c38', '#ffb4a2', '#6d597a', '#fefae0', '#118ab2'];

  /* ---------- hoạ tiết ---------- */
  function tileTexture() { // gạch men trơn 60x60, ron mảnh
    const c = mkCanvas(1024, 1024), g = c.getContext('2d');
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const v = 240 + (Math.random() - 0.5) * 4;
      const gr = g.createLinearGradient(x * 256, y * 256, x * 256 + 256, y * 256 + 256);
      gr.addColorStop(0, `rgb(${v - 8},${v},${v - 6})`); gr.addColorStop(0.5, `rgb(${v - 4},${v + 3},${v - 2})`); gr.addColorStop(1, `rgb(${v - 11},${v - 3},${v - 9})`);
      g.fillStyle = gr; g.fillRect(x * 256, y * 256, 256, 256);
    }
    g.fillStyle = '#c6d3c9'; for (let i = 0; i <= 4; i++) { g.fillRect(i * 256 - 2, 0, 4, 1024); g.fillRect(0, i * 256 - 2, 1024, 4); }
    return c;
  }
  function signTexture() {
    const c = mkCanvas(1024, 256), g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 1024, 0); gr.addColorStop(0, '#1d3b6e'); gr.addColorStop(1, '#2e5aa8');
    g.fillStyle = gr; g.fillRect(0, 0, 1024, 256);
    g.strokeStyle = '#ffd36b'; g.lineWidth = 10; g.strokeRect(14, 14, 996, 228);
    g.fillStyle = '#ffd36b'; g.textAlign = 'center'; g.font = '600 50px "Be Vietnam Pro", sans-serif'; g.fillText('SHOP QUẦN ÁO', 512, 84);
    g.fillStyle = '#fff'; g.font = '800 120px "Baloo 2", "Be Vietnam Pro", sans-serif'; g.fillText('ANH SƠN', 512, 198);
    return c;
  }
  function posterTexture(t1, t2, bg, fg) {
    const c = mkCanvas(256, 384), g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, 256, 384);
    g.fillStyle = fg; g.textAlign = 'center'; g.font = '800 70px "Baloo 2", sans-serif'; g.fillText(t1, 128, 150); g.font = '700 40px "Be Vietnam Pro", sans-serif'; g.fillText(t2, 128, 230);
    g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(14, 14, 228, 356); return c;
  }
  function clockTexture() {
    const c = mkCanvas(256, 256), g = c.getContext('2d'); g.fillStyle = '#fbf7ef'; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill();
    g.fillStyle = '#222'; g.font = '700 30px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 1; i <= 12; i++) { const a = i / 12 * Math.PI * 2; g.fillText(i, 128 + Math.sin(a) * 96, 128 - Math.cos(a) * 96); }
    return c;
  }
  function streetTexture() {
    const c = mkCanvas(1024, 512), g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#9fd0ff'); gr.addColorStop(0.7, '#fbe3c2'); gr.addColorStop(1, '#e9cfa8');
    g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
    const cols = ['#e9b872', '#f2d0a4', '#c7d6b8', '#f0a8a0', '#dcd3c1', '#b9c9e0'];
    let x = 0; while (x < 1024) { const w = 90 + Math.random() * 90, h = 180 + Math.random() * 200; g.fillStyle = cols[(Math.random() * cols.length) | 0]; g.fillRect(x, 512 - h, w - 6, h);
      g.fillStyle = 'rgba(60,70,90,.45)'; for (let wy = 512 - h + 24; wy < 470; wy += 46) for (let wx = x + 12; wx < x + w - 24; wx += 30) g.fillRect(wx, wy, 16, 24);
      x += w; }
    g.strokeStyle = '#333'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 120); g.quadraticCurveTo(512, 170, 1024, 110); g.stroke();
    return c;
  }

  /* ---------- lá bài ---------- */
  const cardTexCache = {};
  function drawCardFace(c) {
    const cv = mkCanvas(256, 360), g = cv.getContext('2d');
    g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, 256, 360);
    g.strokeStyle = '#d8d2c4'; g.lineWidth = 6; g.strokeRect(3, 3, 250, 354);
    const col = XD.red(c) ? '#c8102e' : '#16161d'; g.fillStyle = col; g.textAlign = 'center';
    g.font = '800 64px "Be Vietnam Pro", Arial, sans-serif'; g.fillText(c.r, 46, 72);
    g.font = '56px Arial, sans-serif'; g.fillText(c.s, 46, 128);
    g.save(); g.translate(210, 288); g.rotate(Math.PI); g.font = '800 64px "Be Vietnam Pro", Arial, sans-serif'; g.fillText(c.r, 0, 0); g.font = '56px Arial'; g.fillText(c.s, 0, 56); g.restore();
    const face = ['J', 'Q', 'K'].includes(c.r);
    g.font = face ? '800 120px "Baloo 2", Arial' : '150px Arial'; g.fillText(face ? c.r + c.s : c.s, 128, 232);
    return cv;
  }
  function cardTex(c) { const k = c.r + c.s; return cardTexCache[k] || (cardTexCache[k] = texOf(drawCardFace(c))); }
  const backTex = (() => {
    const cv = mkCanvas(256, 360), g = cv.getContext('2d');
    g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, 256, 360); g.fillStyle = '#9e1b3b'; g.fillRect(14, 14, 228, 332);
    g.strokeStyle = '#f5c3d2'; g.lineWidth = 3; for (let i = -360; i < 360; i += 22) { g.beginPath(); g.moveTo(14 + i, 14); g.lineTo(14 + i + 332, 346); g.moveTo(242 - i, 14); g.lineTo(242 - i - 332, 346); g.stroke(); }
    g.fillStyle = '#9e1b3b'; g.beginPath(); g.arc(128, 180, 52, 0, 7); g.fill(); g.strokeStyle = '#ffd36b'; g.lineWidth = 5; g.stroke();
    g.fillStyle = '#ffd36b'; g.font = '800 60px "Baloo 2", Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('AS', 128, 186);
    return texOf(cv);
  })();
  const edgeM = std('#f2efe6', 0.6), backM = std('#ffffff', 0.45, { map: backTex });
  const cardG = new T.BoxGeometry(CARD_W, 0.0025, CARD_H), cardMats = {};
  function cardMesh(c) {
    const m = new T.Mesh(cardG, cardMats[c.r + c.s] || (cardMats[c.r + c.s] = [edgeM, edgeM, std('#ffffff', 0.42, { map: cardTex(c) }), backM, edgeM, edgeM]));
    m.castShadow = true;
    const g = new T.Group(); g.add(m); return g;
  }

  /* ---------- ánh sáng ---------- */
  scene.add(new T.HemisphereLight('#fff3e6', '#4a3428', 0.1));
  const key = new T.DirectionalLight('#fff0dc', 0.7); key.position.set(2.5, 7, 3.5); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0003; key.shadow.normalBias = 0.02; key.shadow.radius = 3;
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 20 }); scene.add(key);
  const lamp = new T.PointLight('#fff1dd', 0.45, 7, 2); lamp.position.set(0, 2.6, 0); scene.add(lamp);
  const rim = new T.DirectionalLight('#ffd6e2', 0.3); rim.position.set(-4, 3, -5); scene.add(rim);
  const doorSun = new T.SpotLight('#fff0cf', 0.9, 12, 0.5, 0.7, 1.4); doorSun.position.set(0.3, 3.3, W + 3); doorSun.target.position.set(-0.2, 0, W - 2.6); doorSun.userData.open = true; scene.add(doorSun, doorSun.target);
  try {
    const pm = new T.PMREMGenerator(renderer), es = new T.Scene();
    es.background = new T.Color('#1a1210');
    const mk = (w, h, d, c, p) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: c })); m.position.set(...p); es.add(m); };
    mk(4, 0.2, 0.6, '#c8bba8', [0, 3, 0]); mk(0.3, 3, 3, '#6e4e56', [-4, 1.5, 0]); mk(3, 2, 0.3, '#9fb6c8', [0, 1.4, 4]); mk(10, 0.1, 10, '#5c5048', [0, -0.5, 0]);
    scene.environment = pm.fromScene(es, 0.04).texture; pm.dispose();
  } catch (e) { }

  /* ---------- nhà ---------- */
  const floor = add(new T.Mesh(new T.PlaneGeometry(2 * W, 2 * W), std('#ffffff', 0.22, { map: texOf(tileTexture(), true, [4.35, 4.35]), envMapIntensity: 0.45 })), [0, 0, 0]);
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  const wallM = std('#efe3d3', 0.95, { map: texOf(noiseCanvas('#ffffff', 10, 128), true, [8, 3]) });
  const accentM = std('#9fb7c9', 0.9, { map: texOf(noiseCanvas('#ffffff', 10, 128), true, [8, 3]) });
  const skirtM = std('#7b5a44', 0.6);
  const wall = (w, h, p, ry = 0, m = wallM) => { const o = add(box(w, h, 0.12, m), p); o.rotation.y = ry; o.receiveShadow = true; return o; };
  // tường sau có bảng hiệu: chừa một lối vào (không cửa) bên trái, dẫn xuống cầu thang
  const OX0 = -4.35, OX1 = -3.25, OH = 2.25;
  wall(OX0 + W, 3.3, [(-W + OX0) / 2, 1.65, -W], 0, accentM); wall(W - OX1, 3.3, [(OX1 + W) / 2, 1.65, -W], 0, accentM); wall(OX1 - OX0, 3.3 - OH, [(OX0 + OX1) / 2, (3.3 + OH) / 2, -W], 0, accentM);
  wall(2 * W, 3.3, [-W, 1.65, 0], Math.PI / 2); wall(2 * W, 3.3, [W, 1.65, 0], Math.PI / 2);
  wall(W - 0.95, 3.3, [-(W + 0.95) / 2, 1.65, W]); wall(W - 0.95, 3.3, [(W + 0.95) / 2, 1.65, W]); wall(1.9, 1.0, [0, 2.8, W]);
  for (const [w, p, ry] of [[OX0 + W, [(-W + OX0) / 2, 0.06, -W + 0.07], 0], [W - OX1, [(OX1 + W) / 2, 0.06, -W + 0.07], 0], [2 * W, [-W + 0.07, 0.06, 0], Math.PI / 2], [2 * W, [W - 0.07, 0.06, 0], Math.PI / 2], [W - 0.95, [-(W + 0.95) / 2, 0.06, W - 0.07], 0], [W - 0.95, [(W + 0.95) / 2, 0.06, W - 0.07], 0]]) { const m = add(box(w, 0.12, 0.025, skirtM), p); m.rotation.y = ry; }
  const ceil = add(new T.Mesh(new T.PlaneGeometry(2 * W, 2 * W), std('#f6f1ea', 1)), [0, 3.3, 0]); ceil.rotation.x = Math.PI / 2;
  // nhà sau nối liền với shop: đi thẳng qua lối vào, cùng mặt sàn
  const HS = 4.0, CX0 = -4.75, CX1 = -2.85; // hành lang dài 4 m từ shop ra nhà sau
  const HX0 = -W, HX1 = -0.9, HZ0 = -W - HS, HZ1 = -9.4 - HS, TVX = (CX1 + HX1) / 2;
  // phía sau nữa: hành lang dọc tường trái (HX0..CR1), bên phải là bếp, phòng bé Ngọc, phòng ngủ
  const CR1 = -4.1, KZ0 = HZ1, KZ1 = HZ1 - 2.4, AZ0 = KZ1, AZ1 = HZ1 - 4.8, BZ0 = AZ1, RZ1 = HZ1 - 7.2, RZ2 = RZ1 - 2.3, YZ1 = RZ2 - 4;
  const RZW = [KZ1, AZ1, RZ1], RDOORS = [(KZ0 + KZ1) / 2, (AZ0 + AZ1) / 2, (BZ0 + RZ1) / 2, (RZ1 + RZ2) / 2], NGOC_SPOT = [HX1 - 0.95, (AZ0 + AZ1) / 2];
  const REAR_BLOCKS = [], RWALLS = [], FB_BLOCKS = [], FRONT_BLOCKS = [], FLAG = {};
  const homeWallM = std('#efe2cf', 0.95), homeFloorM = std('#c9a27c', 0.55);
  {
    const trimM = std('#8a6a50', 0.5), cx = (OX0 + OX1) / 2, ow = OX1 - OX0;
    for (const x of [OX0 - 0.04, OX1 + 0.04]) add(box(0.08, OH + 0.04, 0.2, trimM), [x, OH / 2, -W]);
    add(box(ow + 0.16, 0.08, 0.2, trimM), [cx, OH + 0.04, -W]);
    add(box(ow, 0.015, 0.14, std('#9a8a78', 0.5)), [cx, 0.007, -W]); // ngạch cửa
    const hw = HX1 - HX0, hd = HZ0 - HZ1, hcx = (HX0 + HX1) / 2, hcz = (HZ0 + HZ1) / 2;
    const hf = add(new T.Mesh(new T.PlaneGeometry(hw, hd), homeFloorM), [hcx, 0.001, hcz - 0.06]); hf.rotation.x = -Math.PI / 2; hf.receiveShadow = true;
    const hc = add(new T.Mesh(new T.PlaneGeometry(hw, hd), std('#f4ede2', 1)), [hcx, 3.3, hcz]); hc.rotation.x = Math.PI / 2;
    wall(hd + 0.12, 3.3, [HX0, 1.65, hcz], Math.PI / 2, homeWallM); wall(hd + 0.12, 3.3, [HX1, 1.65, hcz], Math.PI / 2, homeWallM); wall(HX1 - CR1 + 0.06, 3.3, [(CR1 + HX1) / 2, 1.65, HZ1], 0, homeWallM); wall(CR1 - HX0, 1.1, [(HX0 + CR1) / 2, 2.75, HZ1], 0, homeWallM);
    { const tm = std('#7a5638', 0.5); add(box(0.08, 2.2, 0.16, tm), [CR1 + 0.04, 1.1, HZ1]); add(box(CR1 - HX0, 0.08, 0.16, tm), [(HX0 + CR1) / 2, 2.2, HZ1]); add(box(CR1 - HX0, 0.015, 0.14, std('#9a8a78', 0.5)), [(HX0 + CR1) / 2, 0.007, HZ1]); }
    for (const [w, p, ry] of [[hd, [HX0 + 0.07, 0.06, hcz], Math.PI / 2], [hd, [HX1 - 0.07, 0.06, hcz], Math.PI / 2], [HX1 - CR1, [(CR1 + HX1) / 2, 0.06, HZ1 + 0.07], 0]]) { const m = add(box(w, 0.12, 0.025, skirtM), p); m.rotation.y = ry; }
    // thảm dưới bàn trà
    const rc = mkCanvas(256, 256), rg = rc.getContext('2d'); rg.fillStyle = '#8b2f3a'; rg.fillRect(0, 0, 256, 256); rg.strokeStyle = '#e8c88f'; rg.lineWidth = 10; rg.strokeRect(18, 18, 220, 220); rg.lineWidth = 3; rg.strokeRect(36, 36, 184, 184);
    for (let i = 0; i < 4; i++) { rg.save(); rg.translate(128, 128); rg.rotate(i * Math.PI / 2); rg.fillStyle = '#e8c88f'; rg.beginPath(); rg.moveTo(0, -60); rg.quadraticCurveTo(26, -30, 0, 0); rg.quadraticCurveTo(-26, -30, 0, -60); rg.fill(); rg.restore(); }
    const rug = add(new T.Mesh(new T.PlaneGeometry(2.2, 1.6), std('#ffffff', 0.95, { map: texOf(rc) })), [TVX, 0.006, -11.55]); rug.rotation.x = -Math.PI / 2; rug.receiveShadow = true;
    // tường trước của nhà sau, chừa lối từ hành lang vào
    wall(CX0 - HX0 + 0.06, 3.3, [(HX0 + CX0) / 2, 1.65, HZ0], 0, homeWallM); wall(HX1 - CX1 + 0.06, 3.3, [(CX1 + HX1) / 2, 1.65, HZ0], 0, homeWallM); wall(CX1 - CX0, 0.8, [(CX0 + CX1) / 2, 2.9, HZ0], 0, homeWallM);
    { const trM = std('#8a6a50', 0.5); for (const x of [CX0 + 0.04, CX1 - 0.04]) add(box(0.08, 2.54, 0.2, trM), [x, 1.27, HZ0]); add(box(CX1 - CX0, 0.08, 0.2, trM), [(CX0 + CX1) / 2, 2.5, HZ0]); }
    add(box(HX1 - CX1, 0.12, 0.025, skirtM), [(CX1 + HX1) / 2, 0.06, HZ0 - 0.07]);
    // kệ tivi gỗ dài và tivi lớn 75 inch trên tường trước, nhìn về trường kỷ
    const oakM = std('#9a6a43', 0.55); HOME.oak.push(oakM);
    shadowy(add(box(1.8, 0.45, 0.42, oakM), [TVX, 0.225, HZ0 - 0.27]));
    for (const dx of [-0.6, 0, 0.6]) add(box(0.56, 0.32, 0.02, std('#6f4a2d', 0.5)), [TVX + dx, 0.24, HZ0 - 0.49]);
    { const tvc = mkCanvas(512, 296), tg = tvc.getContext('2d'); const gr = tg.createLinearGradient(0, 0, 512, 296); gr.addColorStop(0, '#0d1116'); gr.addColorStop(0.45, '#151c25'); gr.addColorStop(0.5, '#222c38'); gr.addColorStop(0.56, '#121820'); gr.addColorStop(1, '#07090c'); tg.fillStyle = gr; tg.fillRect(0, 0, 512, 296);
      const frameM = std('#141414', 0.35, { metalness: 0.3 });
      shadowy(add(box(1.7, 0.98, 0.05, frameM), [TVX, 1.38, HZ0 - 0.09]));
      const scr = add(new T.Mesh(new T.PlaneGeometry(1.64, 0.92), new T.MeshStandardMaterial({ map: texOf(tvc), roughness: 0.12, metalness: 0.1, envMapIntensity: 1.2 })), [TVX, 1.38, HZ0 - 0.118]); scr.rotation.y = Math.PI;
      add(box(0.06, 0.012, 0.01, std('#e8e8e8', 0.3, { emissive: '#ff3030', emissiveIntensity: 0.8 })), [TVX + 0.75, 0.9, HZ0 - 0.12]);
      add(box(1.0, 0.07, 0.09, std('#1b1b1b', 0.5)), [TVX, 0.49, HZ0 - 0.25]); // loa thanh
      add(box(0.16, 0.025, 0.05, std('#222', 0.4)), [TVX - 0.3, 0.465, HZ0 - 0.38]); } // điều khiển
    // khung ảnh gia đình, lịch treo
    for (const [x, y, w, h] of [[-3.6, 1.9, 0.5, 0.38], [-2.5, 1.95, 0.4, 0.5]]) { add(box(w + 0.05, h + 0.05, 0.03, std('#5a3b26', 0.5)), [x, y, HZ1 + 0.08]); add(box(w, h, 0.01, std(PAL[(x * 10 | 0) & 7] || '#ddd', 0.8)), [x, y, HZ1 + 0.1]); }
    const cal = mkCanvas(128, 180), cg = cal.getContext('2d'); cg.fillStyle = '#fff'; cg.fillRect(0, 0, 128, 180); cg.fillStyle = '#d62828'; cg.fillRect(0, 0, 128, 44); cg.fillStyle = '#fff'; cg.font = 'bold 26px sans-serif'; cg.textAlign = 'center'; cg.fillText('2026', 64, 32); cg.fillStyle = '#d62828'; cg.font = 'bold 84px sans-serif'; cg.fillText('25', 64, 130); cg.fillStyle = '#333'; cg.font = '16px sans-serif'; cg.fillText('Tháng 12', 64, 160);
    const calM = add(new T.Mesh(new T.PlaneGeometry(0.3, 0.42), std('#fff', 0.9, { map: texOf(cal) })), [HX1 - 0.075, 1.7, -10.6]); calM.rotation.y = -Math.PI / 2;
    // ánh đèn vàng ấm của nhà sau
    const hl = new T.PointLight('#ffd9a8', 0.75, 7, 2); hl.position.set(hcx, 2.6, hcz - 0.3); scene.add(hl);
    const hl2 = new T.PointLight('#fff1dd', 0.25, 4, 2); hl2.position.set(cx, 1.8, -W - 0.8); scene.add(hl2);
  }
  { // hành lang từ shop ra nhà sau: gạch bông, cửa sổ nhìn ra giếng trời, tranh, kệ giày, xe đạp, ghế dài
    const cz0 = -W, cz1 = HZ0, cl = cz0 - cz1, ccx = (CX0 + CX1) / 2, ccz = (cz0 + cz1) / 2, cw = CX1 - CX0;
    const tc = mkCanvas(256, 256), tg = tc.getContext('2d');
    tg.fillStyle = '#efe6d3'; tg.fillRect(0, 0, 256, 256);
    for (const [cx, cy] of [[0, 0], [256, 0], [0, 256], [256, 256]]) { tg.fillStyle = '#2f5f7a'; tg.beginPath(); tg.arc(cx, cy, 70, 0, Math.PI * 2); tg.fill(); tg.fillStyle = '#efe6d3'; tg.beginPath(); tg.arc(cx, cy, 48, 0, Math.PI * 2); tg.fill(); tg.fillStyle = '#b5523b'; tg.beginPath(); tg.arc(cx, cy, 26, 0, Math.PI * 2); tg.fill(); }
    tg.save(); tg.translate(128, 128); for (let i = 0; i < 8; i++) { tg.rotate(Math.PI / 4); tg.fillStyle = i % 2 ? '#b5523b' : '#2f5f7a'; tg.beginPath(); tg.moveTo(0, -14); tg.quadraticCurveTo(20, -50, 0, -84); tg.quadraticCurveTo(-20, -50, 0, -14); tg.fill(); } tg.fillStyle = '#d9a441'; tg.beginPath(); tg.arc(0, 0, 14, 0, Math.PI * 2); tg.fill(); tg.restore();
    tg.strokeStyle = '#c9bca5'; tg.lineWidth = 3; tg.strokeRect(0, 0, 256, 256);
    const hf = add(new T.Mesh(new T.PlaneGeometry(cw, cl), std('#ffffff', 0.4, { map: texOf(tc, true, [cw / 0.4, cl / 0.4]), envMapIntensity: 0.4 })), [ccx, 0.002, ccz]); hf.rotation.x = -Math.PI / 2; hf.receiveShadow = true;
    const hcl = add(new T.Mesh(new T.PlaneGeometry(cw, cl), std('#f4ede2', 1)), [ccx, 3.3, ccz]); hcl.rotation.x = Math.PI / 2;
    wall(cl + 0.12, 3.3, [CX1 + 0.06, 1.65, ccz], Math.PI / 2, homeWallM);
    // tường trái có 2 cửa sổ
    const WZ = [-6.2, -7.8], WH0 = 0.9, WH1 = 2.25, ww = 1.0;
    const segs = [[cz0, WZ[0] + ww / 2], [WZ[0] - ww / 2, WZ[1] + ww / 2], [WZ[1] - ww / 2, cz1]];
    for (const [a, b] of segs) wall(a - b, 3.3, [CX0 - 0.06, 1.65, (a + b) / 2], Math.PI / 2, homeWallM);
    const frM = std('#5b3d27', 0.45), glM = new T.MeshStandardMaterial({ color: '#cfe6ee', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.18 });
    for (const z of WZ) {
      wall(ww, WH0, [CX0 - 0.06, WH0 / 2, z], Math.PI / 2, homeWallM); wall(ww, 3.3 - WH1, [CX0 - 0.06, (3.3 + WH1) / 2, z], Math.PI / 2, homeWallM);
      for (const y of [WH0, WH1, (WH0 + WH1) / 2]) add(box(0.1, 0.05, ww, frM), [CX0 - 0.02, y, z]);
      for (const dz of [-ww / 2, 0, ww / 2]) add(box(0.1, WH1 - WH0, 0.05, frM), [CX0 - 0.02, (WH0 + WH1) / 2, z + dz]);
      add(box(0.2, 0.04, ww + 0.12, std('#e9e0d2', 0.6)), [CX0 + 0.06, WH0 - 0.02, z]); // bậu cửa
      const g = add(new T.Mesh(new T.PlaneGeometry(ww, WH1 - WH0), glM), [CX0 - 0.03, (WH0 + WH1) / 2, z]); g.rotation.y = Math.PI / 2;
    }
    // giếng trời ngoài cửa sổ: cây xanh, sỏi
    const gc = mkCanvas(512, 256), gg = gc.getContext('2d'); const sk = gg.createLinearGradient(0, 0, 0, 256); sk.addColorStop(0, '#bfe2f2'); sk.addColorStop(0.55, '#e8f3ea'); sk.addColorStop(1, '#c9d9b8'); gg.fillStyle = sk; gg.fillRect(0, 0, 512, 256);
    let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 9; i++) { const x = 20 + i * 58 + rnd() * 20; gg.strokeStyle = '#6f8f3e'; gg.lineWidth = 5; gg.beginPath(); gg.moveTo(x, 256); gg.lineTo(x + rnd() * 10 - 5, 30 + rnd() * 40); gg.stroke(); }
    for (let i = 0; i < 260; i++) { const x = rnd() * 512, y = 40 + rnd() * 200; gg.fillStyle = ['#3f7a3a', '#5a9a45', '#2f6332', '#7bb35a', '#4c8a3c'][i % 5]; gg.beginPath(); gg.ellipse(x, y, 6 + rnd() * 16, 4 + rnd() * 8, rnd() * 3, 0, Math.PI * 2); gg.fill(); }
    for (let i = 0; i < 26; i++) { gg.fillStyle = ['#f5d547', '#f08aa0', '#ffffff'][i % 3]; gg.beginPath(); gg.arc(rnd() * 512, 120 + rnd() * 120, 3 + rnd() * 3, 0, Math.PI * 2); gg.fill(); }
    for (const x of [70, 250, 430]) { gg.fillStyle = '#a5553a'; gg.beginPath(); gg.moveTo(x - 30, 200); gg.lineTo(x + 30, 200); gg.lineTo(x + 22, 256); gg.lineTo(x - 22, 256); gg.fill(); }
    const gw = add(new T.Mesh(new T.PlaneGeometry(cl, 3.3), new T.MeshBasicMaterial({ map: texOf(gc) })), [CX0 - 0.9, 1.65, ccz]); gw.rotation.y = Math.PI / 2;
    const pb = add(new T.Mesh(new T.PlaneGeometry(0.9, cl), std('#b9b2a4', 0.95, { map: texOf(noiseCanvas('#b9b2a4', 60, 128), true, [3, 12]) })), [CX0 - 0.45, 0.0, ccz]); pb.rotation.x = -Math.PI / 2;
    const gl = new T.PointLight('#f2fff0', 0.6, 4.5, 2); gl.position.set(CX0 - 0.4, 2.2, ccz); scene.add(gl);
    // ốp gỗ chân tường bên phải, nẹp ngang
    add(box(0.02, 0.9, cl - 0.1, std('#d9c7ad', 0.7)), [CX1 - 0.01, 0.57, ccz]); add(box(0.035, 0.04, cl - 0.1, std('#9b7b5e', 0.45)), [CX1 - 0.02, 1.03, ccz]);
    for (const x of [CX0 + 0.01, CX1 - 0.01]) add(box(0.025, 0.12, cl, skirtM), [x, 0.06, ccz]);
    // tranh treo bên phải
    const art = (k) => { const c = mkCanvas(200, 140), a = c.getContext('2d');
      if (k === 0) { const g2 = a.createLinearGradient(0, 0, 0, 140); g2.addColorStop(0, '#f6b26b'); g2.addColorStop(1, '#fce5cd'); a.fillStyle = g2; a.fillRect(0, 0, 200, 140); a.fillStyle = '#5b6f8a'; for (const [x, h] of [[30, 70], [80, 95], [130, 60], [175, 85]]) { a.beginPath(); a.moveTo(x - 40, 120); a.lineTo(x, 120 - h); a.lineTo(x + 40, 120); a.fill(); } a.fillStyle = '#7fa7c9'; a.fillRect(0, 115, 200, 25); }
      else if (k === 1) { a.fillStyle = '#e9f1e4'; a.fillRect(0, 0, 200, 140); a.fillStyle = '#5c8f4e'; a.beginPath(); a.ellipse(70, 105, 55, 14, 0, 0, Math.PI * 2); a.fill(); a.fillStyle = '#f2a1b6'; for (let i = 0; i < 6; i++) { a.save(); a.translate(110, 70); a.rotate(i * 0.5 - 1.2); a.beginPath(); a.ellipse(0, -22, 9, 24, 0, 0, Math.PI * 2); a.fill(); a.restore(); } a.fillStyle = '#f5d547'; a.beginPath(); a.arc(110, 72, 7, 0, 7); a.fill(); }
      else { a.fillStyle = '#cfe3b5'; a.fillRect(0, 0, 200, 140); a.fillStyle = '#88b04b'; for (let y = 50; y < 140; y += 14) { a.fillRect(0, y, 200, 7); } a.fillStyle = '#f4f1de'; a.beginPath(); a.arc(160, 30, 16, 0, 7); a.fill(); a.fillStyle = '#3d5a3c'; a.fillRect(40, 30, 6, 30); a.beginPath(); a.ellipse(43, 28, 18, 10, 0, 0, 7); a.fill(); }
      return c; };
    [-5.9, -7.05, -8.2].forEach((z, k) => { add(box(0.035, 0.5, 0.7, std('#3b2a1e', 0.45)), [CX1 - 0.02, 1.75, z]); const pm = add(new T.Mesh(new T.PlaneGeometry(0.6, 0.42), std('#fff', 0.85, { map: texOf(art(k)) })), [CX1 - 0.04, 1.75, z]); pm.rotation.y = -Math.PI / 2; });
    // kệ giày, dép
    const scM = std('#8a5a3a', 0.55); shadowy(add(box(0.34, 0.5, 0.95, scM), [CX1 - 0.2, 0.25, -5.65]));
    add(box(0.01, 0.38, 0.42, std('#6f4a2d', 0.5)), [CX1 - 0.375, 0.27, -5.43]); add(box(0.01, 0.38, 0.42, std('#6f4a2d', 0.5)), [CX1 - 0.375, 0.27, -5.87]);
    [['#2b2d42', -5.35], ['#e76f51', -5.55], ['#f1faee', -5.8], ['#264653', -6.0]].forEach(([c, z], i) => { for (const dz of [-0.05, 0.05]) { const sh = add(box(0.26, 0.07, 0.09, std(c, 0.6)), [CX1 - 0.55 - (i % 2) * 0.05, 0.035, z + dz]); sh.rotation.y = 0.1 * i; } });
    HALL_BLOCKS.push([CX1 - 0.4, CX1, -6.15, -5.15]);
    // xe đạp dựng tường
    { const bk = new T.Group(), mtl = std('#1f6f8b', 0.35, { metalness: 0.5 }), tyre = std('#1a1a1a', 0.8);
      for (const dz of [-0.52, 0.52]) { const wh = new T.Mesh(new T.TorusGeometry(0.31, 0.022, 8, 28), tyre); wh.position.set(0, 0.33, dz); wh.rotation.y = Math.PI / 2; bk.add(wh); const hub = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.06, 8), mtl); hub.rotation.z = Math.PI / 2; hub.position.set(0, 0.33, dz); bk.add(hub); }
      const tube = (p1, p2, r = 0.016) => { const a = new T.Vector3(...p1), b = new T.Vector3(...p2), d = b.clone().sub(a); const c = new T.Mesh(new T.CylinderGeometry(r, r, d.length(), 6), mtl); c.position.copy(a).add(b).multiplyScalar(0.5); c.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); bk.add(c); };
      tube([0, 0.33, -0.52], [0, 0.36, -0.05]); tube([0, 0.36, -0.05], [0, 0.78, -0.1]); tube([0, 0.78, -0.1], [0, 0.82, 0.35]); tube([0, 0.36, -0.05], [0, 0.82, 0.35]); tube([0, 0.33, 0.52], [0, 0.82, 0.35]); tube([0, 0.33, -0.52], [0, 0.78, -0.1]);
      tube([0, 0.82, 0.35], [0, 1.0, 0.42]); tube([-0.22, 1.0, 0.42], [0.22, 1.0, 0.42], 0.014);
      const seat = new T.Mesh(new T.BoxGeometry(0.1, 0.04, 0.22), std('#2a2a2a', 0.7)); seat.position.set(0, 0.84, -0.12); bk.add(seat);
      const bsk = new T.Mesh(new T.BoxGeometry(0.28, 0.18, 0.22), std('#c9a46a', 0.85)); bsk.position.set(0, 0.95, 0.58); bk.add(bsk);
      bk.position.set(CX1 - 0.22, 0, -8.6); bk.rotation.z = -0.08; bk.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(bk);
      HALL_BLOCKS.push([CX1 - 0.45, CX1, -9.25, -7.95]); }
    // ghế dài gỗ dưới cửa sổ thứ nhất
    { const bM = std('#9a6a43', 0.55); HOME.oak.push(bM); shadowy(add(box(0.4, 0.05, 1.2, bM), [CX0 + 0.25, 0.44, WZ[0]])); for (const dz of [-0.5, 0.5]) shadowy(add(box(0.34, 0.42, 0.05, bM), [CX0 + 0.25, 0.21, WZ[0] + dz]));
      HALL_BLOCKS.push([CX0, CX0 + 0.45, WZ[0] - 0.62, WZ[0] + 0.62]); }
    // đèn thả trần
    for (const z of [-6.0, -8.0]) { add(box(0.008, 0.7, 0.008, std('#222', 0.5)), [ccx, 2.95, z]); const sh = add(new T.Mesh(new T.SphereGeometry(0.16, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), new T.MeshStandardMaterial({ color: '#f3e2c2', emissive: '#ffcf8a', emissiveIntensity: 0.9, roughness: 0.6, side: T.DoubleSide })), [ccx, 2.55, z]); sh.rotation.x = Math.PI;
      const pl = new T.PointLight('#ffd9a8', 0.55, 5, 2); pl.position.set(ccx, 2.35, z); scene.add(pl); }
  }
  { // phía sau nhà: hành lang dọc tường trái dẫn tới bếp, phòng bé Ngọc ôn thi lớp 12, phòng ngủ
    const rw = HX1 - HX0, rd = HZ1 - RZ2, rcx = (HX0 + HX1) / 2, rcz = (HZ1 + RZ2) / 2;
    const rwM = std('#f1e6d6', 0.95), roomA_M = std('#e3ecf4', 0.95), roomB_M = std('#f2e1df', 0.95); RWALLS.push(rwM, roomA_M, roomB_M);
    // sàn: gỗ ở hành lang và phòng, gạch men ở bếp
    const fl = add(new T.Mesh(new T.PlaneGeometry(rw, rd), homeFloorM), [rcx, 0.001, rcz]); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true;
    { const kc = mkCanvas(256, 256), kg = kc.getContext('2d'); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { kg.fillStyle = (x + y) % 2 ? '#e9e4dc' : '#cfd6d8'; kg.fillRect(x * 64, y * 64, 64, 64); kg.strokeStyle = '#b9b2a6'; kg.lineWidth = 2; kg.strokeRect(x * 64, y * 64, 64, 64); }
      const kt = texOf(kc, true, [(HX1 - CR1) / 1.2, (KZ0 - KZ1) / 1.2]); const kf = add(new T.Mesh(new T.PlaneGeometry(HX1 - CR1, KZ0 - KZ1), std('#ffffff', 0.35, { map: kt })), [(CR1 + HX1) / 2, 0.003, (KZ0 + KZ1) / 2]); kf.rotation.x = -Math.PI / 2; kf.receiveShadow = true; }
    const rc = add(new T.Mesh(new T.PlaneGeometry(rw, rd), std('#f6f0e6', 1)), [rcx, 3.3, rcz]); rc.rotation.x = Math.PI / 2;
    // tường ngoài
    wall(rd + 0.12, 3.3, [HX0, 1.65, rcz], Math.PI / 2, rwM); wall(rd + 0.12, 3.3, [HX1, 1.65, rcz], Math.PI / 2, rwM); wall(-4.23 - HX0, 1.15, [(HX0 - 4.23) / 2, 2.725, RZ2], 0, rwM); wall(0.16, 3.3, [HX0 + 0.05, 1.65, RZ2], 0, rwM); wall(HX1 + 4.23 + 0.06, 3.3, [(HX1 - 4.23 + 0.06) / 2, 1.65, RZ2], 0, rwM);
    // tường ngăn hành lang với các phòng, mỗi phòng một cửa
    const DW = 0.84, DH = 2.15; let zz = HZ1; const trimM = std('#7a5638', 0.5);
    for (const c of RDOORS.concat([null])) {
      const z0 = zz, z1 = c == null ? RZ2 : c + DW / 2; if (z0 - z1 > 0.02) wall(z0 - z1, 3.3, [CR1, 1.65, (z0 + z1) / 2], Math.PI / 2, rwM);
      if (c == null) break;
      wall(DW, 3.3 - DH, [CR1, DH + (3.3 - DH) / 2, c], Math.PI / 2, rwM); zz = c - DW / 2;
      for (const dz of [-DW / 2, DW / 2]) add(box(0.16, DH, 0.06, trimM), [CR1, DH / 2, c + dz]); add(box(0.16, 0.07, DW + 0.12, trimM), [CR1, DH + 0.035, c]);
      // cửa mở toang, không có cánh chắn tầm nhìn
    }
    for (const w of RZW) wall(HX1 - CR1, 3.3, [(CR1 + HX1) / 2, 1.65, w], 0, rwM);
    // tường bếp ốp gạch, tường phòng sơn màu riêng
    { const tc = mkCanvas(256, 128), tg = tc.getContext('2d'); tg.fillStyle = '#f7f4ee'; tg.fillRect(0, 0, 256, 128); tg.strokeStyle = '#d7d0c4'; tg.lineWidth = 2; for (let y = 0; y <= 128; y += 21) { tg.beginPath(); tg.moveTo(0, y); tg.lineTo(256, y); tg.stroke(); } for (let r = 0; r < 7; r++) for (let x = (r % 2) * 21; x < 256; x += 42) { tg.beginPath(); tg.moveTo(x, r * 21); tg.lineTo(x, r * 21 + 21); tg.stroke(); }
      const bs = add(box(0.02, 0.62, KZ0 - KZ1 - 0.1, std('#ffffff', 0.3, { map: texOf(tc, true, [3, 1]) })), [HX1 - 0.07, 1.22, (KZ0 + KZ1) / 2]); }
    add(box(0.015, 3.2, AZ0 - AZ1 - 0.04, roomA_M), [HX1 - 0.068, 1.65, (AZ0 + AZ1) / 2]); add(box(HX1 - CR1 - 0.14, 3.2, 0.015, roomA_M), [(CR1 + HX1) / 2, 1.65, AZ1 + 0.068]); add(box(HX1 - CR1 - 0.14, 3.2, 0.015, roomA_M), [(CR1 + HX1) / 2, 1.65, AZ0 - 0.068]);
    add(box(0.015, 3.2, BZ0 - RZ1 - 0.04, roomB_M), [HX1 - 0.068, 1.65, (BZ0 + RZ1) / 2]); add(box(HX1 - CR1 - 0.14, 3.2, 0.015, roomB_M), [(CR1 + HX1) / 2, 1.65, RZ1 + 0.068]);
    // ốp chân tường
    for (const [w, p, ry] of [[rd, [HX0 + 0.07, 0.06, rcz], Math.PI / 2], [rd, [CR1 - 0.07, 0.06, rcz], Math.PI / 2], [HZ1 - RZ1, [HX1 - 0.07, 0.06, (HZ1 + RZ1) / 2], Math.PI / 2], [HX1 - CR1, [(CR1 + HX1) / 2, 0.06, RZ1 + 0.07], 0]]) { const m = add(box(w, 0.12, 0.025, skirtM), p); m.rotation.y = ry; }
    // cửa sổ tường phải nhìn ra vườn sau
    const vc = mkCanvas(256, 256), vg = vc.getContext('2d'); { const sk = vg.createLinearGradient(0, 0, 0, 256); sk.addColorStop(0, '#a9d6ee'); sk.addColorStop(0.6, '#dcefe6'); sk.addColorStop(1, '#7fae62'); vg.fillStyle = sk; vg.fillRect(0, 0, 256, 256); for (let i = 0; i < 14; i++) { vg.fillStyle = ['#4f8a3c', '#6aa84f', '#3d7533'][i % 3]; vg.beginPath(); vg.arc((i * 47) % 256, 150 + (i * 31) % 70, 30 + (i % 4) * 9, 0, 7); vg.fill(); } vg.fillStyle = '#8a5a3a'; vg.fillRect(60, 170, 10, 86); vg.fillRect(190, 160, 12, 96); }
    const viewM = new T.MeshBasicMaterial({ map: texOf(vc) }), frameM = std('#6b4a32', 0.5), glassM = new T.MeshStandardMaterial({ color: lin('#dff1fa'), roughness: 0.05, transparent: true, opacity: 0.18, depthWrite: false });
    for (const zc of [(KZ0 + KZ1) / 2 + 0.2, (BZ0 + RZ1) / 2 + 0.35]) {
      const wy = zc === (KZ0 + KZ1) / 2 + 0.2 ? 1.95 : 1.7, ww = 1.0, wh = zc === (KZ0 + KZ1) / 2 + 0.2 ? 0.8 : 1.1;
      const v = add(new T.Mesh(new T.PlaneGeometry(ww, wh), viewM), [HX1 - 0.075, wy, zc]); v.rotation.y = -Math.PI / 2;
      const g = add(new T.Mesh(new T.PlaneGeometry(ww, wh), glassM), [HX1 - 0.1, wy, zc]); g.rotation.y = -Math.PI / 2;
      for (const [a, b, c, d] of [[0.06, wh + 0.1, 0.06, [0, 0, -ww / 2]], [0.06, wh + 0.1, 0.06, [0, 0, ww / 2]], [0.06, 0.06, ww, [0, wh / 2, 0]], [0.06, 0.06, ww, [0, -wh / 2, 0]], [0.04, wh, 0.04, [0, 0, 0]], [0.2, 0.04, ww + 0.14, [-0.07, -wh / 2 - 0.04, 0]]]) add(box(a, b, c, frameM), [HX1 - 0.1 + d[0], wy + d[1], zc + d[2]]);
    }
    // đèn trần mỗi phòng
    for (const [x, z, col] of [[(HX0 + CR1) / 2, HZ1 - 2.4, '#ffe2b8'], [(HX0 + CR1) / 2, HZ1 - 7.0, '#ffe2b8'], [(CR1 + HX1) / 2, (KZ0 + KZ1) / 2, '#fff4e2'], [(CR1 + HX1) / 2, (AZ0 + AZ1) / 2, '#f4f7ff'], [(CR1 + HX1) / 2, (BZ0 + RZ1) / 2, '#ffe0c2']]) {
      const l = new T.PointLight(col, 0.55, 5.5, 1.6); l.position.set(x, 2.95, z); scene.add(l);
      add(cyl(0.2, 0.22, 0.05, new T.MeshStandardMaterial({ color: lin('#fffaf0'), emissive: lin(col), emissiveIntensity: 0.9 }), 24), [x, 3.27, z]);
    }
    // ----- bếp -----
    const kz = (KZ0 + KZ1) / 2, cabM = std('#efe9df', 0.5), topM = std('#5d5a57', 0.25), doorM = std('#c8b49a', 0.45), metalM = std('#c9ccd0', 0.25, { metalness: 0.85 }), blackM = std('#151515', 0.2);
    shadowy(add(box(0.6, 0.86, 1.9, cabM), [HX1 - 0.32, 0.43, kz])); add(box(0.64, 0.04, 1.95, topM), [HX1 - 0.33, 0.88, kz]);
    for (let i = 0; i < 4; i++) { add(box(0.01, 0.7, 0.44, doorM), [HX1 - 0.625, 0.43, kz - 0.71 + i * 0.475]); add(box(0.02, 0.02, 0.12, metalM), [HX1 - 0.64, 0.72, kz - 0.71 + i * 0.475]); }
    shadowy(add(box(0.36, 0.66, 1.9, cabM), [HX1 - 0.2, 1.9, kz])); for (let i = 0; i < 4; i++) add(box(0.01, 0.6, 0.44, doorM), [HX1 - 0.385, 1.9, kz - 0.71 + i * 0.475]);
    add(box(0.5, 0.012, 0.42, blackM), [HX1 - 0.33, 0.906, kz + 0.45]); for (const dz of [-0.1, 0.1]) { const r = add(new T.Mesh(new T.TorusGeometry(0.06, 0.008, 6, 20), metalM), [HX1 - 0.33, 0.915, kz + 0.45 + dz]); r.rotation.x = Math.PI / 2; }
    { const pot = add(cyl(0.11, 0.1, 0.12, metalM, 20), [HX1 - 0.33, 0.98, kz + 0.55]); pot.castShadow = true; add(cyl(0.115, 0.115, 0.01, metalM, 20), [HX1 - 0.33, 1.045, kz + 0.55]); }
    add(box(0.42, 0.02, 0.5, metalM), [HX1 - 0.33, 0.895, kz - 0.4]); add(box(0.34, 0.12, 0.4, std('#8f969c', 0.2, { metalness: 0.9 })), [HX1 - 0.33, 0.84, kz - 0.4]);
    { const f1 = add(cyl(0.015, 0.015, 0.3, metalM, 10), [HX1 - 0.12, 1.05, kz - 0.4]); const f2 = add(cyl(0.012, 0.012, 0.16, metalM, 10), [HX1 - 0.2, 1.19, kz - 0.4]); f2.rotation.z = Math.PI / 2; }
    shadowy(add(box(0.46, 0.08, 0.62, metalM), [HX1 - 0.27, 1.52, kz + 0.45])); add(box(0.4, 0.01, 0.56, std('#3a3a3a', 0.5)), [HX1 - 0.27, 1.475, kz + 0.45]); // máy hút mùi inox
    shadowy(add(cyl(0.12, 0.12, 0.22, std('#f5f1ea', 0.3), 20), [HX1 - 0.3, 1.01, kz + 0.02])); add(cyl(0.1, 0.12, 0.04, std('#e05a3a', 0.4), 20), [HX1 - 0.3, 1.14, kz + 0.02]); // nồi cơm điện
    for (const [c, dz] of [['#7a3b1c', -0.75], ['#c8a03a', -0.68], ['#2f6b3a', -0.61]]) add(cyl(0.025, 0.03, 0.2, std(c, 0.2, { transparent: true, opacity: 0.85 }), 10), [HX1 - 0.5, 1.0, kz + dz]);
    add(box(0.28, 0.02, 0.38, std('#b7834f', 0.6)), [HX1 - 0.4, 0.91, kz - 0.05]); // thớt
    { const fr = shadowy(add(box(0.68, 1.75, 0.66, std('#e9ecef', 0.25, { metalness: 0.3 })), [-3.55, 0.875, KZ1 + 0.36])); add(box(0.01, 0.02, 1.7, blackM), [-3.21, 1.15, KZ1 + 0.36]).rotation.x = 0; add(box(0.03, 0.5, 0.03, metalM), [-3.2, 1.45, KZ1 + 0.12]); add(box(0.03, 0.35, 0.03, metalM), [-3.2, 0.75, KZ1 + 0.12]);
      for (let i = 0; i < 5; i++) add(box(0.005, 0.06, 0.05, std(PAL[(i * 3) % PAL.length], 0.5)), [-3.205, 1.3 + (i % 2) * 0.1, KZ1 + 0.45 + i * 0.07]); } // tủ lạnh, nam châm
    { const tb = std('#a6764c', 0.5); HOME.oak.push(tb); shadowy(add(box(0.9, 0.04, 0.6, tb), [-2.7, 0.74, kz + 0.1])); for (const [dx, dz] of [[-0.4, -0.25], [0.4, -0.25], [-0.4, 0.25], [0.4, 0.25]]) add(box(0.04, 0.72, 0.04, tb), [-2.7 + dx, 0.36, kz + 0.1 + dz]);
      for (const dz of [-0.45, 0.45]) { shadowy(add(cyl(0.16, 0.16, 0.035, tb, 18), [-2.7, 0.45, kz + 0.1 + dz])); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.6; add(cyl(0.015, 0.015, 0.44, tb, 6), [-2.7 + Math.cos(a) * 0.11, 0.22, kz + 0.1 + dz + Math.sin(a) * 0.11]); } }
      const bowl = add(sph(0.12, std('#f3efe6', 0.3), 18, 10), [-2.7, 0.78, kz + 0.1]); bowl.scale.y = 0.45; for (let i = 0; i < 5; i++) add(sph(0.04, std(['#f2c14e', '#e85d3a', '#7fb800', '#f2c14e', '#d7263d'][i], 0.5), 10, 8), [-2.7 + Math.cos(i * 1.3) * 0.05, 0.83, kz + 0.1 + Math.sin(i * 1.3) * 0.05]); }
    REAR_BLOCKS.push([HX1 - 0.66, HX1, kz - 0.97, kz + 0.97], [-3.9, -3.2, KZ1, KZ1 + 0.7], [-3.15, -2.25, kz - 0.2, kz + 0.4]);
    // ----- phòng bé Ngọc lớp 12 đang ôn thi -----
    const az = (AZ0 + AZ1) / 2, dM = std('#f4efe6', 0.5);
    shadowy(add(box(0.6, 0.04, 1.2, dM), [HX1 - 0.37, 0.72, az])); for (const dz of [-0.56, 0.56]) add(box(0.56, 0.7, 0.03, dM), [HX1 - 0.37, 0.35, az + dz]);
    shadowy(add(box(0.26, 0.03, 1.1, dM), [HX1 - 0.2, 1.22, az])); // kệ trên bàn
    for (let i = 0; i < 12; i++) { const h = 0.18 + (i * 7 % 5) * 0.015; add(box(0.17, h, 0.03 + (i % 3) * 0.008, std(PAL[(i * 5 + 2) % PAL.length], 0.7)), [HX1 - 0.2, 1.235 + h / 2, az - 0.5 + i * 0.075]); }
    for (let i = 0; i < 4; i++) add(box(0.21, 0.035, 0.29, std(['#3a6ea5', '#c44536', '#f2f2f2', '#2a9d8f'][i], 0.7)), [HX1 - 0.28, 0.757 + i * 0.036, az + 0.42]).rotation.y = (i - 1.5) * 0.12; // chồng sách đề thi
    { const ob = add(box(0.3, 0.012, 0.42, std('#fbfaf6', 0.8)), [HX1 - 0.48, 0.748, az - 0.08]); ob.rotation.y = 0.1; const pen = add(cyl(0.004, 0.004, 0.14, std('#1d3557', 0.4), 6), [HX1 - 0.52, 0.76, az + 0.12]); pen.rotation.z = Math.PI / 2; pen.rotation.y = 0.6; }
    { const lp = std('#2f3a4a', 0.35); add(cyl(0.06, 0.07, 0.02, lp, 16), [HX1 - 0.25, 0.75, az - 0.45]); const arm = add(cyl(0.008, 0.008, 0.36, lp, 8), [HX1 - 0.27, 0.93, az - 0.45]); arm.rotation.z = 0.25; const sh = add(cyl(0.035, 0.07, 0.08, lp, 16, true), [HX1 - 0.36, 1.08, az - 0.4]); sh.rotation.z = 0.9;
      const ll = new T.PointLight('#fff1d6', 0.35, 1.6, 2); ll.position.set(HX1 - 0.42, 0.98, az - 0.35); scene.add(ll); }
    add(cyl(0.035, 0.03, 0.1, std('#e9c46a', 0.6), 12), [HX1 - 0.2, 0.79, az + 0.12]); for (let i = 0; i < 4; i++) add(cyl(0.004, 0.004, 0.14, std(PAL[i * 3], 0.5), 6), [HX1 - 0.2 + (i - 1.5) * 0.008, 0.86, az + 0.12]); // ống bút
    add(cyl(0.03, 0.03, 0.2, std('#8ecae6', 0.1, { transparent: true, opacity: 0.6 }), 12), [HX1 - 0.55, 0.84, az + 0.45]); // bình nước
    { // bảng đếm ngày ôn thi và giấy ghi chú
      const bc = mkCanvas(512, 256), bg = bc.getContext('2d'); bg.fillStyle = '#fdfdfb'; bg.fillRect(0, 0, 512, 256); bg.strokeStyle = '#9aa3ad'; bg.lineWidth = 10; bg.strokeRect(5, 5, 502, 246);
      bg.fillStyle = '#c1121f'; bg.font = '800 46px Arial'; bg.textAlign = 'center'; bg.fillText('Ôn thi THPT 2027', 256, 66); bg.fillStyle = '#1d3557'; bg.font = '700 34px Arial'; bg.fillText('Quyết tâm đỗ đại học!', 256, 122);
      bg.fillStyle = '#2a9d8f'; bg.font = '600 28px Arial'; bg.fillText('sin²x + cos²x = 1     Δ = b² − 4ac', 256, 180); bg.fillStyle = '#6d597a'; bg.fillText('Toán · Văn · Anh · Lý · Hóa', 256, 226);
      const b = add(new T.Mesh(new T.PlaneGeometry(1.1, 0.55), std('#ffffff', 0.6, { map: texOf(bc) })), [HX1 - 0.08, 1.85, az]); b.rotation.y = -Math.PI / 2;
      for (let i = 0; i < 6; i++) { const n = add(new T.Mesh(new T.PlaneGeometry(0.08, 0.08), std(['#ffe066', '#ffadad', '#a0e7e5', '#caffbf'][i % 4], 0.8)), [HX1 - 0.075, 1.35 + (i % 2) * 0.1, az - 0.58 - (i >> 1) * 0.0 + (i - 2.5) * 0.0]); n.rotation.y = -Math.PI / 2; n.position.z = az + 0.62 + (i % 3) * 0.1; n.rotation.x = (i - 2) * 0.05; }
    }
    { const cm = std('#3a3f47', 0.5); shadowy(add(box(0.44, 0.05, 0.44, std('#4a6fa5', 0.7)), [NGOC_SPOT[0], 0.45, NGOC_SPOT[1]])); add(box(0.05, 0.45, 0.42, cm), [NGOC_SPOT[0] - 0.22, 0.72, NGOC_SPOT[1]]); add(cyl(0.025, 0.025, 0.4, cm, 8), [NGOC_SPOT[0], 0.22, NGOC_SPOT[1]]);
      for (let k = 0; k < 5; k++) { const a = k * Math.PI * 0.4; const l = add(box(0.26, 0.02, 0.03, cm), [NGOC_SPOT[0] + Math.cos(a) * 0.12, 0.04, NGOC_SPOT[1] + Math.sin(a) * 0.12]); l.rotation.y = -a; } }
    { const bf = std('#d9c3a5', 0.6); shadowy(add(box(2.0, 0.32, 0.9, bf), [-3.0, 0.16, AZ1 + 0.47])); shadowy(add(box(1.96, 0.12, 0.86, std('#f7f7fb', 0.85)), [-3.0, 0.38, AZ1 + 0.47])); shadowy(add(box(1.0, 0.1, 0.88, std('#9bc1e6', 0.85)), [-2.5, 0.47, AZ1 + 0.47]));
      const pw = add(box(0.3, 0.09, 0.55, std('#ffffff', 0.9)), [-3.8, 0.49, AZ1 + 0.47]); pw.castShadow = true; add(box(0.05, 0.75, 0.92, bf), [-4.02, 0.375, AZ1 + 0.47]);
      const bear = add(sph(0.1, std('#c69c6d', 0.9), 12, 10), [-3.55, 0.54, AZ1 + 0.3]); bear.scale.y = 1.1; add(sph(0.07, std('#c69c6d', 0.9), 12, 10), [-3.55, 0.69, AZ1 + 0.3]); }
    { const sm = std('#b08158', 0.5); HOME.oak.push(sm); shadowy(add(box(0.85, 1.8, 0.3, sm), [-3.4, 0.9, AZ0 - 0.17])); for (let r = 0; r < 4; r++) { add(box(0.8, 0.02, 0.27, sm), [-3.4, 0.4 + r * 0.42, AZ0 - 0.18]); for (let i = 0; i < 9; i++) { const h = 0.2 + ((i + r) % 4) * 0.03; add(box(0.07, h, 0.2, std(PAL[(i * 3 + r * 5) % PAL.length], 0.7)), [-3.75 + i * 0.085, 0.41 + r * 0.42 + h / 2, AZ0 - 0.2]); } } }
    { const bag = add(box(0.3, 0.38, 0.16, std('#264653', 0.7)), [NGOC_SPOT[0] - 0.5, 0.19, NGOC_SPOT[1] + 0.45]); bag.castShadow = true; bag.rotation.y = 0.4; } // cặp sách
    REAR_BLOCKS.push([HX1 - 0.7, HX1, az - 0.62, az + 0.62], [-4.05, -1.98, AZ1, AZ1 + 0.95], [-3.85, -2.95, AZ0 - 0.35, AZ0], [NGOC_SPOT[0] - 0.3, NGOC_SPOT[0] + 0.3, NGOC_SPOT[1] - 0.3, NGOC_SPOT[1] + 0.3]);
    // ----- phòng ngủ -----
    const bz = (BZ0 + RZ1) / 2;
    { const fw = std('#7b4f33', 0.5); HOME.oak.push(fw); shadowy(add(box(2.0, 0.35, 1.6, fw), [HX1 - 1.05, 0.175, bz - 0.2])); shadowy(add(box(1.95, 0.18, 1.55, std('#fbf8f2', 0.85)), [HX1 - 1.05, 0.44, bz - 0.2])); shadowy(add(box(1.2, 0.08, 1.57, std('#d1495b', 0.85)), [HX1 - 1.35, 0.55, bz - 0.2]));
      add(box(0.06, 1.0, 1.66, fw), [HX1 - 0.06, 0.6, bz - 0.2]); for (const dz of [-0.42, 0.42]) add(box(0.3, 0.1, 0.55, std('#ffffff', 0.9)), [HX1 - 0.28, 0.58, bz - 0.2 + dz]);
      shadowy(add(box(1.3, 2.0, 0.56, fw), [-3.3, 1.0, RZ1 + 0.3])); add(box(0.01, 1.9, 0.01, blackM), [-3.3, 1.0, RZ1 + 0.585]); for (const dx of [-0.06, 0.06]) add(box(0.02, 0.18, 0.02, metalM), [-3.3 + dx, 1.05, RZ1 + 0.6]);
      shadowy(add(box(0.45, 0.5, 0.4, fw), [HX1 - 0.3, 0.25, bz + 0.85])); add(cyl(0.08, 0.1, 0.2, std('#f4e3c1', 0.7), 16), [HX1 - 0.3, 0.6, bz + 0.85]); // tủ đầu giường, đèn ngủ
      const fan = new T.Group(), fm = std('#f2f2f2', 0.4); fan.add(add(cyl(0.16, 0.18, 0.04, fm, 20), [0, 0.02, 0], fan)); fan.add(add(cyl(0.015, 0.015, 1.0, fm, 8), [0, 0.52, 0], fan)); const hd = add(cyl(0.2, 0.2, 0.06, std('#8ecae6', 0.3, { transparent: true, opacity: 0.7 }), 24), [0, 1.08, 0.04], fan); hd.rotation.x = Math.PI / 2; fan.position.set(-3.7, 0, bz + 0.6); fan.rotation.y = 2.2; scene.add(fan);
      const ph = mkCanvas(256, 192), pg = ph.getContext('2d'); pg.fillStyle = '#f4e9d8'; pg.fillRect(0, 0, 256, 192); pg.fillStyle = '#c9a463'; pg.fillRect(0, 0, 256, 12); pg.fillRect(0, 180, 256, 12); pg.fillStyle = '#7fae62'; pg.fillRect(12, 110, 232, 70); pg.fillStyle = '#9fcbe8'; pg.fillRect(12, 12, 232, 98); for (let i = 0; i < 4; i++) { pg.fillStyle = ['#d1495b', '#264653', '#e9c46a', '#2a9d8f'][i]; pg.fillRect(50 + i * 44, 80, 30, 70); pg.fillStyle = '#e8c4a0'; pg.beginPath(); pg.arc(65 + i * 44, 68, 15, 0, 7); pg.fill(); }
      const pic = add(new T.Mesh(new T.PlaneGeometry(0.9, 0.68), std('#ffffff', 0.6, { map: texOf(ph) })), [HX1 - 0.09, 1.75, bz - 0.2]); pic.rotation.y = -Math.PI / 2; add(box(0.03, 0.76, 0.98, std('#8a6a3a', 0.5)), [HX1 - 0.1, 1.75, bz - 0.2]); } // ảnh gia đình vẽ tay
    REAR_BLOCKS.push([HX1 - 2.1, HX1, bz - 1.05, bz + 0.62], [-3.98, -2.62, RZ1, RZ1 + 0.6], [HX1 - 0.55, HX1, bz + 0.62, bz + 1.08], [-3.9, -3.5, bz + 0.4, bz + 0.8]);
    // ----- hành lang sau: tranh, kệ giày dép, thảm -----
    { const run = mkCanvas(128, 512), rg = run.getContext('2d'); rg.fillStyle = '#6d2e46'; rg.fillRect(0, 0, 128, 512); rg.strokeStyle = '#e8c88f'; rg.lineWidth = 6; rg.strokeRect(10, 10, 108, 492); for (let y = 40; y < 480; y += 48) { rg.fillStyle = '#e8c88f'; rg.beginPath(); rg.moveTo(64, y); rg.lineTo(84, y + 20); rg.lineTo(64, y + 40); rg.lineTo(44, y + 20); rg.fill(); }
      const r = add(new T.Mesh(new T.PlaneGeometry(0.6, rd - 1.0), std('#ffffff', 0.95, { map: texOf(run) })), [(HX0 + CR1) / 2, 0.006, rcz]); r.rotation.x = -Math.PI / 2; r.receiveShadow = true; }
    for (let i = 0; i < 3; i++) { const pc = mkCanvas(160, 200), pg = pc.getContext('2d'); pg.fillStyle = ['#f1e3c8', '#dbe8f1', '#f3dede'][i]; pg.fillRect(0, 0, 160, 200); pg.fillStyle = ['#2a9d8f', '#e76f51', '#3a86ff'][i]; pg.beginPath(); pg.arc(80, 90 + i * 6, 46 - i * 6, 0, 7); pg.fill(); pg.fillStyle = '#264653'; pg.fillRect(20, 150, 120, 14);
      const p = add(new T.Mesh(new T.PlaneGeometry(0.4, 0.5), std('#ffffff', 0.6, { map: texOf(pc) })), [HX0 + 0.075, 1.6, HZ1 - 1.2 - i * 1.8]); p.rotation.y = Math.PI / 2; add(box(0.02, 0.56, 0.46, std('#3b2a20', 0.5)), [HX0 + 0.07, 1.6, HZ1 - 1.2 - i * 1.8]); }
  }
  { // góc đồ đá banh: áo đá banh, áo khoác treo tường, kệ giày đá banh, rổ banh (mẫu chung, không logo đội nào)
    const FZ = W - 0.075;
    function jersey(base, alt, num, style, jacket) {
      const c = mkCanvas(256, 320), g = c.getContext('2d');
      g.beginPath(); g.moveTo(84, 14); g.quadraticCurveTo(128, 40, 172, 14); g.lineTo(242, 50); g.lineTo(jacket ? 250 : 236, jacket ? 250 : 118); g.lineTo(jacket ? 214 : 200, jacket ? 254 : 124); g.lineTo(200, 306); g.lineTo(56, 306); g.lineTo(56, jacket ? 254 : 124); g.lineTo(jacket ? 6 : 20, jacket ? 250 : 118); g.lineTo(14, 50); g.closePath();
      g.save(); g.clip(); g.fillStyle = base; g.fillRect(0, 0, 256, 320);
      g.fillStyle = alt; if (style === 0) for (let x = 64; x < 200; x += 36) g.fillRect(x, 0, 16, 320); else if (style === 1) { g.fillRect(0, 120, 256, 34); } else if (style === 2) { g.fillRect(0, 0, 256, 20); g.fillRect(14, 50, 46, 70); g.fillRect(196, 50, 46, 70); }
      if (jacket) { g.fillStyle = alt; g.fillRect(0, 60, 256, 14); g.fillRect(6, 230, 60, 22); g.fillRect(190, 230, 60, 22); g.fillStyle = '#d0d4d8'; g.fillRect(126, 30, 4, 280); }
      const sh = g.createLinearGradient(0, 0, 256, 0); sh.addColorStop(0, 'rgba(0,0,0,.18)'); sh.addColorStop(0.5, 'rgba(255,255,255,.08)'); sh.addColorStop(1, 'rgba(0,0,0,.18)'); g.fillStyle = sh; g.fillRect(0, 0, 256, 320); g.restore();
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3; g.stroke();
      g.fillStyle = alt; g.beginPath(); g.moveTo(96, 18); g.lineTo(128, 52); g.lineTo(160, 18); g.lineTo(150, 14); g.lineTo(128, 38); g.lineTo(106, 14); g.fill();
      if (!jacket) { g.fillStyle = style === 0 ? '#ffffff' : alt; g.font = '900 96px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 5; g.strokeText(num, 128, 210); g.fillText(num, 128, 210); g.font = '800 26px Arial'; g.fillText('ANH SƠN', 128, 120); }
      const m = new T.Mesh(new T.PlaneGeometry(0.5, 0.62), std('#ffffff', 0.85, { map: texOf(c), transparent: true, alphaTest: 0.5, side: T.DoubleSide })); m.castShadow = true; return m;
    }
    const hookM = std('#3a3a3a', 0.4, { metalness: 0.6 });
    const hang = (m, x, y) => { m.position.set(x, y, FZ - 0.01); m.rotation.y = Math.PI; scene.add(m); const h = add(new T.Mesh(new T.TorusGeometry(0.03, 0.005, 6, 12, Math.PI), hookM), [x, y + 0.33, FZ - 0.02]); const rod = add(box(0.42, 0.012, 0.012, hookM), [x, y + 0.3, FZ - 0.02]); };
    [['#c1121f', '#ffffff', '7', 0], ['#ffd60a', '#1d3557', '10', 2], ['#1d3557', '#e9c46a', '9', 1], ['#2a9d8f', '#ffffff', '11', 0]].forEach(([a, b, n, st], i) => hang(jersey(a, b, n, st), 1.55 + i * 0.7, 2.2));
    hang(jersey('#111111', '#ff7a00', '', 0, 1), -3.0, 2.35); hang(jersey('#f1faee', '#3a86ff', '8', 1), -2.3, 2.35); hang(jersey('#6a040f', '#ffba08', '', 0, 1), -1.6, 2.35);
    { const sc = mkCanvas(512, 96), sg = sc.getContext('2d'); sg.fillStyle = '#1b4332'; sg.fillRect(0, 0, 512, 96); sg.strokeStyle = '#ffffff'; sg.lineWidth = 4; sg.strokeRect(8, 8, 496, 80); sg.beginPath(); sg.arc(256, 48, 22, 0, 7); sg.moveTo(256, 8); sg.lineTo(256, 88); sg.stroke();
      sg.fillStyle = '#ffffff'; sg.font = '900 32px Arial'; sg.textAlign = 'center'; sg.textBaseline = 'middle'; sg.fillText('ĐỒ ĐÁ BANH', 122, 50); sg.fillText('GIÀY · BANH', 392, 50);
      const sign = add(new T.Mesh(new T.PlaneGeometry(1.6, 0.3), std('#ffffff', 0.6, { map: texOf(sc) })), [2.95, 2.85, FZ - 0.01]); sign.rotation.y = Math.PI; }
    // kệ giày đá banh gắn tường
    const bootCols = ['#ff3c7e', '#36d1dc', '#f9ed32', '#ffffff', '#ff7a00', '#7d3cff', '#00c853', '#ff1744', '#2979ff'];
    function boot(col) {
      const g = new T.Group(), up = std(col, 0.35), dark = std('#151515', 0.5);
      const sole = box(0.27, 0.02, 0.09, dark); sole.position.y = 0.01; g.add(sole);
      const u = sph(0.06, up, 18, 12); u.scale.set(2.15, 0.85, 0.72); u.position.set(0.0, 0.05, 0); g.add(u);
      const heel = cyl(0.04, 0.045, 0.08, up, 14); heel.position.set(-0.09, 0.07, 0); g.add(heel); const col2 = cyl(0.035, 0.035, 0.012, dark, 14); col2.position.set(-0.09, 0.115, 0); g.add(col2);
      const sw = box(0.12, 0.015, 0.002, std('#ffffff', 0.4)); sw.position.set(0.0, 0.05, 0.044); sw.rotation.z = 0.25; g.add(sw);
      for (const [dx, dz] of [[0.09, 0.025], [0.09, -0.025], [0.03, 0.03], [0.03, -0.03], [-0.09, 0.025], [-0.09, -0.025]]) { const st = cyl(0.008, 0.006, 0.012, std('#d0d0d0', 0.3), 6); st.position.set(dx, -0.004, dz); g.add(st); }
      g.traverse(o => o.isMesh && (o.castShadow = true)); return g;
    }
    const shM = std('#e8e2d8', 0.5);
    for (let r = 0; r < 3; r++) { const y = 0.95 + r * 0.34; shadowy(add(box(0.9, 0.025, 0.24, shM), [-1.55, y, W - 0.18])); for (const sx of [-0.43, 0.43]) add(box(0.02, 0.06, 0.2, hookM), [-1.55 + sx, y - 0.04, W - 0.17]);
      for (let k = 0; k < 2; k++) for (const dz of [-0.05, 0.05]) { const b = boot(bootCols[(r * 3 + k) % bootCols.length]); b.position.set(-1.78 + k * 0.45 + (dz > 0 ? 0.02 : 0), y + 0.013, W - 0.18 + dz); b.rotation.y = Math.PI / 2 + 0.25; scene.add(b); } }
    // banh: banh đá, banh futsal, bóng rổ, bóng chuyền
    function ballTex(kind) {
      const c = mkCanvas(256, 128), g = c.getContext('2d');
      if (kind === 0) { g.fillStyle = '#fafafa'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#1a1a1a'; g.fillRect(0, 0, 256, 9); g.fillRect(0, 119, 256, 9);
        for (const [lat, l0] of [[26.6, 0], [-26.6, 36]]) for (let k = 0; k < 5; k++) { const lon = l0 + k * 72, x = lon / 360 * 256, y = (90 - lat) / 180 * 128; g.save(); g.translate(x, y); g.scale(1 / Math.cos(lat * Math.PI / 180), 1); g.beginPath(); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 - Math.PI / 2; g.lineTo(Math.cos(a) * 12, Math.sin(a) * 12); } g.fill(); g.restore(); if (x < 20) { g.save(); g.translate(x + 256, y); g.scale(1.12, 1); g.beginPath(); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 - Math.PI / 2; g.lineTo(Math.cos(a) * 12, Math.sin(a) * 12); } g.fill(); g.restore(); } }
        g.strokeStyle = '#9a9a9a'; g.lineWidth = 1; for (let i = 0; i < 40; i++) { g.beginPath(); g.moveTo((i * 37) % 256, (i * 23) % 128); g.lineTo((i * 37 + 20) % 256, (i * 23 + 14) % 128); g.stroke(); } }
      else if (kind === 1) { g.fillStyle = '#ffe014'; g.fillRect(0, 0, 256, 128); g.strokeStyle = '#1d4ed8'; g.lineWidth = 12; for (let k = 0; k < 3; k++) { g.beginPath(); for (let x = 0; x <= 256; x += 4) g.lineTo(x, 64 + Math.sin(x / 256 * Math.PI * 4 + k * 2) * 30 + (k - 1) * 18); g.stroke(); } }
      else if (kind === 2) { g.fillStyle = '#d9692a'; g.fillRect(0, 0, 256, 128); for (let i = 0; i < 1500; i++) { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(Math.random() * 256, Math.random() * 128, 1.5, 1.5); } g.strokeStyle = '#1a1a1a'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 64); g.lineTo(256, 64); for (const x of [0, 64, 128, 192, 256]) { g.moveTo(x, 0); g.lineTo(x, 128); } g.stroke(); }
      else { const cols = ['#ffffff', '#ffd60a', '#1d4ed8']; for (let k = 0; k < 6; k++) { g.fillStyle = cols[k % 3]; g.fillRect(0, k * 128 / 6, 256, 128 / 6 + 1); } g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 2; for (let k = 1; k < 6; k++) { g.beginPath(); g.moveTo(0, k * 128 / 6); g.lineTo(256, k * 128 / 6); g.stroke(); } }
      return texOf(c);
    }
    const BT = [0, 1, 2, 3].map(ballTex), BR = [0.11, 0.1, 0.12, 0.105];
    const ball = (k, p) => { const m = add(new T.Mesh(new T.SphereGeometry(BR[k], 28, 18), std('#ffffff', k === 2 ? 0.75 : 0.35, { map: BT[k] })), p); m.rotation.set(Math.random() * 3, Math.random() * 3, 0); m.castShadow = true; return m; };
    // rổ lưới đựng banh
    const bx = -2.75, bz = W - 0.45; { const wm = std('#2f2f2f', 0.4, { metalness: 0.7 }); add(new T.Mesh(new T.TorusGeometry(0.32, 0.01, 6, 32), wm), [bx, 0.62, bz]).rotation.x = Math.PI / 2; add(new T.Mesh(new T.TorusGeometry(0.32, 0.01, 6, 32), wm), [bx, 0.05, bz]).rotation.x = Math.PI / 2;
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; add(cyl(0.006, 0.006, 0.57, wm, 4), [bx + Math.cos(a) * 0.32, 0.335, bz + Math.sin(a) * 0.32]); }
      add(new T.Mesh(new T.CylinderGeometry(0.32, 0.32, 0.57, 24, 6, true), new T.MeshStandardMaterial({ color: lin('#202020'), wireframe: true })), [bx, 0.335, bz]);
      [[0, -0.12, 0.16, -0.1], [1, 0.12, 0.15, 0.06], [2, 0.0, 0.17, 0.14], [3, -0.1, 0.38, 0.08], [0, 0.11, 0.37, -0.1], [1, 0.0, 0.58, 0.0]].forEach(([k, dx, y, dz]) => ball(k, [bx + dx, y, bz + dz])); }
    // vài trái banh trên sàn và túi lưới treo tường
    ball(0, [-1.95, 0.11, W - 0.75]); ball(2, [2.0, 0.12, W - 0.55]);
    { const nm = std('#f1f1f1', 0.6); for (let i = 0; i < 3; i++) ball([0, 3, 1][i], [1.12, 1.25 + i * 0.22, FZ - 0.13]); const net = add(new T.Mesh(new T.CylinderGeometry(0.14, 0.12, 0.7, 12, 6, true), new T.MeshStandardMaterial({ color: lin('#e8e8e8'), wireframe: true })), [1.12, 1.47, FZ - 0.13]); add(box(0.02, 0.1, 0.02, hookM), [1.12, 1.88, FZ - 0.02]); }
    FB_BLOCKS.push([bx - 0.35, bx + 0.35, bz - 0.35, W], [-3.35, -1.85, W - 0.35, W]);
  }
  { // chi tiết tường: ốp chân tường gỗ, nẹp ngang, phào trần
    const panM = std('#d9c7ad', 0.7), capM = std('#9b7b5e', 0.45), cornM = std('#fbf7f1', 0.8);
    const runs = [[[-W, OX0], -W + 0.075, 0], [[OX1, W], -W + 0.075, 0]];
    for (const [[x0, x1], z] of runs) { add(box(x1 - x0, 0.9, 0.02, panM), [(x0 + x1) / 2, 0.57, z]); add(box(x1 - x0, 0.04, 0.035, capM), [(x0 + x1) / 2, 1.03, z + 0.01]); add(box(x1 - x0, 0.08, 0.08, cornM), [(x0 + x1) / 2, 3.26, z + 0.02]); }
    for (const sx of [-1, 1]) { const x = sx * (W - 0.075); const pn = add(box(0.02, 0.9, 2 * W - 0.2, panM), [x, 0.57, 0]); const cp = add(box(0.035, 0.04, 2 * W - 0.2, capM), [x - sx * 0.01, 1.03, 0]); add(box(0.08, 0.08, 2 * W, cornM), [x - sx * 0.02, 3.26, 0]); }
  }
  // ngoài phố, vỉa hè, xe máy
  const street = add(new T.Mesh(new T.PlaneGeometry(14, 9), std('#77706a', 0.95)), [0, -0.01, W + 4.5]); street.rotation.x = -Math.PI / 2; street.receiveShadow = true;
  add(new T.Mesh(new T.PlaneGeometry(22, 9), new T.MeshBasicMaterial({ map: texOf(streetTexture()) })), [0, 3.2, W + 9]).rotation.y = Math.PI;
  const sunOut = new T.DirectionalLight('#fff4dd', 0.6); sunOut.position.set(2, 6, W + 6); sunOut.target.position.set(0, 0, W + 1); scene.add(sunOut, sunOut.target);
  function motorbike(x, z, ry, col) {
    const g = new T.Group(), bodyM = std(col, 0.35, { metalness: 0.2 }), dark = std('#1b1b1f', 0.6), chrome = std('#d9dde2', 0.2, { metalness: 0.9 });
    for (const zz of [-0.62, 0.62]) { const w = new T.Mesh(new T.TorusGeometry(0.24, 0.07, 10, 24), dark); w.position.set(0, 0.3, zz); w.rotation.y = Math.PI / 2; g.add(w); const hub = cyl(0.08, 0.08, 0.1, chrome, 12); hub.rotation.z = Math.PI / 2; hub.position.set(0, 0.3, zz); g.add(hub); }
    const b = box(0.32, 0.32, 0.9, bodyM); b.position.set(0, 0.55, 0.02); g.add(b);
    const seat = box(0.3, 0.1, 0.62, std('#2a2a2e', 0.8)); seat.position.set(0, 0.76, -0.12); g.add(seat);
    const fr = box(0.26, 0.5, 0.2, bodyM); fr.position.set(0, 0.68, 0.55); fr.rotation.x = -0.3; g.add(fr);
    const bar = cyl(0.015, 0.015, 0.62, chrome, 8); bar.rotation.z = Math.PI / 2; bar.position.set(0, 1.0, 0.62); g.add(bar);
    const lamp = sph(0.07, std('#fff6d6', 0.2, { emissive: '#fff6d6', emissiveIntensity: 0.3 })); lamp.position.set(0, 0.94, 0.72); g.add(lamp);
    for (const s of [-1, 1]) { const m = sph(0.035, chrome); m.position.set(s * 0.25, 1.12, 0.6); g.add(m); }
    g.traverse(o => { if (o.isMesh) o.castShadow = true; }); g.position.set(x, 0.04, z); g.rotation.y = ry; scene.add(g);
  }
  motorbike(-2.9, W + 1.8, 1.3, '#c1121f'); FRONT_BLOCKS.push([-3.4, -2.4, W + 1.2, W + 2.4], [3.0, 3.7, W + 1.1, W + 2.4]); motorbike(3.35, W + 1.75, 1.5, '#1d3557');
  { // bầu trời phía trên phố
    const kc = mkCanvas(16, 256), kg = kc.getContext('2d'), gr = kg.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#6fa8dc'); gr.addColorStop(0.45, '#b9d7ee'); gr.addColorStop(0.62, '#e9eef0'); gr.addColorStop(1, '#d8d4cc'); kg.fillStyle = gr; kg.fillRect(0, 0, 16, 256);
    const sky = add(new T.Mesh(new T.SphereGeometry(45, 24, 16), new T.MeshBasicMaterial({ map: texOf(kc), side: T.BackSide, depthWrite: false, fog: false })), [0, 0, 0]); sky.renderOrder = -1; }
  { // mặt tiền theo ảnh thật: bảng hiệu tôn đen, dải "Kính chào quý khách", tủ kính ma-nơ-canh, vỉa hè lát gạch, cờ, cột điện
    const SW = 6.0; // nửa bề ngang mặt tiền
    // bảng hiệu tôn sóng đen
    const sc = mkCanvas(2048, 256), sg = sc.getContext('2d'); sg.fillStyle = '#1b1c20'; sg.fillRect(0, 0, 2048, 256);
    for (let x = 0; x < 2048; x += 16) { const gr = sg.createLinearGradient(x, 0, x + 16, 0); gr.addColorStop(0, 'rgba(255,255,255,.07)'); gr.addColorStop(0.5, 'rgba(0,0,0,.25)'); gr.addColorStop(1, 'rgba(255,255,255,.07)'); sg.fillStyle = gr; sg.fillRect(x, 0, 16, 256); }
    sg.textBaseline = 'middle'; sg.lineJoin = 'round';
    const txt = (t, x, y, size, fill) => { sg.font = `900 ${size}px "Arial Black", Arial, sans-serif`; sg.lineWidth = size * 0.14; sg.strokeStyle = '#ffffff'; sg.strokeText(t, x, y); sg.fillStyle = fill; sg.fillText(t, x, y); };
    sg.textAlign = 'left'; txt('SHOP', 330, 70, 64, '#d62839'); txt('THỜI TRANG NAM NỮ', 640, 72, 92, '#d62839');
    sg.textAlign = 'center'; txt('ANH SƠN', 1020, 180, 120, '#ff7f11');
    sg.fillStyle = '#d62839'; sg.fillRect(0, 238, 2048, 8); sg.fillStyle = '#ffffff'; for (let x = 0; x < 2048; x += 40) sg.fillRect(x, 238, 20, 8);
    const sign = add(new T.Mesh(new T.PlaneGeometry(2 * SW, 1.5), std('#ffffff', 0.45, { map: texOf(sc), metalness: 0.3 })), [0, 3.55, W + 1.0]); sign.castShadow = true;
    add(box(2 * SW, 1.5, 0.05, std('#141416', 0.6)), [0, 3.55, W + 0.96]); // mặt sau bảng
    add(box(2 * SW + 0.1, 0.06, 1.0, std('#5b5d62', 0.5, { metalness: 0.5 })), [0, 4.32, W + 0.5]); // mái tôn trên
    for (const x of [-SW + 0.2, -2, 2, SW - 0.2]) add(cyl(0.035, 0.035, 0.9, std('#3a3a3a', 0.4, { metalness: 0.7 }), 8), [x, 3.9, W + 0.5]).rotation.x = Math.PI / 2;
    // dải xanh "Kính chào quý khách" và đèn dưới bảng
    const kc = mkCanvas(1024, 64), kg = kc.getContext('2d'); kg.fillStyle = '#0f5132'; kg.fillRect(0, 0, 1024, 64); kg.fillStyle = '#e9f5db'; kg.font = '800 38px Arial'; kg.textAlign = 'center'; kg.textBaseline = 'middle'; kg.fillText('KÍNH CHÀO QUÝ KHÁCH', 512, 33);
    const ks = add(new T.Mesh(new T.PlaneGeometry(2 * SW - 0.6, 0.22), std('#ffffff', 0.5, { map: texOf(kc), emissive: '#0f5132', emissiveIntensity: 0.25 })), [0, 2.68, W + 0.92]);
    for (let x = -SW + 0.8; x < SW; x += 1.2) { add(box(0.12, 0.05, 0.08, std('#222', 0.4)), [x, 2.55, W + 0.88]); }
    for (const x of [-3.8, 0, 3.8]) { const sl = new T.PointLight('#fff3d6', 0.5, 5, 1.5); sl.position.set(x, 2.45, W + 1.15); scene.add(sl); }
    // tủ kính hai bên cửa, ma-nơ-canh nam áo thun quần short
    const gM = new T.MeshStandardMaterial({ color: lin('#d8eef7'), roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false }), fM = std('#2a2a2e', 0.4, { metalness: 0.6 }), skinM2 = std('#eceae6', 0.35);
    function manne(x, z, shirt, shorts, ry) {
      const g = new T.Group(); const sh = std(shirt, 0.85), so = std(shorts, 0.85);
      for (const s of [-1, 1]) { const lg = cyl(0.055, 0.045, 0.82, skinM2, 10); lg.position.set(s * 0.09, 0.47, 0); g.add(lg); const st = cyl(0.075, 0.07, 0.3, so, 12); st.position.set(s * 0.09, 0.82, 0); g.add(st); }
      const hip = box(0.34, 0.16, 0.2, so); hip.position.y = 0.98; g.add(hip);
      const tor = cyl(0.17, 0.15, 0.55, sh, 16); tor.scale.z = 0.62; tor.position.y = 1.3; g.add(tor);
      for (const s of [-1, 1]) { const sl = cyl(0.06, 0.055, 0.2, sh, 10); sl.position.set(s * 0.21, 1.48, 0); sl.rotation.z = s * 0.25; g.add(sl); const ar = cyl(0.04, 0.035, 0.5, skinM2, 8); ar.position.set(s * 0.25, 1.17, 0); ar.rotation.z = s * 0.12; g.add(ar); }
      const nk = cyl(0.045, 0.05, 0.1, skinM2, 10); nk.position.y = 1.62; g.add(nk); const hd = sph(0.1, skinM2, 16, 12); hd.scale.y = 1.2; hd.position.y = 1.78; g.add(hd);
      const base = cyl(0.14, 0.16, 0.03, fM, 16); base.position.y = 0.015; g.add(base);
      g.traverse(o => o.isMesh && (o.castShadow = true)); g.position.set(x, 0.33, z); g.rotation.y = ry; scene.add(g);
    }
    const SH = [['#4a4e57', '#2f3237'], ['#7a5c43', '#3a3a3a'], ['#1f2328', '#6b5a45'], ['#5c5f66', '#232529'], ['#2b2d31', '#857a6a'], ['#8f8f8f', '#2d2f33'], ['#3d4a5c', '#1d1f22'], ['#6e6e6e', '#3b3b3b'], ['#2c3e50', '#4b4b4b']];
    let mi = 0;
    for (const [x0, x1] of [[-SW + 0.75, -1.12], [1.12, SW - 1.2]]) {
      const cx = (x0 + x1) / 2, w = x1 - x0, z0 = W + 0.07, z1 = W + 0.86;
      shadowy(add(box(w, 0.33, z1 - z0, std('#d9d4cc', 0.7)), [cx, 0.165, (z0 + z1) / 2]));
      add(box(w, 2.2, 0.012, gM), [cx, 1.43, z1]); for (const xx of [x0, x1]) add(box(0.012, 2.2, z1 - z0, gM), [xx, 1.43, (z0 + z1) / 2]);
      add(box(w, 0.05, z1 - z0, std('#f2f2f2', 0.6)), [cx, 2.53, (z0 + z1) / 2]);
      for (const xx of [x0, x1]) add(box(0.05, 2.55, 0.05, fM), [xx, 1.275, z1]); for (let xx = x0 + 1.2; xx < x1 - 0.3; xx += 1.2) add(box(0.03, 2.2, 0.03, fM), [xx, 1.43, z1]);
      add(box(w, 0.04, 0.05, fM), [cx, 0.35, z1]);
      for (let xx = x0 + 0.35; xx < x1 - 0.2; xx += 0.46) manne(xx, (z0 + z1) / 2, SH[mi % SH.length][0], SH[mi++ % SH.length][1], Math.PI + (Math.random() - 0.5) * 0.2);
      const lt = new T.PointLight('#fff6e6', 0.45, 3.5, 2); lt.position.set(cx, 2.3, (z0 + z1) / 2); scene.add(lt);
      FRONT_BLOCKS.push([x0, x1, W, z1 + 0.02]);
    }
    // giá treo quần áo mép phải, standee đỏ trắng, cờ đỏ sao vàng
    { const rx = SW - 0.55, rz = W + 0.55, rm = std('#bfc3c8', 0.3, { metalness: 0.8 }); for (const dz of [-0.35, 0.35]) add(cyl(0.015, 0.015, 2.0, rm, 8), [rx, 1.0, rz + dz]); add(cyl(0.015, 0.015, 0.75, rm, 8), [rx, 1.95, rz]).rotation.x = Math.PI / 2;
      Promise.resolve().then(() => { for (let i = 0; i < 6; i++) { const gm = garment(i % 2, ['#1d3557', '#457b9d', '#2a2a2a', '#8d99ae', '#e63946', '#3a5a40'][i], i + 11); gm.position.set(rx, 1.93, rz - 0.3 + i * 0.12); gm.rotation.y = Math.PI / 2; scene.add(gm); } }); // treo sau khi hàm vẽ áo đã sẵn
      FRONT_BLOCKS.push([rx - 0.3, rx + 0.3, rz - 0.45, rz + 0.45]); }
    { const stc = mkCanvas(128, 512), stg = stc.getContext('2d'); stg.fillStyle = '#ffffff'; stg.fillRect(0, 0, 128, 512); stg.fillStyle = '#d62839'; for (let y = 0; y < 512; y += 64) stg.fillRect(0, y, 128, 30); stg.fillStyle = '#d62839'; stg.fillRect(0, 0, 128, 110); stg.fillStyle = '#fff'; stg.font = '900 40px Arial'; stg.textAlign = 'center'; stg.fillText('SALE', 64, 50); stg.font = '800 26px Arial'; stg.fillText('ĐỒ MỚI', 64, 92);
      const sx = SW - 1.25, sz = W + 1.35; const st = add(new T.Mesh(new T.PlaneGeometry(0.55, 1.75), std('#ffffff', 0.6, { map: texOf(stc), side: T.DoubleSide })), [sx, 1.05, sz]); st.rotation.y = 0.3; st.castShadow = true;
      add(box(0.5, 0.05, 0.3, std('#333', 0.5)), [sx, 0.1, sz]); FRONT_BLOCKS.push([sx - 0.3, sx + 0.3, sz - 0.25, sz + 0.25]); }
    { const fx = SW - 0.3, fz = W + 2.75; add(cyl(0.03, 0.035, 4.2, std('#d8dcdf', 0.3, { metalness: 0.8 }), 10), [fx, 2.1, fz]).castShadow = true;
      const fc = mkCanvas(300, 200), fg = fc.getContext('2d'); fg.fillStyle = '#da251d'; fg.fillRect(0, 0, 300, 200); fg.fillStyle = '#ffff00'; fg.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 26 : 64, a = -Math.PI / 2 + i * Math.PI / 5; fg.lineTo(150 + Math.cos(a) * r, 100 + Math.sin(a) * r); } fg.fill();
      const fgeo = new T.PlaneGeometry(1.2, 0.8, 12, 1), pos = fgeo.attributes.position; for (let i = 0; i < pos.count; i++) { const x = pos.getX(i); pos.setZ(i, Math.sin((x + 0.6) * 4) * 0.06 * (x + 0.6)); } fgeo.computeVertexNormals();
      const flag = add(new T.Mesh(fgeo, std('#ffffff', 0.8, { map: texOf(fc), side: T.DoubleSide })), [fx - 0.62, 3.75, fz]); flag.castShadow = true; FLAG.m = flag;
      FRONT_BLOCKS.push([fx - 0.15, fx + 0.15, fz - 0.15, fz + 0.15]); }
    // xe tay ga phủ bạt
    { const g = new T.Group(), tarp = std('#5d6b3a', 0.95); const b = sph(0.5, tarp, 16, 10); b.scale.set(0.42, 0.78, 1.45); b.position.y = 0.62; g.add(b); const top = sph(0.3, tarp, 12, 8); top.scale.set(0.8, 0.6, 1.0); top.position.set(0, 1.02, 0.35); g.add(top);
      for (const zz of [-0.55, 0.6]) { const w = new T.Mesh(new T.TorusGeometry(0.2, 0.06, 8, 20), std('#1b1b1f', 0.6)); w.position.set(0, 0.24, zz); w.rotation.y = Math.PI / 2; g.add(w); }
      g.traverse(o => o.isMesh && (o.castShadow = true)); g.position.set(1.75, 0.04, W + 1.55); g.rotation.y = 0.15; scene.add(g); FRONT_BLOCKS.push([1.4, 2.1, W + 0.75, W + 2.35]); }
    // vỉa hè lát gạch đỏ
    { const bc = mkCanvas(256, 256), bg = bc.getContext('2d'); bg.fillStyle = '#8a8178'; bg.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 32) for (let x = -64; x < 256; x += 64) { const ox = (y / 32) % 2 ? 32 : 0; bg.fillStyle = ['#a8584a', '#b0624f', '#9c5043', '#a55a4c'][((x + y) / 32 & 3)]; bg.fillRect(x + ox + 2, y + 2, 60, 28); }
      const walk = add(new T.Mesh(new T.PlaneGeometry(2 * SW + 2, 3.0), std('#ffffff', 0.9, { map: texOf(bc, true, [7, 1.6]) })), [0, 0.085, W + 1.5]); walk.rotation.x = -Math.PI / 2; walk.receiveShadow = true;
      add(box(2 * SW + 2, 0.16, 0.14, std('#b8b2a8', 0.8)), [0, 0.04, W + 3.05]); }
    // vạch vàng giữa đường, cột điện và dây điện
    for (let x = -7; x < 7; x += 1.4) add(box(0.8, 0.005, 0.1, std('#e8c547', 0.6)), [x, 0.0, W + 6.2]);
    const poleM = std('#b8b5ae', 0.8); const poles = [[-4.6, W + 3.35], [3.2, W + 3.35]];
    for (const [x, z] of poles) { add(cyl(0.11, 0.16, 8.5, poleM, 10), [x, 4.25, z]).castShadow = true; for (const y of [7.6, 7.1]) add(box(1.6, 0.08, 0.08, std('#8a8780', 0.8)), [x, y, z]); add(cyl(0.14, 0.14, 0.4, std('#6b6b6b', 0.6), 10), [x + 0.3, 6.6, z]); FRONT_BLOCKS.push([x - 0.2, x + 0.2, z - 0.2, z + 0.2]); }
    const wireM = new T.MeshBasicMaterial({ color: '#1a1a1a' });
    for (const [y, dx] of [[7.55, -0.7], [7.55, 0.7], [7.05, -0.5], [7.05, 0.5], [6.4, 0.3]]) { const pts = []; for (let i = 0; i <= 24; i++) { const t = i / 24, x = -9 + t * 18; pts.push(new T.Vector3(x, y - Math.sin(t * Math.PI) * 0.35 - (Math.abs(((x + 9) % 7.8) / 7.8 - 0.5) * -0.2), W + 3.35 + dx * 0.05)); }
      add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 48, 0.012, 4, false), wireM)); }
  }

  // cửa kính trượt
  const glassM = new T.MeshStandardMaterial({ color: lin('#cfe7f2'), roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.2, depthWrite: false });
  const frameM = std('#2d2d33', 0.4, { metalness: 0.6 });
  const mkDoor = x => { const g = new T.Group(); g.add(box(0.92, 2.28, 0.03, glassM)); const f = box(0.95, 0.05, 0.05, frameM); f.position.y = 1.14; g.add(f); const f2 = f.clone(); f2.position.y = -1.14; g.add(f2); const h = box(0.03, 0.4, 0.06, frameM); h.position.set(x > 0 ? -0.4 : 0.4, 0, 0.03); g.add(h); g.position.set(x, 1.15, W); scene.add(g); return g; };
  const doorL = mkDoor(-0.47), doorR = mkDoor(0.47);
  add(box(1.3, 0.012, 0.7, fabric('#6b2d3a')), [0, 0.006, W - 0.55]);
  // kệ dép ở cửa (vào nhà đi chân trần)
  add(box(0.9, 0.45, 0.28, std('#8b6a4e', 0.6)), [-1.55, 0.225, W - 0.3]).castShadow = true;
  for (let i = 0; i < 6; i++) { const c = ['#1d3557', '#e63946', '#f4f1ea', '#2a9d8f', '#e9c46a', '#333'][i]; for (const s of [-1, 1]) { const sh = box(0.05, 0.035, 0.2, std(c, 0.6)); sh.position.set(-1.88 + i * 0.13 + s * 0.028, 0.47, W - 0.3); scene.add(sh); } }
  for (let i = 0; i < 4; i++) { const sh = box(0.09, 0.03, 0.24, std(['#5c4033', '#222', '#c94f6d', '#3a86ff'][i], 0.7)); sh.position.set(-0.95 + i * 0.12, 0.015, W - 0.95 - (i % 2) * 0.1); sh.rotation.y = (i - 1.5) * 0.3; scene.add(sh); }
  // biển hiệu
  add(new T.Mesh(new T.PlaneGeometry(3.2, 0.8), std('#ffffff', 0.5, { map: texOf(signTexture()), emissive: '#ffffff', emissiveIntensity: 0.08 })), [0, 2.78, -W + 0.08]);
  
  for (const [t1, t2, bg, fg, p, ry] of [['SALE', 'Giảm 50%', '#e63946', '#fff', [W - 0.08, 1.9, -1.2], -Math.PI / 2], ['MỚI', 'Hàng về', '#ffd36b', '#2a1520', [-W + 0.08, 2.05, 3.6], Math.PI / 2]]) { const m = add(new T.Mesh(new T.PlaneGeometry(0.5, 0.75), std('#fff', 0.7, { map: texOf(posterTexture(t1, t2, bg, fg)) })), p); m.rotation.y = ry; }
  // đèn tuýp trần
  const tubeM = new T.MeshBasicMaterial({ color: '#fffaf0' });
  for (const [x, z] of [[-2.8, -2.4], [2.8, -2.4], [-2.8, 2.2], [2.8, 2.2]]) {
    PRIM.tube.push(add(box(1.25, 0.05, 0.12, std('#f0f0f0', 0.5)), [x, 3.26, z])); const tb = add(cyl(0.022, 0.022, 1.18, tubeM, 8), [x, 3.22, z]); tb.rotation.z = Math.PI / 2; PRIM.tube.push(tb);
    const pl = new T.PointLight('#fff4e4', 0.14, 5.5, 2); pl.position.set(x, 3.0, z); scene.add(pl);
  }
  // quạt trần quay
  const fan = new T.Group(); fan.position.set(0, 3.0, 0); scene.add(fan);
  add(cyl(0.012, 0.012, 0.3, frameM, 8), [0, 0.15, 0], fan); add(cyl(0.13, 0.1, 0.12, std('#e9e4dc', 0.35, { metalness: 0.3 }), 24), [0, 0, 0], fan);
  const blades = new T.Group(); fan.add(blades);
  for (let i = 0; i < 3; i++) { const bl = box(0.68, 0.012, 0.13, std('#d8cfc2', 0.5)); bl.position.set(Math.cos(i * 2.094) * 0.42, -0.02, Math.sin(i * 2.094) * 0.42); bl.rotation.y = -i * 2.094; bl.rotation.x = 0.12; bl.castShadow = true; blades.add(bl); }
  // đồng hồ treo tường
  const clock = new T.Group(); clock.position.set(2.6, 2.45, -W + 0.08); scene.add(clock);
  clock.add(new T.Mesh(new T.CircleGeometry(0.22, 32), std('#fff', 0.6, { map: texOf(clockTexture()) })));
  clock.add(new T.Mesh(new T.TorusGeometry(0.22, 0.02, 8, 32), std('#5b3a29', 0.5)));
  const hands = [box(0.012, 0.11, 0.005, std('#111', 0.5)), box(0.008, 0.17, 0.005, std('#111', 0.5))].map(h => { const p = new T.Group(); p.position.z = 0.01; p.add(h); h.position.y = h.geometry.parameters.height / 2; clock.add(p); return p; });
  // quần áo
  const shirtShape = (() => { const s = new T.Shape(); s.moveTo(-0.11, 0.3); s.lineTo(-0.26, 0.21); s.lineTo(-0.2, 0.07); s.lineTo(-0.15, 0.1); s.lineTo(-0.15, -0.32); s.lineTo(0.15, -0.32); s.lineTo(0.15, 0.1); s.lineTo(0.2, 0.07); s.lineTo(0.26, 0.21); s.lineTo(0.11, 0.3); s.quadraticCurveTo(0, 0.2, -0.11, 0.3); return s; })();
  const dressShape = (() => { const s = new T.Shape(); s.moveTo(-0.09, 0.3); s.lineTo(-0.12, 0.08); s.lineTo(-0.1, 0.0); s.quadraticCurveTo(-0.28, -0.4, -0.26, -0.55); s.lineTo(0.26, -0.55); s.quadraticCurveTo(0.28, -0.4, 0.1, 0.0); s.lineTo(0.12, 0.08); s.lineTo(0.09, 0.3); s.quadraticCurveTo(0, 0.24, -0.09, 0.3); return s; })();
  const pantsShape = (() => { const s = new T.Shape(); s.moveTo(-0.16, 0.3); s.lineTo(0.16, 0.3); s.lineTo(0.2, -0.5); s.lineTo(0.04, -0.5); s.lineTo(0, 0.0); s.lineTo(-0.04, -0.5); s.lineTo(-0.2, -0.5); s.lineTo(-0.16, 0.3); return s; })();
  const exo = { depth: 0.025, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2, curveSegments: 8 };
  const shirtG = new T.ExtrudeGeometry(shirtShape, exo), dressG = new T.ExtrudeGeometry(dressShape, exo), pantsG = new T.ExtrudeGeometry(pantsShape, exo);
  shirtG.center(); dressG.center(); pantsG.center();
  const fabCache = {}, fab = c => fabCache[c] || (fabCache[c] = fabric(c), CLOTH_MATS.push(fabCache[c]), fabCache[c]);
  const foldG = (() => { const r = 0.035, w = 0.3, d = 0.3, sh = new T.Shape(); sh.moveTo(-w / 2 + r, -d / 2); sh.lineTo(w / 2 - r, -d / 2); sh.quadraticCurveTo(w / 2, -d / 2, w / 2, -d / 2 + r); sh.lineTo(w / 2, d / 2 - r); sh.quadraticCurveTo(w / 2, d / 2, w / 2 - r, d / 2); sh.lineTo(-w / 2 + r, d / 2); sh.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - r); sh.lineTo(-w / 2, -d / 2 + r); sh.quadraticCurveTo(-w / 2, -d / 2, -w / 2 + r, -d / 2); const gg = new T.ExtrudeGeometry(sh, { depth: 0.036, bevelEnabled: true, bevelThickness: 0.009, bevelSize: 0.008, bevelSegments: 3, curveSegments: 6 }); gg.rotateX(-Math.PI / 2); gg.translate(0, -0.027, 0); return gg; })();
  const hangerM = std('#c8ccd2', 0.3, { metalness: 0.8 }), tagM = std('#fff7e0', 0.7);
  // quần áo treo: vải mỏng có phồng, có nếp rủ, tay áo, cổ áo, đường may (thay cho tấm phẳng dày)
  const GSZ = [[0.52, 0.74], [0.46, 0.98], [0.42, 0.92]];
  function garmentTex(kind, color, seed) {
    const c = mkCanvas(256, 512), g = c.getContext('2d'), base = color;
    g.save(); g.beginPath();
    if (kind === 0) { // áo thun: vai, tay ngắn xuôi, thân, cổ tròn
      g.moveTo(92, 14); g.quadraticCurveTo(128, 46, 164, 14); g.lineTo(206, 30); g.lineTo(250, 150); g.lineTo(212, 168); g.lineTo(196, 128); g.lineTo(200, 500); g.quadraticCurveTo(128, 508, 56, 500); g.lineTo(60, 128); g.lineTo(44, 168); g.lineTo(6, 150); g.lineTo(50, 30); g.closePath();
    } else if (kind === 1) { // váy: quai, eo, xoè
      g.moveTo(80, 8); g.lineTo(96, 8); g.quadraticCurveTo(128, 60, 160, 8); g.lineTo(176, 8); g.lineTo(186, 150); g.quadraticCurveTo(170, 200, 176, 230); g.quadraticCurveTo(250, 420, 252, 506); g.quadraticCurveTo(128, 494, 4, 506); g.quadraticCurveTo(6, 420, 80, 230); g.quadraticCurveTo(86, 200, 70, 150); g.closePath();
    } else { // quần: lưng quần, hai ống
      g.moveTo(30, 10); g.lineTo(226, 10); g.lineTo(240, 500); g.lineTo(142, 506); g.lineTo(130, 170); g.lineTo(126, 170); g.lineTo(114, 506); g.lineTo(16, 500); g.closePath();
    }
    g.clip();
    g.fillStyle = base; g.fillRect(0, 0, 256, 512);
    const rnd = (i => () => { i = (i * 9301 + 49297) % 233280; return i / 233280; })(seed * 977 + 13);
    // hoạ tiết nhẹ tuỳ áo
    const pat = (seed % 5);
    if (kind === 0 && pat === 1) { g.fillStyle = 'rgba(255,255,255,0.55)'; for (let y = 60; y < 512; y += 34) g.fillRect(0, y, 256, 12); }
    if (kind === 0 && pat === 3) { g.fillStyle = 'rgba(255,255,255,0.85)'; g.font = 'bold 40px sans-serif'; g.textAlign = 'center'; g.fillText(['SG', 'VN', '♥', 'OK', '99'][seed % 5], 128, 250); }
    if (kind === 1 && pat % 2 === 0) { g.fillStyle = 'rgba(255,255,255,0.7)'; for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(rnd() * 256, 200 + rnd() * 300, 4 + rnd() * 5, 0, 7); g.fill(); } }
    // nếp vải: vệt sáng tối dọc, đậm dần về gấu
    for (let i = 0; i < 9; i++) { const x = rnd() * 256, w = 8 + rnd() * 22, gr = g.createLinearGradient(x - w, 0, x + w, 0); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, rnd() < 0.5 ? 'rgba(0,0,0,0.14)' : 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - w, 120 + rnd() * 120, w * 2, 400); }
    const sh = g.createLinearGradient(0, 0, 0, 512); sh.addColorStop(0, 'rgba(255,255,255,0.08)'); sh.addColorStop(0.6, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.12)'); g.fillStyle = sh; g.fillRect(0, 0, 256, 512);
    // đường may
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1.5; g.setLineDash([3, 3]);
    if (kind === 0) { g.beginPath(); g.moveTo(60, 488); g.lineTo(196, 488); g.moveTo(14, 140); g.lineTo(46, 155); g.moveTo(242, 140); g.lineTo(210, 155); g.stroke(); g.setLineDash([]); g.lineWidth = 7; g.strokeStyle = 'rgba(0,0,0,0.18)'; g.beginPath(); g.moveTo(92, 14); g.quadraticCurveTo(128, 46, 164, 14); g.stroke(); }
    if (kind === 1) { g.beginPath(); g.moveTo(80, 228); g.quadraticCurveTo(128, 238, 176, 228); g.stroke(); }
    if (kind === 2) { g.setLineDash([]); g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(30, 10, 196, 30); g.fillStyle = 'rgba(255,255,255,0.5)'; for (const x of [60, 128, 196]) g.fillRect(x - 4, 12, 8, 26); g.strokeStyle = 'rgba(0,0,0,0.25)'; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(70, 40); g.quadraticCurveTo(80, 110, 128, 120); g.stroke(); }
    g.restore();
    const t = texOf(c); return t;
  }
  const gmCache = {}, gGeoCache = {};
  function garmentGeo(kind, sideSign, seed) {
    const key = kind + ':' + sideSign + ':' + (seed % 4); if (gGeoCache[key]) return gGeoCache[key];
    const [w, h] = GSZ[kind], geo = new T.PlaneGeometry(w, h, 14, 28), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), u = x / w, v = 0.5 - y / h; // v: 0 trên, 1 dưới
      const body = Math.cos(Math.PI * u) * (kind === 2 ? 0.012 : 0.03) * Math.min(1, v * 6 + 0.25);
      const folds = Math.sin(x * 38 + seed * 1.7) * 0.009 * v + Math.sin(x * 17 + seed) * 0.006 * v * v;
      const flare = kind === 1 ? v * v * 0.05 * Math.cos(Math.PI * u * 0.8) : 0;
      p.setZ(i, sideSign * (body + flare) + folds);
      if (kind === 0 && Math.abs(u) > 0.32 && v < 0.33) p.setZ(i, p.getZ(i) * 0.4); // tay áo mỏng hơn
    }
    geo.computeVertexNormals(); return (gGeoCache[key] = geo);
  }
  function garment(kind, color, seed = 1) {
    const g = new T.Group(), key = kind + color + (seed % 5);
    let mt = gmCache[key];
    if (!mt) { mt = gmCache[key] = new T.MeshStandardMaterial({ map: garmentTex(kind, color, seed), alphaTest: 0.5, side: T.DoubleSide, roughness: 0.9, metalness: 0 }); CLOTH_MATS.push(mt); }
    const [, h] = GSZ[kind];
    for (const sd of [1, -1]) { const m = new T.Mesh(garmentGeo(kind, sd, seed), mt); m.position.y = -h / 2 - 0.02; m.castShadow = true; g.add(m); }
    const hk = new T.Mesh(new T.TorusGeometry(0.035, 0.005, 6, 12, Math.PI), hangerM); hk.position.y = 0.0; g.add(hk);
    const bar = cyl(0.004, 0.004, kind === 2 ? 0.4 : 0.38, hangerM, 6); bar.rotation.z = Math.PI / 2; bar.position.y = kind === 2 ? -0.015 : -0.05; g.add(bar);
    const tag = box(0.035, 0.05, 0.002, tagM); tag.position.set(0.1, -0.2, 0.04); g.add(tag);
    return g;
  }
  function rack(x, z0, z1, n, h = 1.55, mix = 0) {
    const rail = add(cyl(0.015, 0.015, Math.abs(z1 - z0), hangerM, 10), [x, h, (z0 + z1) / 2]); rail.rotation.x = Math.PI / 2;
    for (const z of [z0, z1]) { add(cyl(0.017, 0.017, h, hangerM, 10), [x, h / 2, z]); add(box(0.5, 0.03, 0.05, hangerM), [x, 0.015, z]); }
    for (let i = 0; i < n; i++) { const gm = garment(mix === 1 ? (i % 2 ? 0 : 1) : mix === 2 ? (i % 3 === 0 ? 2 : 0) : (i % 4 === 3 ? 2 : 0), PAL[(i * 5 + (x > 0 ? 3 : 0)) % PAL.length], i + (x > 0 ? 7 : 0) + Math.round(z0 * 3)); gm.position.set(x, h, lerp(z0, z1, (i + 0.5) / n)); gm.rotation.y = (Math.random() - 0.5) * 0.25; scene.add(gm); }
  }
  rack(-4.3, -3.9, -0.6, 16); rack(-4.3, 0.7, 3.4, 12, 1.55, 1); rack(4.3, -2.6, 0.4, 14, 1.55, 1); rack(-2.6, -4.4, -2.8, 8, 1.45, 2); rack(2.9, -4.4, -3.0, 7, 1.45, 2);
  for (let i = 0; i < 5; i++) { const gm = garment(i % 2, PAL[(i * 3 + 1) % PAL.length], i + 3); gm.position.set(-1.9 + i * 0.95, 2.25, -W + 0.16); scene.add(gm); }
  // kệ áo gấp
  const shelfM = std('#f4efe9', 0.5);
  for (const y of [0.95, 1.45]) {
    add(box(3.6, 0.04, 0.42, shelfM), [0, y, -W + 0.27]).castShadow = true;
    for (let i = 0; i < 9; i++) for (let k = 0; k < 3; k++) { const f = add(new T.Mesh(foldG, fab(PAL[(i * 4 + k * 7 + (y > 1 ? 5 : 0)) % PAL.length])), [-1.6 + i * 0.4, y + 0.05 + k * 0.058, -W + 0.27]); f.rotation.y = (Math.random() - 0.5) * 0.08; f.castShadow = true; }
  }
  add(box(3.7, 0.9, 0.44, std('#e8ddd0', 0.6)), [0, 0.45, -W + 0.27]).castShadow = true;
  // móc treo túi, nón
  for (let i = 0; i < 5; i++) {
    const z = -4.0 + i * 0.5, y = 2.0; add(cyl(0.008, 0.008, 0.12, hangerM, 6), [W - 0.12, y, z]).rotation.z = Math.PI / 2;
    if (i % 2) { const bm = std(['#8b5e3c', '#c94f6d', '#264653'][i % 3], 0.5); const bag = box(0.08, 0.26, 0.3, bm); bag.position.set(W - 0.16, y - 0.2, z); bag.castShadow = true; scene.add(bag); const st = new T.Mesh(new T.TorusGeometry(0.1, 0.008, 6, 16, Math.PI), bm); st.position.set(W - 0.16, y - 0.07, z); st.rotation.y = Math.PI / 2; scene.add(st); }
    else { const hm = std('#e9d7a8', 0.8); const hat = cyl(0.16, 0.16, 0.02, hm, 24); hat.position.set(W - 0.2, y - 0.08, z); hat.rotation.z = Math.PI / 2; scene.add(hat); const cr = cyl(0.09, 0.1, 0.09, hm, 18); cr.position.set(W - 0.25, y - 0.08, z); cr.rotation.z = Math.PI / 2; scene.add(cr); }
  }
  // ma-nơ-canh
  function mannequin(x, z, color, ry) {
    const g = new T.Group(), skinM = std('#f2ece6', 0.35);
    g.add(new T.Mesh(new T.LatheGeometry([[0.001, 0.82], [0.13, 0.86], [0.11, 1.05], [0.16, 1.28], [0.12, 1.4], [0.04, 1.46], [0.001, 1.47]].map(([r, y]) => new T.Vector2(r, y)), 24), skinM));
    const woodM = std('#6b4a32', 0.45); const nk = cyl(0.045, 0.06, 0.1, skinM, 16); nk.position.y = 1.51; g.add(nk); const cap = cyl(0.05, 0.05, 0.02, woodM, 16); cap.position.y = 1.57; g.add(cap); const kn = sph(0.028, woodM, 12, 10); kn.position.y = 1.605; g.add(kn);
    g.add(new T.Mesh(new T.LatheGeometry([[0.001, 0.25], [0.32, 0.28], [0.2, 0.75], [0.13, 1.05], [0.17, 1.3], [0.12, 1.38], [0.001, 1.38]].map(([r, y]) => new T.Vector2(r, y)), 28), fab(color)));
    const st = cyl(0.015, 0.015, 0.4, hangerM, 8); st.position.y = 0.2; g.add(st); const b = cyl(0.18, 0.2, 0.03, hangerM); b.position.y = 0.015; g.add(b);
    g.traverse(o => { if (o.isMesh) o.castShadow = true; }); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  }
  mannequin(-2.3, W - 0.7, '#e63970', 0.4); mannequin(2.3, W - 0.7, '#3a86ff', -0.4); mannequin(3.9, 1.65, '#e9c46a', -1.4);
  // đèn rọi ray trần chiếu vào giá áo
  { const railM = std('#1e1e22', 0.4, { metalness: 0.6 }), headM = std('#26262b', 0.35, { metalness: 0.7 }), glowM = new T.MeshBasicMaterial({ color: '#fff6e0' });
    for (const z of [-1.6, 1.4]) {
      add(box(6.4, 0.035, 0.05, railM), [0, 3.27, z]);
      for (const [x, tx] of [[-2.8, -4.3], [-1.2, -4.3], [1.2, 4.3], [2.8, 4.3]]) {
        const hd = new T.Group(); hd.position.set(x, 3.2, z); scene.add(hd);
        const c = cyl(0.045, 0.055, 0.14, headM, 14); c.rotation.z = Math.sign(tx) * 0.9; hd.add(c);
        const lens = cyl(0.04, 0.04, 0.005, glowM, 14); lens.position.set(Math.sign(tx) * 0.055, -0.04, 0); lens.rotation.z = Math.sign(tx) * 0.9; hd.add(lens);
        if (Math.abs(x) > 2) { const sp = new T.SpotLight('#fff2dc', 0.55, 7, 0.42, 0.6, 1.5); sp.position.set(x, 3.15, z); sp.target.position.set(tx, 1.0, z); scene.add(sp, sp.target); }
      }
    }
  }
  function paperBag(x, z, ry, col) {
    const g = new T.Group(), c = mkCanvas(128, 160), cg = c.getContext('2d'); cg.fillStyle = col; cg.fillRect(0, 0, 128, 160); cg.fillStyle = '#fff'; cg.font = 'bold 20px sans-serif'; cg.textAlign = 'center'; cg.fillText('ANH SƠN', 64, 86); cg.font = '12px sans-serif'; cg.fillText('fashion', 64, 104);
    const bm = std('#fff', 0.85, { map: texOf(c) }); const b = new T.Mesh(new T.BoxGeometry(0.3, 0.36, 0.12), [std(col, 0.85), std(col, 0.85), std(col, 0.85), std(col, 0.85), bm, bm]); b.position.y = 0.18; g.add(b);
    for (const s of [-1, 1]) { const h = new T.Mesh(new T.TorusGeometry(0.06, 0.006, 6, 14, Math.PI), std('#2b2b2b', 0.6)); h.position.set(s * 0.0, 0.36, s * 0.03); g.add(h); }
    g.traverse(o => o.isMesh && (o.castShadow = true)); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  }
  paperBag(2.42, -3.55, 0.3, '#c2185b'); paperBag(2.5, -3.95, -0.4, '#2b2d42');
  // tranh thời trang có khung trên tường, đèn hắt dưới kệ
  function fashionPoster(t1, t2, c1, c2, fig) {
    const c = mkCanvas(256, 360), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 256, 360); gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.fillRect(0, 0, 256, 360);
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.arc(190, 90, 70, 0, 7); g.fill();
    g.fillStyle = fig; g.beginPath(); g.ellipse(128, 92, 22, 26, 0, 0, 7); g.fill(); // dáng người mẫu
    g.beginPath(); g.moveTo(104, 128); g.quadraticCurveTo(128, 118, 152, 128); g.lineTo(166, 206); g.quadraticCurveTo(190, 290, 196, 318); g.lineTo(60, 318); g.quadraticCurveTo(66, 290, 90, 206); g.closePath(); g.fill();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'bold 30px sans-serif'; g.fillText(t1, 128, 40); g.font = '600 18px sans-serif'; g.fillText(t2, 128, 348);
    return texOf(c);
  }
  for (const [x, z, ry, a] of [[-W + 0.075, -2.2, Math.PI / 2, ['NEW IN', 'Bộ sưu tập Tết', '#ff8fab', '#7b2cbf', '#2b1530']], [-W + 0.075, 2.05, Math.PI / 2, ['SUMMER', 'Áo thun cotton', '#48cae4', '#023e8a', '#ffffff']], [W - 0.075, 2.0, -Math.PI / 2, ['STYLE', 'Anh Sơn Fashion', '#f4a261', '#9d0208', '#fff3e0']]]) {
    const fr = add(box(0.86, 1.18, 0.04, std('#2b2b2b', 0.4)), [x, 2.35, z]); fr.rotation.y = ry;
    const pic = add(new T.Mesh(new T.PlaneGeometry(0.76, 1.07), std('#fff', 0.55, { map: fashionPoster(...a) })), [x + (ry > 0 ? 0.025 : -0.025), 2.35, z]); pic.rotation.y = ry;
  }
  for (const y of [0.93, 1.43]) add(box(3.5, 0.012, 0.02, new T.MeshBasicMaterial({ color: '#fff4dc' })), [0, y, -W + 0.46]);
  // phòng thử đồ có rèm
  const fr = new T.Group(); fr.position.set(W - 0.75, 0, 3.3); scene.add(fr);
  add(cyl(0.015, 0.015, 1.3, hangerM, 8), [-0.7, 2.25, 0], fr).rotation.x = Math.PI / 2;
  add(cyl(0.015, 0.015, 1.4, hangerM, 8), [0, 2.25, -0.65], fr).rotation.z = Math.PI / 2;
  const curtainG = new T.PlaneGeometry(1.3, 2.15, 24, 1); { const p = curtainG.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 30) * 0.035); curtainG.computeVertexNormals(); }
  const curtain = new T.Mesh(curtainG, std('#8e2c48', 0.9, { side: T.DoubleSide })); curtain.position.set(-0.7, 1.15, 0); curtain.rotation.y = Math.PI / 2; curtain.castShadow = true; fr.add(curtain);
  const curtain2 = curtain.clone(); curtain2.scale.x = 1.07; curtain2.position.set(0, 1.15, -0.65); curtain2.rotation.y = 0; fr.add(curtain2);
  // gương & quầy thu ngân
  const mirror = add(box(0.9, 1.8, 0.03, std('#dfe9ef', 0.02, { metalness: 1, envMapIntensity: 1.3 })), [W - 0.08, 1.2, 1.3]); mirror.rotation.y = Math.PI / 2;
  const mirFr = add(box(0.98, 1.88, 0.02, std('#c9a46a', 0.4, { metalness: 0.5 })), [W - 0.06, 1.2, 1.3]); mirFr.rotation.y = Math.PI / 2; PRIM.mirror = [mirror, mirFr];
  shadowy(add(box(1.6, 0.95, 0.6, std('#3a5a7c', 0.6)), [3.4, 0.475, -3.9]));
  add(box(1.66, 0.04, 0.66, std('#f8f1e8', 0.3)), [3.4, 0.97, -3.9]);
  PRIM.reg.push(add(box(0.35, 0.18, 0.3, std('#2c2c34', 0.4)), [3.1, 1.08, -3.9]), add(box(0.22, 0.14, 0.02, std('#7bd88f', 0.3, { emissive: '#2f6b3a', emissiveIntensity: 0.6 })), [3.1, 1.2, -3.76]));
  add(box(0.2, 0.2, 0.18, fab('#ff8fab')), [2.75, 1.09, -3.85]);
  // cây xanh
  for (const [x, z] of [[-4.6, 4.4], [4.6, -4.6], [-4.6, -4.6]]) {
    PRIM.plant.push(add(cyl(0.18, 0.14, 0.38, std('#b5653c', 0.8)), [x, 0.19, z]));
    for (let i = 0; i < 9; i++) { const lf = add(sph(0.17, std(i % 2 ? '#3f7d3a' : '#4f9446', 0.7), 10, 8), [x + Math.sin(i * 2.4) * 0.15, 0.52 + i * 0.075, z + Math.cos(i * 2.4) * 0.15]); lf.scale.set(1, 1.5, 0.6); lf.rotation.y = i; lf.castShadow = true; PRIM.plant.push(lf); }
  }
  // bụi bay trong vệt nắng ở cửa
  const dustG = new T.BufferGeometry(), dustN = 160, dp = new Float32Array(dustN * 3);
  for (let i = 0; i < dustN; i++) { dp[i * 3] = (Math.random() - 0.5) * 1.6; dp[i * 3 + 1] = Math.random() * 2.4; dp[i * 3 + 2] = W - Math.random() * 3.2; }
  dustG.setAttribute('position', new T.BufferAttribute(dp, 3));
  const dust = new T.Points(dustG, new T.PointsMaterial({ color: '#fff3d6', size: 0.012, transparent: true, opacity: 0.55, depthWrite: false })); scene.add(dust);
  const shaftC = mkCanvas(64, 256), sg = shaftC.getContext('2d'), sgr = sg.createLinearGradient(0, 0, 0, 256); sgr.addColorStop(0, 'rgba(255,240,205,0.0)'); sgr.addColorStop(0.3, 'rgba(255,240,205,0.16)'); sgr.addColorStop(1, 'rgba(255,240,205,0)'); sg.fillStyle = sgr; sg.fillRect(0, 0, 64, 256);
  const shaft = add(new T.Mesh(new T.PlaneGeometry(1.7, 3.6), new T.MeshBasicMaterial({ map: texOf(shaftC), transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide })), [0, 0.03, W - 1.7]);
  shaft.rotation.x = -Math.PI / 2;

  const REAR = makeRear({ T, scene, add, box, cyl, sph, std, lin, shadowy, wall, texOf, mkCanvas, noiseCanvas, garment, PAL, RWALLS, W, HX0, HX1, CR1, RZ1, RZ2, YZ1, lightAt(col, k, dist, decay, p) { const l = new T.PointLight(col, k, dist, decay); l.position.set(...p); scene.add(l); } });

  /* ---------- giữa vòng ngồi: mâm inox tròn đặt thẳng trên sàn gạch, bày bánh trà ---------- */
  const liveG = new T.Group(); scene.add(liveG); // bài, phỉnh, ly, bánh, hiệu ứng: đồ thay đổi liên tục, đều ở shop
  { const m = std('#d5d9dc', 0.24, { metalness: 0.92, envMapIntensity: 1.1 }), t = new T.Mesh(new T.LatheGeometry([[0.001, 0.0035], [0.27, 0.0035], [0.3, 0.007], [0.325, 0.022], [0.334, 0.024], [0.336, 0.021], [0.31, 0.001], [0.001, 0.0005]].map(([r, y]) => new T.Vector2(r, y)), 72), m); t.castShadow = t.receiveShadow = true; scene.add(t);
    for (const [r, k] of [[0.42, 0.5]]) { const sh = add(new T.Mesh(new T.PlaneGeometry(2 * r, 2 * r), new T.MeshBasicMaterial({ map: (() => { const c = mkCanvas(128, 128), g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 40, 64, 64, 64); q.addColorStop(0, `rgba(0,0,0,${k})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return texOf(c, false); })(), transparent: true, depthWrite: false })), [0, 0.0012, 0]); sh.rotation.x = -Math.PI / 2; } }
  const plate = add(cyl(0.13, 0.1, 0.015, std('#ffffff', 0.2), 32), [0, TOPY + 0.011, 0]); plate.castShadow = true;
  const cakeM = [std('#f2c46d', 0.7), std('#fff1e0', 0.6), std('#d4475f', 0.5)];
  const cakeG = [new T.BoxGeometry(0.06, 0.035, 0.06), new T.BoxGeometry(0.062, 0.012, 0.062), new T.SphereGeometry(0.011, 8, 6)];
  function cakeMesh() { const g = new T.Group(); g.add(new T.Mesh(cakeG[0], cakeM[0])); const c = new T.Mesh(cakeG[1], cakeM[1]); c.position.y = 0.023; g.add(c); const s = new T.Mesh(cakeG[2], cakeM[2]); s.position.y = 0.034; g.add(s); g.traverse(o => o.isMesh && (o.castShadow = true)); return g; }
  const cakes = [];
  function refillCakes() { for (const c of cakes) liveG.remove(c); cakes.length = 0; for (let i = 0; i < 7; i++) { const c = cakeMesh(); const a = i * 0.9; c.position.set(Math.sin(a) * (i ? 0.075 : 0), TOPY + 0.037, Math.cos(a) * (i ? 0.075 : 0)); c.rotation.y = a; liveG.add(c); cakes.push(c); } }
  refillCakes();
  const cupGlass = new T.MeshStandardMaterial({ color: lin('#e8f4fa'), roughness: 0.05, transparent: true, opacity: 0.35, depthWrite: false });
  const waterM = new T.MeshStandardMaterial({ color: lin('#9fd6ea'), roughness: 0.1, transparent: true, opacity: 0.6, depthWrite: false });
  const cupG = [new T.CylinderGeometry(0.032, 0.026, 0.1, 18, 1, true), new T.CylinderGeometry(0.029, 0.025, 0.065, 18), new T.CylinderGeometry(0.026, 0.026, 0.006, 18)];
  function cupMesh() { const g = new T.Group(); const gl = new T.Mesh(cupG[0], cupGlass); gl.position.y = 0.05; g.add(gl); const w = new T.Mesh(cupG[1], waterM); w.position.y = 0.034; g.add(w); const b = new T.Mesh(cupG[2], cupGlass); b.position.y = 0.003; g.add(b); return g; }
  const cups = [];
  function placeCups() { for (const c of cups) liveG.remove(c); cups.length = 0; const r = SR - 0.52, off = NS > 8 ? 0.2 : 0.34; for (let i = 0; i < NS; i++) { const c = cupMesh(), a = seatAng(i); c.position.set(Math.sin(a) * r + Math.cos(a) * off, TOPY, Math.cos(a) * r - Math.sin(a) * off); liveG.add(c); cups.push(c); } }
  placeCups();
  function setSeatCount(n) { n = Math.max(6, Math.min(16, n || 6)); if (n === NS) return; NS = n; SR = n <= 6 ? 1.38 : 1.38 + (n - 6) * 0.055; DEF.dist = n <= 6 ? 3.9 : 3.9 + (n - 6) * 0.12; if (!walkMode) orbit.dist = DEF.dist; placeCups(); }
  // ấm trà, dĩa hạt dưa
  const pot = add(sph(0.075, std('#f3efe6', 0.25), 18, 14), [0.2, TOPY + 0.064, 0]); pot.scale.y = 0.85; pot.castShadow = true; PRIM.pot.push(pot);
  { const sp = add(cyl(0.012, 0.018, 0.09, pot.material, 8), [0.28, TOPY + 0.084, 0]); sp.rotation.z = -1; PRIM.pot.push(sp); }
  add(cyl(0.09, 0.07, 0.015, std('#d4475f', 0.4), 24), [-0.14, TOPY + 0.011, 0.19]);
  for (let i = 0; i < 14; i++) add(sph(0.01, std('#3a1a14', 0.5), 6, 4), [-0.14 + Math.cos(i) * 0.05 * Math.random(), TOPY + 0.022, 0.19 + Math.sin(i) * 0.05 * Math.random()]).scale.set(1, 0.4, 1.6);
  let DSEAT = 3;
  const deck = add(box(CARD_W, 0.03, CARD_H, [edgeM, edgeM, backM, edgeM, edgeM, edgeM]), [0, TOPY + 0.015, -0.4], liveG); deck.castShadow = true;
  function setDealerSeat(i) { DSEAT = i; const a = seatAng(i), r = 0.47; deck.position.set(Math.sin(a) * r + Math.cos(a) * 0.18, TOPY + 0.015, Math.cos(a) * r - Math.sin(a) * 0.18); deck.rotation.y = a; }
  setDealerSeat(3);
  /* ---------- đồ thật tải về (Poly Haven, CC0): gạch, ánh sáng của một shop thật, quạt, đèn, ghế nhựa, cây, ấm trà... ---------- */
  const getAB = async n => window.__ASSET ? window.__ASSET(n) : window.__PRE && window.__PRE[n] ? window.__PRE[n] : fetch(n).then(r => r.ok ? r.arrayBuffer() : Promise.reject(new Error(n)));
  function texFromAB(ab, srgb, rep) {
    return new Promise((res, rej) => { const url = URL.createObjectURL(new Blob([ab], { type: 'image/jpeg' })); new T.TextureLoader().load(url, t => { URL.revokeObjectURL(url); if (srgb) t.encoding = T.sRGBEncoding; t.wrapS = t.wrapT = T.RepeatWrapping; if (rep) t.repeat.set(rep, rep); t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); res(t); }, undefined, rej); });
  }
  const assetsP = (async () => {
    // sàn gạch: vân gạch thật, màu trắng ánh xanh
    try {
      const [d, n, r] = await Promise.all(['tile_diff.jpg', 'tile_nor.jpg', 'tile_rough.jpg'].map(getAB));
      const [td, tn, tr] = await Promise.all([texFromAB(d, true, 5), texFromAB(n, false, 5), texFromAB(r, false, 5)]);
      for (const t of [td, tn, tr]) { t.center.set(0.5, 0.5); t.rotation = Math.PI / 4; }
      const fm = floor.material; fm.map = td; fm.normalMap = tn; fm.normalScale.set(0.8, 0.8); fm.roughnessMap = tr; fm.roughness = 0.42; fm.color.set('#ffffff'); fm.needsUpdate = true;
    } catch (e) { console.warn('gạch', e); }
    // tường: vân vữa thật; nhà sau: sàn gỗ; vải: vân sợi
    try {
      const [wd, wn, wr, hf, hn, cn, oak] = await Promise.all(['wall_detail.jpg', 'wall_nor.jpg', 'wall_rough.jpg', 'home_floor.jpg', 'home_floor_nor.jpg', 'cloth_nor.jpg', 'oak.jpg'].map(n => getAB(n).then(ab => texFromAB(ab, /detail|home_floor\.|oak/.test(n)))));
      for (const t of [wd, wn, wr]) t.repeat.set(3, 1.2);
      for (const m of [wallM, accentM, homeWallM, ...RWALLS]) { m.map = wd; m.normalMap = wn; m.normalScale.set(0.6, 0.6); m.roughnessMap = wr; m.roughness = 1; m.needsUpdate = true; }
      hf.repeat.set(2.2, 2.2); hn.repeat.set(2.2, 2.2); Object.assign(homeFloorM, { map: hf, normalMap: hn, roughness: 0.5 }); homeFloorM.color.set('#ffffff'); homeFloorM.needsUpdate = true;
      cn.repeat.set(6, 6); for (const m of CLOTH_MATS) { m.normalMap = cn; m.normalScale.set(0.5, 0.5); m.needsUpdate = true; }
      oak.repeat.set(1, 1); for (const m of HOME.oak) { m.map = oak; m.color.set('#ffffff'); m.needsUpdate = true; }
    } catch (e) { console.warn('vân tường', e); }
    // ánh sáng môi trường từ ảnh 360 của một cửa hàng thật
    try {
      if (!T.RGBELoader) throw new Error('no RGBELoader');
      const d = new T.RGBELoader().parse(await getAB('shop.hdr'));
      const t = new T.DataTexture(d.data, d.width, d.height, d.format, d.type); t.encoding = T.RGBEEncoding; t.minFilter = t.magFilter = T.NearestFilter; t.generateMipmaps = false; t.flipY = true; t.needsUpdate = true;
      const pm = new T.PMREMGenerator(renderer); const env = pm.fromEquirectangular(t).texture; pm.dispose(); t.dispose();
      scene.environment = env;
    } catch (e) { console.warn('hdr', e); }
    if (!T.GLTFLoader) return;
    const PROPS = [
      ['ceiling_fan', [[0, 3.3, 0, 0]], 1, () => { fan.visible = false; }],
      ['mounted_fluorescent_lights', [[-2.8, 3.3, -2.4, 0], [2.8, 3.3, -2.4, 0], [-2.8, 3.3, 2.2, 0], [2.8, 3.3, 2.2, 0]], 1.35, () => PRIM.tube.forEach(o => o.visible = false)],
      ['plastic_monobloc_chair_01', [[1.75, 0, -3.55, -0.9], [1.4, 0, W - 0.95, 2.7], [-3.8, 0, -12.75, 0]], 1],
      ['potted_plant_04', [[-4.6, 0, 4.4, 0], [4.6, 0, -4.6, 1], [-4.6, 0, -4.6, 2], [-3.3, 0, HZ1 + 0.3, 0.5], [CX1 - 0.3, 0, -W - 0.45, 1.3], [CX0 + 0.3, 0, HZ0 + 0.45, 2.2]], 3.4, () => PRIM.plant.forEach(o => o.visible = false)],
      ['tea_set_01', [[0.2, TOPY + 0.004, -0.02, 0.1], [TVX, 0.45, -11.55, 0.4]], 0.45, () => PRIM.pot.forEach(o => o.visible = false)],
      ['CashRegister_01', [[3.1, 0.99, -3.95, 0]], 0.6, () => PRIM.reg.forEach(o => o.visible = false)],
      ['carrot_cake', [[3.85, 0.99, -3.8, 0]], 1],
      ['cardboard_box_01', [[4.62, 0, -3.15, 0.2], [4.64, 0.335, -3.12, 1.4], [4.25, 0, -3.2, -0.15]], 1],
      ['plastic_crate_01', [[1.6, 0, W - 0.3, 0.1], [1.62, 0.26, W - 0.3, -0.1]], 1],
      ['wooden_display_shelves_01', [[3.7, 0, W - 0.3, Math.PI / 2]], 1],
      ['ornate_mirror_01', [[W - 0.065, 1.2, 1.3, -Math.PI / 2]], 2.4, () => PRIM.mirror.forEach(o => o.visible = false)],
      // trên mâm: tô trái vải, đèn dầu đồng; quầy và phòng khách: lựu, bình gốm (Poly Haven, CC0)
      ['wooden_bowl_02', [[-0.2, TOPY + 0.004, -0.06, 0.4], [TVX - 0.3, 0.45, -11.5, 0]], 1.25],
      ['food_lychee_01', [[-0.23, 0.049, -0.07, 0], [-0.175, 0.049, -0.085, 1.6], [-0.192, 0.05, -0.025, 3], [-0.202, 0.081, -0.06, 4.2]], 0.95],
      ['food_pomegranate_01', [[TVX - 0.3, 0.475, -11.5, 0.6], [3.98, 0.99, -4.08, 2]], 0.9],
      ['antique_ceramic_vase_01', [[4.06, 0.99, -3.86, 0], [HX0 + 0.33, 1.32, -10.8, 0]], 0.95],
      ['brass_diya_lantern', [[0.02, TOPY + 0.004, 0.22, 0.7]], 0.8, () => { flame.visible = true; }],
      ['throw_pillows_01', [[TVX, 0.42, HZ1 + 0.68, 0]], 0.75],
      ['vintage_suitcase', [[HX0 + 0.33, 2.36, -11.25, Math.PI / 2]], 0.8],
      ['wall_clock', [[2.6, 2.45, -W + 0.07, 0], [TVX, 2.45, HZ1 + 0.07, 0]], 1.4, () => { clock.visible = false; }],
      ['chinese_sofa', [[TVX, 0, HZ1 + 0.6, 0]], 0.95],
      ['chinese_tea_table', [[TVX, 0, -11.55, 0]], 0.9],
      ['chinese_cabinet', [[HX0 + 0.33, 0, -11.2, Math.PI / 2]], 0.82],
      ['modern_ceiling_lamp_01', [[3.0, 2.13, -3.9, 0], [3.8, 2.13, -3.9, 0.7], [TVX, 2.13, -11.55, 0]], 1],
      ['wicker_basket_01', [[-4.45, 0, 0.05, 0.3], [3.72, 0.99, -3.72, -0.2]], 1],
      ['steel_frame_shelves_01', [[-3.4, 0, W - 0.3, Math.PI]], 1.8 / 21.41],
      ['rollershutter_door', [[-4.6, 0, W + 0.08, 0]], 1],
      ['sf_clothing_rack', [[-1.67, 0, -3.0, Math.PI / 2], [0.78, 0, 2.8, Math.PI / 2]], 0.113],
      ['sf_shirt_hanger', [[1.9, 1.08, 2.8, Math.PI / 2], [2.12, 1.08, 2.8, Math.PI / 2]], 1]
    ];
    const loader = new T.GLTFLoader();
    await Promise.all(PROPS.map(async ([name, places, sc, after]) => {
      try {
        const ab = await getAB('props/' + name + '.glb');
        const g = await new Promise((res, rej) => loader.parse(ab, '', res, rej));
        g.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        places.forEach(([x, y, z, ry], i) => { const o = i ? g.scene.clone() : g.scene; o.scale.setScalar(sc); o.position.set(x, y, z); o.rotation.y = ry; scene.add(o); if (name === 'ceiling_fan') propFan = o; if (name === 'wall_clock') propClock.push(['wall_clock_hours_hand', 'wall_clock_minute_hand', 'wall_clock_second_hand'].map(n => o.getObjectByName(n))); });
        if (after) after();
      } catch (e) { console.warn('đồ', name, e); }
    }));
  })();

  /* ---------- nhân vật ---------- */
  function skinTone(d, i, gain) { // kéo sắc của từng điểm ảnh về phía da tự nhiên ~ (1, 0.75, 0.61), giữ nguyên sáng tối và phần lớn nét môi, mắt
    const l = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2], k = l / 0.81, w = 0.66;
    d[i] = Math.min(255, (d[i] + (k - d[i]) * w) * gain); d[i + 1] = Math.min(255, (d[i + 1] + (k * 0.75 - d[i + 1]) * w) * gain); d[i + 2] = Math.min(255, (d[i + 2] + (k * 0.61 - d[i + 2]) * w) * gain);
  }
  const skinLift = l => clamp(Math.pow(164 / Math.max(l, 30), 0.65), 0.85, 1.6);
  function skinFromPhoto(id) {
    const im = IMG[id];
    try {
      if (!im || !im.naturalWidth) return null;
      const c = mkCanvas(40, 40), g = c.getContext('2d'); g.drawImage(im, 0, 0, 40, 40);
      const px = [...g.getImageData(9, 21, 6, 6).data, ...g.getImageData(25, 21, 6, 6).data, ...g.getImageData(17, 27, 6, 4).data];
      let r = 0, gg = 0, b = 0, n = 0; for (let i = 0; i < px.length; i += 4) { r += px[i]; gg += px[i + 1]; b += px[i + 2]; n++; }
      r /= n; gg /= n; b /= n;
      if (r < gg || r < 90) return null;
      const px1 = [r, gg, b]; skinTone(px1, 0, skinLift(0.3 * r + 0.59 * gg + 0.11 * b)); [r, gg, b] = px1;
      const col = new T.Color(); col.setRGB(r / 255, gg / 255, b / 255); col.convertSRGBToLinear(); return col;
    } catch (e) { return null; }
  }
  const blobTex = (() => { const c = mkCanvas(128, 128), g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 6, 64, 64, 64); r.addColorStop(0, 'rgba(0,0,0,.5)'); r.addColorStop(0.5, 'rgba(0,0,0,.2)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return texOf(c, false); })();
  const PEOPLE = makePeople({ T, scene, lin, lerp, clamp, mkCanvas, texOf, std, IMG, skinFromPhoto, skinLift, skinTone, blobTex, CALM }), RIGS = {};
  const poseActor = (a, dt) => PEOPLE.pose(a, dt);

  /* ---------- diễn viên ---------- */
  const actors = {}; let seatIds = [], extras = [], meId = null;
  const tweens = [];
  const tween = (dur, fn, done) => new Promise(res => tweens.push({ t: 0, dur, fn, done: () => { done && done(); res(); } }));
  const seatCards = Array.from({ length: 16 }, () => []);
  const chips = new Array(16).fill(null), chipAmt = new Array(16).fill(0);
  const EXTRA_SPOTS = [[-3.5, -2.0, -Math.PI], [-3.4, 2.2, -Math.PI * 0.95], [3.5, -1.2, 0], [2.6, -2.7, Math.PI / 2], [-1.6, -3.9, -Math.PI / 2], [3.3, 2.6, 0.3], [-2.6, 3.4, 2.6], [1.2, -3.8, Math.PI / 2], [-3.6, -0.2, -Math.PI], [3.6, 0.8, 0]];
  // chỗ ngồi được: [x, z, hướng mặt, độ cao mặt ghế]
  const CHAIRS = [[1.75, -3.55, -0.9 - Math.PI / 2, 0.44], [1.4, W - 0.95, 2.7 - Math.PI / 2, 0.44], [-3.8, -12.75, -Math.PI / 2, 0.44], [-2.7, (KZ0 + KZ1) / 2 + 0.1 - 0.45, -Math.PI / 2, 0.47], [-2.7, (KZ0 + KZ1) / 2 + 0.1 + 0.45, Math.PI / 2, 0.47],
    [TVX - 0.55, HZ1 + 0.66, -Math.PI / 2, 0.47], [TVX, HZ1 + 0.66, -Math.PI / 2, 0.47], [TVX + 0.55, HZ1 + 0.66, -Math.PI / 2, 0.47],
    [CX0 + 0.27, -6.5, 0, 0.47], [CX0 + 0.27, -5.9, 0, 0.47]];
  const chairBy = i => { for (const k in actors) if (actors[k].chair === i) return actors[k]; return null; };
  function placeOnChair(a, i) { const c = CHAIRS[i]; a.root.position.set(c[0], 0, c[1]); a.yaw = c[2]; a.base = 'sit'; a.sitK = 1; a.chair = i; a.chairH = c[3]; }
  // chỗ riêng: mẹ Nhàn đứng quầy, vợ chồng thầy Thuận đứng cạnh nhau
  const SPECIAL = { nhan: [3.4, -4.6, -Math.PI / 2], thuan: [-2.25, 3.5, 0.95], tuong: [-2.7, 3.2, 0.75] };
  // người máy ngồi ghế, đứng ở hành lang và nhà sau khi shop đã đủ người
  const MORE_SPOTS = [[0, 0, 0, 6], [0, 0, 0, 5], [CX1 - 0.55, -7.2, Math.PI], [0, 0, 0, 8], [HX1 - 0.8, -10.0, -2.4], [0, 0, 0, 3], [-1.95, (KZ0 + KZ1) / 2 + 0.3, 0], [0, 0, 0, 2]];
  let near = {}; const trail = [];
  function setNear(m) { near = m || {}; for (const id in actors) { const a = actors[id]; if (a.follow && !near[id]) { a.follow = null; a.returning = true; } } for (const id in near) if (actors[id] && actors[near[id]] && actors[id].seat < 0 && !puppets[id] && id !== meId) { const a = actors[id]; a.follow = near[id]; if (a.chair >= 0) { a.chair = -1; a.chairH = 0; a.base = 'stand'; } } }
  function stepFollow(a, dt) {
    const h = actors[a.follow]; if (!h) return;
    const hp = h.root.position, p = a.root.position;
    let tx, tz;
    if (h.base === 'sit' && h.seat >= 0) { const [x, z] = seatXZ(h.seat, SR + 0.5), ang = Math.atan2(x, z) + 0.32; tx = Math.sin(ang) * (SR + 0.5); tz = Math.cos(ang) * (SR + 0.5); }
    else if (h.base === 'sit') { const fx = Math.cos(h.yaw), fz = -Math.sin(h.yaw); tx = hp.x - fz * 0.62 + fx * 0.15; tz = hp.z + fx * 0.62 + fz * 0.15; if (blocked(tx, tz, a)) { tx = hp.x + fz * 0.62 + fx * 0.15; tz = hp.z - fx * 0.62 + fz * 0.15; } }
    else { // đi theo vết chân cách khoảng 0,8 m
      const L = trail.length; if (!L || Math.hypot(trail[L - 1][0] - hp.x, trail[L - 1][1] - hp.z) > 0.12) { trail.push([hp.x, hp.z]); if (trail.length > 80) trail.shift(); }
      let acc = 0, t = trail[0] || [hp.x, hp.z]; for (let k = trail.length - 1; k > 0; k--) { acc += Math.hypot(trail[k][0] - trail[k - 1][0], trail[k][1] - trail[k - 1][1]); if (acc >= 0.8) { t = trail[k - 1]; break; } }
      if (acc < 0.8) t = null; if (!t) { a.base = 'stand'; face(a, hp); return; } [tx, tz] = t;
    }
    const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
    if (d > 0.08) { const sp = Math.min(d, (d > 1.5 ? 2.2 : 1.3) * dt); p.x += dx / d * sp; p.z += dz / d * sp; a.base = 'walk'; a.walk += dt * 8; a.yaw = Math.atan2(-dz, dx); }
    else { a.base = 'stand'; face(a, hp); }
  }
  function face(a, q) { const y = Math.atan2(-(q.z - a.root.position.z), q.x - a.root.position.x); let d = y - a.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; a.yaw += d * 0.15; }
  function nearChair() { const a = actors[meId]; if (!a || !walkMode || a.chair >= 0) return -1; let best = -1, bd = 0.95; CHAIRS.forEach((c, i) => { const d = Math.hypot(c[0] - a.root.position.x, c[1] - a.root.position.z); if (d < bd && !chairBy(i)) { bd = d; best = i; } }); return best; }
  function sitChair(i) {
    const a = actors[meId], c = CHAIRS[i]; if (!a || !walkMode || !c || chairBy(i)) return Promise.resolve(false);
    a.chair = i; const p0 = a.root.position.clone(), y0 = a.yaw; let y1 = c[2]; while (y1 - y0 > Math.PI) y1 -= 2 * Math.PI; while (y1 - y0 < -Math.PI) y1 += 2 * Math.PI;
    a.base = 'walk';
    return tween(0.6, e => { a.walk += 0.2; a.root.position.set(lerp(p0.x, c[0], e), 0, lerp(p0.z, c[1], e)); a.yaw = lerp(y0, y1, e); }, () => { if (a.chair === i) { a.chairH = c[3]; a.base = 'sit'; a.yaw = c[2]; } }).then(() => true);
  }
  function leaveChair(a) { if (!a || a.chair < 0 || a.chair == null) return false; const c = CHAIRS[a.chair]; a.chair = -1; a.base = 'stand'; const fx = Math.cos(c[2]), fz = -Math.sin(c[2]); const x = c[0] + fx * 0.5, z = c[1] + fz * 0.5; const p0 = a.root.position.clone(); tween(0.45, e => { a.root.position.x = lerp(p0.x, x, e); a.root.position.z = lerp(p0.z, z, e); }, () => { a.chairH = 0; }); return true; }
  function homeOf(a) { if (a.seat >= 0) { const [x, z] = seatXZ(a.seat); return [x, z, faceYaw(a.seat)]; } if (a.sitHome != null) { const c = CHAIRS[a.sitHome]; return [c[0], c[1], c[2]]; } if (!a.home) a.home = EXTRA_SPOTS[0]; return a.home; }
  const mkA = c => { const rig = RIGS[c.av] || Object.values(RIGS).find(r => r.name[0] === (c.g || 'm')) || Object.values(RIGS)[0], a = rig ? PEOPLE.make(c, rig) : PEOPLE.block(c); if (!humansOK) a.root.visible = false; return a; };
  function rebuildActors() {
    for (const id in actors) {
      const o = actors[id], n = mkA(CH[id]);
      n.root.position.copy(o.root.position); n.yaw = o.yaw; n.base = o.base; n.sitK = o.base === 'sit' ? 1 : 0; n.seat = o.seat; n.home = o.home; n.returning = o.returning; n.goal = o.goal; n.chair = o.chair; n.chairH = o.chairH; n.follow = o.follow; n.sitHome = o.sitHome;
      scene.remove(o.root); actors[id] = n; if (intro && intro.a === o) intro.a = n;
    }
  }
  let humansOK = false, readyRes = null; const humansReady = new Promise(r => readyRes = r);
  // bé Ngọc lớp 12 ngồi ôn thi ở phòng riêng, không vào chơi bài
  const NGOC = { id: 'ngoc', name: 'bé Ngọc', g: 'f', av: 'f12', top: '#f4f6fb', tint: 0.9 };
  const npcs = {};
  function spawnNpcs() {
    for (const id in npcs) { scene.remove(npcs[id].root); delete npcs[id]; }
    const a = npcs.ngoc = mkA(NGOC); a.seat = -1; a.chair = -1; a.root.position.set(NGOC_SPOT[0], 0, NGOC_SPOT[1]); a.yaw = 0; a.base = 'sit'; a.sitK = 1; a.chairH = 0.47; a.chairPose = PEOPLE.STUDY; a.root.scale.setScalar(0.97); a.studyT = 4;
  }
  function stepNpcs(dt) { for (const id in npcs) { const a = npcs[id]; a.studyT -= dt; if (a.studyT < 0 && !a.anim) { a.studyT = 6 + Math.random() * 8; a.anim = { kind: Math.random() < 0.5 ? 'think' : 'nod', t: 0, dur: 2.4 }; } const show = !a.G || inView(a); if (a.G) a.model.visible = show; if (show) poseActor(a, dt); } }
  function markReady() { if (humansOK) return; humansOK = true; for (const id in actors) actors[id].root.visible = true; for (const id in npcs) npcs[id].root.visible = true; readyRes(); }
  setTimeout(markReady, 30000); // mạng quá chậm thì vẫn cho chơi với người khối
  function loadHuman() { // tải các mẫu người thật rồi thay cho người khối
    if (!T.GLTFLoader || !T.SkeletonUtils) { markReady(); return; }
    const parse = ab => new Promise((res, rej) => new T.GLTFLoader().parse(ab, '', res, rej));
    Promise.all(Object.keys(PEOPLE.AV).map(n => getAB('people/' + n + '.glb').then(parse).then(g => { RIGS[n] = PEOPLE.prep(n, g, n[0] === 'f' ? 1.62 : 1.72); }).catch(e => console.warn('Không tải được mẫu người', n, e))))
      .then(() => { if (Object.keys(RIGS).length) rebuildActors(); }).catch(e => console.warn('Không dựng được người thật', e))
      .then(() => { markReady(); try { spawnNpcs(); } catch (e) { console.warn('bé Ngọc', e); } });
  }
  loadHuman();
  const newA = c => mkA(c);
  function freeActor(a) { scene.remove(a.root); setTimeout(() => a.root.traverse(o => { if (o.isSkinnedMesh && o.skeleton) o.skeleton.dispose(); if (o.isMesh && !o.isSkinnedMesh) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { m.dispose(); }); }), 4000); }
  function setCast(ids, extraIds, me) {
    meId = me || null; walkMode = false; setSeatCount(ids.length);
    const old = {}; for (const k in actors) { old[k] = actors[k]; delete actors[k]; }
    for (const k in puppets) delete puppets[k];
    const mkA = c => { // người vẫn còn trong tiệm thì dùng lại, khỏi dựng lại cả đám mỗi khi có ai vào ra
      const a = old[c.id]; if (!a) return newA(c); delete old[c.id];
      if (a.held) { a.R.hand.remove(a.held.obj); a.held.done && a.held.done(); }
      return Object.assign(a, { held: null, anim: null, base: 'stand', sitK: 0, look: 0, goal: null, follow: null, returning: false, home: null, sitHome: null, wander: 0 });
    };
    seatIds = ids.slice(); extras = extraIds.slice();
    ids.forEach((id, i) => { if (!id) return; const a = actors[id] = mkA(CH[id]); a.chair = -1; a.chairH = 0; const [x, z] = seatXZ(i); a.root.position.set(x, 0, z); a.yaw = faceYaw(i); a.base = 'sit'; a.sitK = 1; a.seat = i; });
    let si = 0; const spots = EXTRA_SPOTS.concat(MORE_SPOTS);
    extraIds.forEach(id => { const a = actors[id] = mkA(CH[id]); a.seat = -1; a.chair = -1; a.chairH = 0;
      let s = SPECIAL[id]; if (!s) { s = spots[si++ % spots.length]; while (s.length > 3 && chairBy(s[3]) && si < spots.length * 2) s = spots[si++ % spots.length]; }
      if (s.length > 3 && !chairBy(s[3])) { placeOnChair(a, s[3]); a.home = null; a.sitHome = s[3]; return; }
      if (s.length > 3) s = EXTRA_SPOTS[si % EXTRA_SPOTS.length];
      a.root.position.set(s[0], 0, s[1]); a.yaw = s[2]; a.base = 'stand'; a.home = s; });
    for (const k in old) freeActor(old[k]);
    trail.length = 0; setNear(near);
    for (const g of seatCards.flat()) liveG.remove(g); seatCards.forEach(a => a.length = 0);
    for (let i = 0; i < 16; i++) { if (chips[i]) liveG.remove(chips[i]); chips[i] = null; chipAmt[i] = 0; }
  }
  const actorAtSeat = i => actors[seatIds[i]];

  /* ---------- camera xoay quanh: kéo để xoay, lăn hoặc chụm 2 ngón để phóng to ---------- */
  const DEF = { az: 0.42, el: 0.7, dist: 3.9 }; let distK = 1;
  const orbit = { ...DEF, tgt: new T.Vector3(0, 0.3, 0), goalTgt: new T.Vector3(0, 0.3, 0) };
  const sm = { az: DEF.az, el: DEF.el, dist: DEF.dist }; // góc nhìn thật, đuổi theo góc người chơi muốn cho êm tay
  function resetView() { const t = Math.PI * 2; sm.az = DEF.az + (((sm.az - DEF.az + Math.PI) % t + t) % t) - Math.PI; Object.assign(orbit, DEF); }
  const ptrs = new Map(); let pinch0 = 0, dist0 = 0;
  canvas.addEventListener('pointerdown', e => { ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { canvas.setPointerCapture(e.pointerId); } catch (_) {} if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); dist0 = orbit.dist; } });
  canvas.addEventListener('pointermove', e => {
    const p = ptrs.get(e.pointerId); if (!p || intro) return;
    if (ptrs.size === 2) { p.x = e.clientX; p.y = e.clientY; const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch0 && d) orbit.dist = clamp(dist0 * pinch0 / d, 0.9, 6.5); return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    orbit.az -= dx * 0.006; orbit.el = clamp(orbit.el + dy * 0.0045, 0.08, 1.4);
  });
  const ptrUp = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch0 = 0; };
  canvas.addEventListener('pointerup', ptrUp); canvas.addEventListener('pointercancel', ptrUp);
  canvas.addEventListener('wheel', e => { e.preventDefault(); orbit.dist = clamp(orbit.dist * (1 + Math.sign(e.deltaY) * 0.08), 0.9, 6.5); }, { passive: false });
  canvas.addEventListener('dblclick', resetView);
  function placeCamera(dt) {
    orbit.tgt.lerp(orbit.goalTgt, Math.min(1, dt * (walkMode ? 10 : 4)));
    const f = walkMode || !dt ? 1 : 1 - Math.exp(-dt * 13); sm.az += (orbit.az - sm.az) * f; sm.el += (orbit.el - sm.el) * f; sm.dist += (orbit.dist - sm.dist) * f;
    const ce = Math.cos(sm.el), dd = sm.dist * distK, p = new T.Vector3(orbit.tgt.x + Math.sin(sm.az) * ce * dd, orbit.tgt.y + Math.sin(sm.el) * dd, orbit.tgt.z + Math.cos(sm.az) * ce * dd);
    p.y = clamp(p.y, 0.25, 3.15);
    if (walkMode) { // đi dạo: camera đi theo khắp nhà; chỗ hẹp thì hạ ngang tầm mắt, xoay dọc theo lối đi, không bao giờ nằm sau tường
      const t = orbit.goalTgt.clone(); if (!camOK(t)) { lookOff.set(0, 0, 0); return t; }
      const reach = (az, el, max) => { const c = Math.cos(el), dx = Math.sin(az) * c, dy = Math.sin(el), dz = Math.cos(az) * c; let ok = 0; for (let d = 0.05; d <= max; d += 0.05) { _cq.set(t.x + dx * d, clamp(t.y + dy * d, 0.25, 3.15), t.z + dz * d); if (!camOK(_cq)) break; ok = d; } return ok; };
      const tight = reach(orbit.az, orbit.el, dd) < Math.min(dd, 1.8) - 0.05;
      camTight = lerp(camTight, tight ? 1 : 0, Math.min(1, dt * 3));
      const el = lerp(orbit.el, 0.12, camTight); // chỗ hẹp: camera hạ xuống gần ngang tầm mắt
      // bị tường chặn mà không kéo chuột: xoay dần camera về hướng còn trống (thường là dọc hành lang)
      if (tight && ptrs.size === 0 && dt > 0) { let best = 0, bestR = reach(orbit.az, el, dd) + 0.25; for (const o of [0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.25, -1.25, 1.6, -1.6, 2.2, -2.2, Math.PI]) { const r = reach(orbit.az + o, el, dd); if (r > bestR + 0.2) { bestR = r; best = o; } if (r >= Math.min(dd, 1.8)) break; } if (best) orbit.az += best * Math.min(1, dt * 1.6); }
      const ce2 = Math.cos(el), dir = new T.Vector3(Math.sin(orbit.az) * ce2, Math.sin(el), Math.cos(orbit.az) * ce2);
      const ok = reach(orbit.az, el, dd), want = Math.max(0.3, ok - 0.12);
      camD = want < camD ? want : lerp(camD, want, Math.min(1, dt * 2.5)); // gặp tường thì sát lại ngay, ra chỗ rộng thì lùi ra từ từ
      const q = t.clone().addScaledVector(dir, Math.min(camD, dd)); q.y = clamp(q.y, 0.25, 3.15);
      if (camD < 1.2) { q.x += Math.cos(orbit.az) * 0.22 * (1.2 - camD); q.z -= Math.sin(orbit.az) * 0.22 * (1.2 - camD); if (!camOK(q)) q.copy(t).addScaledVector(dir, Math.min(camD, dd)); q.y = Math.max(q.y, 1.45); } // nhìn qua vai, ngang mắt
      // nhìn về phía trước người chứ không nhìn xuống đỉnh đầu
      lookOff.set(-Math.sin(orbit.az) * 1.6 * camTight, 0.35 * camTight, -Math.cos(orbit.az) * 1.6 * camTight);
      return q;
    }
    lookOff.set(0, 0, 0);
    camD = dd; p.x = clamp(p.x, -W + 0.2, W - 0.2); p.z = clamp(p.z, -W + 0.2, W - 0.2); return p;
  }
  // vùng camera được đứng: các phòng và các ô cửa (ô cửa thấp hơn trần)
  let camD = 3.9, CAM_ROOMS = null, camTight = 0; const lookOff = new T.Vector3(), _cq = new T.Vector3(), _lk = new T.Vector3();
  function camOK(v) {
    if (!CAM_ROOMS) { const M = 0.13, R = [[-W + 0.15, W - 0.15, -W + 0.15, W - 0.15, 3.15], [-0.85, 0.85, W - 0.3, W + 0.3, 2.2], [-7, 7, W + 0.95, W + 7, 5.5], [-0.95, 0.95, W + 0.2, W + 1.1, 2.4], [OX0 + 0.1, OX1 - 0.1, -W - 0.3, -W + 0.3, OH - 0.12], [CX0 + M, CX1 - M, HZ0 + M, -W - M, 3.15], [CX0 + M, CX1 - M, HZ0 - 0.3, HZ0 + 0.3, 2.1],
        [HX0 + M, HX1 - M, HZ1 + M, HZ0 - M, 3.15], [HX0 + M, CR1 - 0.1, HZ1 - 0.3, HZ1 + 0.3, 2.05], [HX0 + M, CR1 - M, RZ2 + M, HZ1 - M, 3.15], [CR1 + M, HX1 - M, RZ2 + M, RZ1 - M, 3.15], [-4.97, -4.33, RZ2 - 0.3, RZ2 + 0.3, 2.0], [HX0 + M, HX1 - M, YZ1 + M, RZ2 - M, 2.7],
        [CR1 + M, HX1 - M, KZ1 + M, KZ0 - M, 3.15], [CR1 + M, HX1 - M, AZ1 + M, AZ0 - M, 3.15], [CR1 + M, HX1 - M, RZ1 + M, BZ0 - M, 3.15]];
      for (const c of RDOORS) R.push([CR1 - 0.3, CR1 + 0.3, c - 0.3, c + 0.3, 2.0]); CAM_ROOMS = R; }
    for (const [x0, x1, z0, z1, y1] of CAM_ROOMS) if (v.x > x0 && v.x < x1 && v.z > z0 && v.z < z1 && v.y < y1 && v.y > 0.15) return true;
    return false;
  }

  /* ---------- đứng dậy đi dạo ---------- */
  const BLOCKS = [[-4.6, -4.0, -3.9, 3.5], [3.9, 4.7, -2.8, 0.6], [2.5, 4.3, -4.4, -3.4], [-3.0, -2.2, -4.5, -2.7], [2.5, 3.3, -4.5, -2.9], [-1.9, 1.9, -5.1, -4.4], [4.0, 5.1, 2.5, 4.1], [-2.0, -1.1, W - 0.5, W], [-2.6, -2.0, W - 1.0, W - 0.4], [2.0, 2.6, W - 1.0, W - 0.4], [1.4, 2.1, -3.9, -3.2], [1.1, 1.9, W - 1.25, W], [3.1, 4.3, W - 0.6, W], [4.0, 4.9, -3.4, -2.9], [-4.7, -4.2, -0.2, 0.3], [-3.9, -2.9, W - 0.55, W], [3.55, 4.25, 1.3, 2.0], [2.2, 2.7, -4.1, -3.4], [-1.8, 0.0, -3.25, -2.75], [0.65, 2.45, 2.55, 3.05]];
  const HOME_BLOCKS = [[TVX - 1.2, HX1, HZ1, HZ1 + 1.1], [TVX - 0.45, TVX + 0.45, -12.0, -11.1], [HX0, HX0 + 0.6, -11.85, -10.55], [TVX - 0.92, TVX + 0.92, HZ0 - 0.5, HZ0], [-4.05, -3.55, -13.0, -12.5], [-3.55, -3.05, HZ1, HZ1 + 0.55]];
  function blocked(x, z, self) {
    if (z < -W + 0.3) { // nhà sau
      const inDoor = x > OX0 + 0.15 && x < OX1 - 0.15;
      if (z > -W - 0.25) { if (!inDoor) return true; }
      else if (z > HZ0 + 0.25) { // hành lang
        if (x < CX0 + 0.28 || x > CX1 - 0.28) return true;
        for (const [x0, x1, z0, z1] of HALL_BLOCKS) if (x > x0 - 0.2 && x < x1 + 0.2 && z > z0 - 0.2 && z < z1 + 0.2) return true;
        return false;
      }
      else if (z > HZ0 - 0.25) { if (x < CX0 + 0.2 || x > CX1 - 0.2) return true; }
      else if (z < HZ1 + 0.3) { // cửa sau và các phòng phía sau
        if (z > HZ1 - 0.25) return !(x > HX0 + 0.3 && x < CR1 - 0.22) || (z > HZ1 && HOME_BLOCKS.some(([x0, x1, z0, z1]) => x > x0 - 0.2 && x < x1 + 0.2 && z > z0 - 0.2 && z < z1 + 0.2));
        if (x < HX0 + 0.3 || x > HX1 - 0.3 || z < YZ1 + 0.3) return true;
        if (Math.abs(z - RZ2) < 0.25) return x < -4.84 || x > -4.46;
        if (z < RZ2) return REAR.YARD.some(([x0, x1, z0, z1]) => x > x0 - 0.2 && x < x1 + 0.2 && z > z0 - 0.2 && z < z1 + 0.2);
        if (Math.abs(x - CR1) < 0.25 && !RDOORS.some(c => Math.abs(z - c) < 0.26)) return true;
        if (x > CR1 && RZW.some(w => Math.abs(z - w) < 0.25)) return true;
        if (z < RZ1) return x > CR1 && REAR.WC.some(([x0, x1, z0, z1]) => x > x0 - 0.16 && x < x1 + 0.16 && z > z0 - 0.16 && z < z1 + 0.16);
        for (const [x0, x1, z0, z1] of REAR_BLOCKS) if (x > x0 - 0.2 && x < x1 + 0.2 && z > z0 - 0.2 && z < z1 + 0.2) return true;
        return false;
      }
      else if (x < HX0 + 0.3 || x > HX1 - 0.3) return true;
      for (const [x0, x1, z0, z1] of HOME_BLOCKS) if (x > x0 - 0.2 && x < x1 + 0.2 && z > z0 - 0.2 && z < z1 + 0.2) return true;
      return false;
    }
    if (z > W - 0.25) { // ra cửa trước, đứng trên vỉa hè ngắm mặt tiền
      if (z < W + 0.25) return Math.abs(x) > 0.7;
      if (z > W + 2.85 || Math.abs(x) > 6.6) return true;
      for (const [x0, x1, z0, z1] of FRONT_BLOCKS) if (x > x0 - 0.2 && x < x1 + 0.2 && z > z0 - 0.2 && z < z1 + 0.2) return true;
      return false;
    }
    if (Math.abs(x) > W - 0.3) return true;
    for (const [x0, x1, z0, z1] of BLOCKS) if (x > x0 - 0.2 && x < x1 + 0.2 && z > z0 - 0.2 && z < z1 + 0.2) return true;
    for (const [x0, x1, z0, z1] of FB_BLOCKS) if (x > x0 - 0.2 && x < x1 + 0.2 && z > z0 - 0.2 && z < z1 + 0.2) return true;
    if (Math.hypot(x, z) < SR + 0.25) return true;
    return false;
  }
  let walkMode = false;
  function walkActor(a, ix, iz, dt) {
    const m = Math.hypot(ix, iz);
    if (a && a.chair >= 0 && a.base === 'sit' && m > 0.3) { leaveChair(a); return; }
    if (!a || a.base === 'sit' || a.chair >= 0) return;
    if (m < 0.01) { if (a.base === 'walk') a.base = 'stand'; return; }
    const az = orbit.az, fx = -Math.sin(az), fz = -Math.cos(az), rx = Math.cos(az), rz = -Math.sin(az);
    const vx = (fx * iz + rx * ix) / m, vz = (fz * iz + rz * ix) / m, sp = 1.35 * dt;
    const p = a.root.position;
    if (!blocked(p.x + vx * sp, p.z, a)) p.x += vx * sp;
    if (!blocked(p.x, p.z + vz * sp, a)) p.z += vz * sp;
    a.base = 'walk'; a.walk += dt * 8;
    const ty = Math.atan2(-vz, vx); let d = ty - a.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; a.yaw += d * Math.min(1, dt * 10);
  }
  function standUp() {
    const a = actors[meId]; if (!a || intro) return false; walkMode = true; a.anim = null;
    if (a.seat >= 0) { a.base = 'stand'; const p0 = a.root.position.clone(), [x, z] = seatXZ(a.seat, SR + 0.42); tween(0.5, e => { a.root.position.x = lerp(p0.x, x, e); a.root.position.z = lerp(p0.z, z, e); }); }
    orbit.dist = 2.6; orbit.el = 0.35; return true;
  }
  function sitDown() {
    const a = actors[meId]; walkMode = false; if (!a) return Promise.resolve();
    resetView(); if (a.chair >= 0) { a.chair = -1; a.chairH = 0; a.base = 'stand'; }
    if (a.seat < 0) { a.base = 'stand'; return Promise.resolve(); }
    const [x, z] = seatXZ(a.seat), p0 = a.root.position.clone(), y0 = a.yaw, y1 = faceYaw(a.seat), d = Math.hypot(p0.x - x, p0.z - z);
    a.base = 'walk';
    return tween(Math.min(3, 0.3 + d / 1.4), e => { a.walk += 0.25; a.root.position.set(lerp(p0.x, x, e), 0, lerp(p0.z, z, e)); a.yaw = lerp(y0, y1, e); }, () => { a.base = 'sit'; a.yaw = y1; });
  }
  const puppets = {};
  function setPuppet(id, p) { const a = actors[id]; if (!a || id === meId) return; if (p) { puppets[id] = p; a.follow = null; } else if (puppets[id]) { delete puppets[id]; a.chair = -1; a.chairH = 0; a.returning = true; } }
  function stepPuppets(dt) {
    for (const id in actors) {
      const a = actors[id]; if (id === meId) continue;
      const p = puppets[id];
      if (p && p.c >= 0 && CHAIRS[p.c]) { const c = CHAIRS[p.c]; if (a.chair !== p.c) { const o = chairBy(p.c); if (o && o !== a) leaveChair(o); a.chair = p.c; } const dx = c[0] - a.root.position.x, dz = c[1] - a.root.position.z, d = Math.hypot(dx, dz); if (d > 0.05 && a.base !== 'sit') { const s = Math.min(d, 1.6 * dt); a.root.position.x += dx / d * s; a.root.position.z += dz / d * s; a.base = 'walk'; a.walk += dt * 8; a.yaw = Math.atan2(-dz, dx); } else { a.root.position.set(c[0], 0, c[1]); a.yaw = c[2]; a.chairH = c[3]; a.base = 'sit'; } continue; }
      if (p && a.chair >= 0) { a.chair = -1; a.chairH = 0; }
      if (p) { if (a.base === 'sit') a.base = 'stand'; const dx = p.x - a.root.position.x, dz = p.z - a.root.position.z, d = Math.hypot(dx, dz);
        if (d > 0.05) { a.base = 'walk'; a.walk += dt * 8; const s = Math.min(d, Math.max(1.4, d * 3) * dt); a.root.position.x += dx / d * s; a.root.position.z += dz / d * s; a.yaw = Math.atan2(-dz, dx); } else { a.base = 'stand'; a.yaw = p.yaw; } continue; }
      if (a.returning) { const [x, z, yw] = homeOf(a); const dx = x - a.root.position.x, dz = z - a.root.position.z, d = Math.hypot(dx, dz);
        if (d > 0.05) { a.base = 'walk'; a.walk += dt * 8; const s = Math.min(d, 1.4 * dt); a.root.position.x += dx / d * s; a.root.position.z += dz / d * s; a.yaw = Math.atan2(-dz, dx); }
        else { a.returning = false; a.yaw = yw; a.base = a.seat >= 0 ? 'sit' : 'stand'; if (a.seat < 0 && a.sitHome != null && !chairBy(a.sitHome)) placeOnChair(a, a.sitHome); } }
      if (a.follow && !puppets[id]) stepFollow(a, dt);
    }
  }

  /* ---------- cảnh mở đầu: bước vào shop ---------- */
  let intro = null, doorOpenK = 0;
  const camPos = new T.Vector3(), camLook = new T.Vector3();
  function playIntro(id, greeter, onGreet) {
    return new Promise(res => {
      const a = actors[id]; if (!a || a.seat < 0) { onGreet && onGreet(); res(); return; }
      a.base = 'walk'; a.sitK = 0; a.root.position.set(0.05, 0, W + 2.6); a.yaw = Math.PI / 2;
      const [sx, sz] = seatXZ(a.seat, SR + 0.45);
      const path = [[0.05, W + 2.6], [0.05, W - 0.9], [sx > 0 ? 1.9 : -1.9, Math.min(W - 1.2, Math.max(sz, 1.9))], [sx, sz]];
      intro = { a, path, seg: 0, res, greeted: false, greeter, onGreet, sitting: 0 };
      camPos.set(0.9, 1.75, W + 5.4); camLook.set(0, 1.25, W - 1);
    });
  }
  function skipIntro() { if (!intro) return; const a = intro.a; const [x, z] = seatXZ(a.seat); a.root.position.set(x, 0, z); a.yaw = faceYaw(a.seat); a.base = 'sit'; a.sitK = 1; const r = intro.res; if (!intro.greeted && intro.onGreet) intro.onGreet(); intro = null; resetView(); doorL.position.x = -0.47; doorR.position.x = 0.47; r(); }
  function stepIntro(dt) {
    const I = intro; if (!I) return; const a = I.a;
    const dz = a.root.position.z - W, open = Math.max(0, Math.min(1, (3 - Math.abs(dz)) / 1.6));
    doorL.position.x = -0.47 - open * 0.8; doorR.position.x = 0.47 + open * 0.8;
    if (I.seg < I.path.length - 1) {
      const [x0, z0] = I.path[I.seg], [x1, z1] = I.path[I.seg + 1]; const dx = x1 - x0, dzz = z1 - z0, len = Math.hypot(dx, dzz);
      I.d = (I.d || 0) + dt * 1.3; a.walk += dt * 7.5;
      const k = Math.min(1, I.d / len); a.root.position.set(x0 + dx * k, 0, z0 + dzz * k);
      const ty = Math.atan2(-dzz, dx); let d = ty - a.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; a.yaw += d * Math.min(1, dt * 8);
      if (k >= 1) { I.seg++; I.d = 0; }
      if (!I.greeted && a.root.position.z < W - 0.4) { I.greeted = true; I.onGreet && I.onGreet(); const g = actors[I.greeter]; if (g && g !== a) g.anim = { kind: 'wave', t: 0, dur: 1.6 }; }
      const p = a.root.position;
      camPos.lerp(new T.Vector3(p.x + 0.55, 1.75, p.z + 2.5), Math.min(1, dt * 2.2)); camLook.lerp(new T.Vector3(p.x * 0.5, 0.8, p.z - 2.5), Math.min(1, dt * 2.2));
    } else {
      I.sitting += dt / 0.8; a.base = 'sit';
      const [sx, sz] = seatXZ(a.seat), [bx, bz] = seatXZ(a.seat, SR + 0.45), k = ease(Math.min(1, I.sitting));
      a.root.position.set(lerp(bx, sx, k), 0, lerp(bz, sz, k)); a.yaw = faceYaw(a.seat);
      camPos.lerp(placeCamera(0), Math.min(1, dt * 2.2)); camLook.lerp(orbit.tgt, Math.min(1, dt * 2.2));
      if (I.sitting >= 1.7) { const r = I.res; intro = null; r(); }
    }
  }

  /* ---------- bài & chip ---------- */
  const tmp = new T.Vector3();
  function cardTarget(seat, k) {
    const a = seatAng(seat), r = SR - 0.81, off = (k - 2) * 0.075 + (seat === DSEAT ? -0.08 : 0);
    return { x: Math.sin(a) * r + Math.cos(a) * off, z: Math.cos(a) * r - Math.sin(a) * off, ry: a, y: TOPY + 0.004 + k * 0.0026 };
  }
  async function dealCard(seat, card, faceUp, instant) {
    const g = cardMesh(card); liveG.add(g);
    const k = seatCards[seat].length; seatCards[seat].push(g);
    const tg = cardTarget(seat, k), from = deck.position;
    if (instant) { g.position.set(tg.x, tg.y, tg.z); g.rotation.set(0, tg.ry, faceUp ? 0 : Math.PI); return; }
    const dealer = actorAtSeat(DSEAT); if (dealer && dealer.base === 'sit') dealer.anim = { kind: 'deal', t: 0, dur: 0.38 };
    g.position.copy(from); g.rotation.set(0, 0, Math.PI);
    await tween(0.34, e => {
      const q = ease(e); g.position.set(lerp(from.x, tg.x, q), lerp(from.y, tg.y, q) + Math.sin(Math.PI * e) * 0.16, lerp(from.z, tg.z, q));
      g.rotation.y = CALM ? lerp(0, tg.ry, q) : tg.ry - (1 - e) * (1 - e) * Math.PI * 2; g.rotation.z = faceUp ? lerp(Math.PI, 0, q) : Math.PI; g.rotation.x = CALM ? 0 : Math.sin(Math.PI * e) * 0.25;
    });
  }
  function revealSeat(seat) {
    return Promise.all(seatCards[seat].map((g, k) => {
      const z0 = g.rotation.z, tg = cardTarget(seat, k); if (Math.abs(z0) < 0.01) return null;
      const late = k * 0.09, D = 0.42 + late; return tween(D, e => { const q = ease(clamp((e * D - late) / 0.42, 0, 1)); g.rotation.z = lerp(z0, 0, q); g.position.y = tg.y + Math.sin(Math.PI * q) * 0.11; });
    }));
  }
  async function peekSeat(seat, ms) {
    await Promise.all(seatCards[seat].map((g, k) => { const z0 = g.rotation.z; return tween(0.4, e => { g.rotation.z = lerp(z0, 0, ease(e)); g.position.y = cardTarget(seat, k).y + 0.03 * e; }); }));
    await new Promise(r => setTimeout(r, ms));
    await Promise.all(seatCards[seat].map((g, k) => tween(0.4, e => { g.rotation.z = lerp(0, Math.PI, ease(e)); g.position.y = cardTarget(seat, k).y + 0.03 * (1 - e); })));
  }
  function clearCards() {
    const all = seatCards.flat(); seatCards.forEach(a => a.length = 0);
    return Promise.all(all.map(g => { const p0 = g.position.clone(), z0 = g.rotation.z; return tween(0.45, e => { g.position.lerpVectors(p0, deck.position, ease(e)); g.rotation.z = lerp(z0, Math.PI, e); }, () => liveG.remove(g)); }));
  }
  const cardCount = seat => seatCards[seat].length;
  const CHIP_COL = ['#e63946', '#2a9d8f', '#3a86ff', '#111111', '#f4a261', '#8e7dff'];
  const chipG = new T.CylinderGeometry(0.026, 0.026, 0.009, 20), chipRingG = new T.TorusGeometry(0.02, 0.002, 4, 18).rotateX(Math.PI / 2), chipMs = CHIP_COL.map(c => std(c, 0.4)), chipRingM = std('#ffffff', 0.4);
  function chipStack(amount) {
    const g = new T.Group(), n = Math.max(1, Math.min(8, Math.round(amount / 5000)));
    for (let i = 0; i < n; i++) { const m = new T.Mesh(chipG, chipMs[i % chipMs.length]); m.position.y = i * 0.0095 + 0.005; m.rotation.y = i; m.castShadow = true; const s = new T.Mesh(chipRingG, chipRingM); s.position.y = 0.0048; m.add(s); g.add(m); }
    return g;
  }
  // phỉnh bay tách rời rồi chồng khít lại lúc chạm sàn
  const spreadChips = (g, k) => { if (!CALM) g.children.forEach((m, i) => { m.position.y = i * (0.0095 + 0.03 * k) + 0.005; m.rotation.z = k * 0.5 * (i % 2 ? 1 : -1); }); };
  function chipPos(seat) { const a = seatAng(seat), r = SR - 0.96, off = -0.17; return new T.Vector3(Math.sin(a) * r + Math.cos(a) * off, TOPY, Math.cos(a) * r - Math.sin(a) * off); }
  async function setBet(seat, amount, instant) {
    if (chipAmt[seat] === (amount || 0)) return;
    if (chips[seat]) { liveG.remove(chips[seat]); chips[seat] = null; }
    chipAmt[seat] = amount || 0;
    if (!amount) return;
    const g = chipStack(amount); chips[seat] = g; liveG.add(g);
    const to = chipPos(seat); if (instant) { g.position.copy(to); return; }
    const [x, z] = seatXZ(seat, 1.25), from = new T.Vector3(x, 0.35, z);
    spreadChips(g, 1);
    await tween(0.35, e => { g.position.lerpVectors(from, to, ease(e)); g.position.y += Math.sin(Math.PI * e) * 0.12; spreadChips(g, 1 - ease(e)); });
  }
  async function betBack(seat) {
    const g = chips[seat]; chipAmt[seat] = 0; if (!g) return; chips[seat] = null; const p0 = g.position.clone(); const [x, z] = seatXZ(seat, 1.3);
    await tween(0.45, e => { g.position.set(lerp(p0.x, x, ease(e)), p0.y + Math.sin(Math.PI * e) * 0.2, lerp(p0.z, z, ease(e))); }, () => liveG.remove(g));
  }
  async function payout(seat, m, amount) {
    if (!m) { await betBack(seat); return; }
    const g = chips[seat]; chips[seat] = null; chipAmt[seat] = 0;
    if (m < 0) { if (!g) return; const p0 = g.position.clone(), to = chipPos(DSEAT); await tween(0.55, e => { g.position.lerpVectors(p0, to, ease(e)); g.position.y += Math.sin(Math.PI * e) * 0.15; }, () => liveG.remove(g)); return; }
    const win = chipStack(amount * m); liveG.add(win); const p0 = chipPos(DSEAT), to = chipPos(seat); to.x += 0.06;
    await tween(0.55, e => { win.position.lerpVectors(p0, to, ease(e)); win.position.y += Math.sin(Math.PI * e) * 0.22; spreadChips(win, Math.sin(Math.PI * e)); });
    burst(to, m);
    if (g) liveG.remove(g);
    await new Promise(r => setTimeout(r, 300)); const q0 = win.position.clone(), [x, z] = seatXZ(seat, 0.95);
    await tween(0.4, e => win.position.set(lerp(q0.x, x, e), q0.y + e * 0.2, lerp(q0.z, z, e)), () => liveG.remove(win));
  }

  /* ---------- hiệu ứng: vòng sáng tới lượt, pháo giấy khi thắng, hơi trà ---------- */
  const softTex = (() => { const c = mkCanvas(64, 64), g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return texOf(c); })();
  const ringTex = (() => { const c = mkCanvas(256, 256), g = c.getContext('2d'), r = g.createRadialGradient(128, 128, 60, 128, 128, 126); r.addColorStop(0, 'rgba(255,207,90,0)'); r.addColorStop(0.62, 'rgba(255,207,90,.35)'); r.addColorStop(0.78, 'rgba(255,236,170,1)'); r.addColorStop(0.86, 'rgba(255,207,90,.4)'); r.addColorStop(1, 'rgba(255,207,90,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); return texOf(c); })();
  const ring = new T.Mesh(new T.PlaneGeometry(1.25, 1.25), new T.MeshBasicMaterial({ map: ringTex, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; ring.visible = false; liveG.add(ring);
  let turnSeat = -1;
  function setTurn(i) { if (i === turnSeat) return; turnSeat = i; if (i >= 0 && !ring.visible) { const [x, z] = seatXZ(i); ring.position.set(x, 0.02, z); ring.visible = true; } }
  const CN = 150, CONF = ['#ffcf5a', '#ff7aa8', '#7ee2a8', '#48cae4', '#ffffff', '#f4a261'].map(lin);
  const conf = new T.InstancedMesh(new T.PlaneGeometry(0.022, 0.034), new T.MeshBasicMaterial({ side: T.DoubleSide }), CN); conf.frustumCulled = false; conf.visible = false; liveG.add(conf);
  const bits = Array.from({ length: CN }, (_, i) => { conf.setColorAt(i, CONF[i % CONF.length]); return { p: new T.Vector3(), v: new T.Vector3(), r: new T.Euler(), s: 0, life: 0 }; }); let bitI = 0;
  const _o = new T.Object3D();
  function burst(at, m) { // m: thắng gấp mấy lần
    if (CALM) return; const n = m >= 3 ? 120 : m >= 2 ? 80 : 36; conf.visible = true;
    for (let i = 0; i < n; i++) { const b = bits[bitI = (bitI + 1) % CN], a = Math.random() * Math.PI * 2, sp = 0.25 + Math.random() * 0.65; b.p.copy(at); b.p.y += 0.04; b.v.set(Math.cos(a) * sp, 1.3 + Math.random() * (m >= 2 ? 1.7 : 1.0), Math.sin(a) * sp); b.r.set(Math.random() * 6, Math.random() * 6, 0); b.s = Math.random() * 10 + 4; b.life = 1.5 + Math.random() * 0.8; }
  }
  const flame = new T.Sprite(new T.SpriteMaterial({ map: softTex, color: '#ffb45a', transparent: true, opacity: 0.6, depthWrite: false, blending: T.AdditiveBlending })); flame.position.set(0.03, 0.079, 0.22); flame.scale.setScalar(0.2); flame.visible = false; liveG.add(flame);
  const lanterns = [];
  { const prof = [[0.05, -0.15], [0.105, -0.12], [0.16, -0.06], [0.178, 0], [0.16, 0.06], [0.105, 0.12], [0.05, 0.15]].map(([r, y]) => new T.Vector2(r, y));
    const silk = (() => { const c = mkCanvas(256, 128), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#6a4a30'); gr.addColorStop(0.45, '#fff2d0'); gr.addColorStop(0.62, '#ffffff'); gr.addColorStop(1, '#7a5636'); g.fillStyle = gr; g.fillRect(0, 0, 256, 128); g.fillStyle = 'rgba(60,20,10,.5)'; for (let x = 0; x < 256; x += 16) g.fillRect(x, 0, 2, 128); return texOf(c); })();
    const body = new T.LatheGeometry(new T.SplineCurve(prof).getPoints(18), 28), cap = new T.CylinderGeometry(0.055, 0.055, 0.022, 18), cord = new T.CylinderGeometry(0.004, 0.004, 0.62, 5), tas = new T.CylinderGeometry(0.012, 0.022, 0.17, 10), gold = std('#c9962f', 0.35, { metalness: 0.7 }), red = std('#b3202e', 0.8), silkM = {};
    for (const [x, z, col] of [[-2.5, -4.1, '#e8313f'], [2.3, -4.1, '#f2a024'], [-3.35, -0.9, '#ee5d8c'], [-3.35, 3.2, '#f2a024'], [3.35, 0.2, '#e8313f'], [3.2, 3.5, '#2fa58c'], [-1.7, 3.9, '#e8313f'], [1.7, 3.9, '#ee5d8c']]) {
      const g = new T.Group(); g.position.set(x, 3.28, z); // xoay quanh móc treo trên trần
      const m = silkM[col] || (silkM[col] = std(col, 0.6, { map: silk, emissive: col, emissiveMap: silk, emissiveIntensity: 1.25, side: T.DoubleSide }));
      add(new T.Mesh(cord, gold), [0, -0.29, 0], g); const b = add(new T.Mesh(body, m), [0, -0.74, 0], g); b.castShadow = true; add(new T.Mesh(cap, gold), [0, -0.59, 0], g); add(new T.Mesh(cap, gold), [0, -0.89, 0], g); add(new T.Mesh(tas, red), [0, -0.99, 0], g);
      const halo = new T.Sprite(new T.SpriteMaterial({ map: softTex, color: col, transparent: true, opacity: 0.2, depthWrite: false, blending: T.AdditiveBlending })); halo.scale.setScalar(0.95); halo.position.y = -0.74; g.add(halo);
      liveG.add(g); lanterns.push(g); } }
  // dây đèn nháy chạy quanh trần
  const fairy = (() => { const P = [], L = [], H = W - 0.13, y0 = 3.12; const run = (ax, az, bx, bz, n) => { for (let k = 0; k < n; k++) { const at = t => { const u = (k + t) / n; return [ax + (bx - ax) * u, y0 - Math.sin(Math.PI * t) * 0.2, az + (bz - az) * u]; }; for (let i = 0; i < 10; i++) { P.push(...at((i + 0.5) / 10)); L.push(...at(i / 10), ...at((i + 1) / 10)); } } };
    run(-H, -H, -H, H, 5); run(H, -H, H, H, 5); run(-H, H, H, H, 5); run(-H, -H, H, -H, 5);
    const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(L, 3)); const wire = new T.LineSegments(lg, new T.LineBasicMaterial({ color: '#2b3a2a' })); liveG.add(wire);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(P.length), 3)); const pts = new T.Points(g, new T.PointsMaterial({ map: softTex, size: 0.16, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); liveG.add(pts);
    const cs = ['#ffd27a', '#ff9a5a', '#ff7aa8', '#8fe3c0', '#ffe9b8'].map(lin); return { pts, wire, step(t) { const c = g.attributes.color; for (let i = 0; i < c.count; i++) { const k = 1.1 + (CALM ? 0 : Math.sin(t * 2.2 + i * 1.7) * 0.75), q = cs[i % cs.length]; c.setXYZ(i, q.r * k, q.g * k, q.b * k); } c.needsUpdate = true; } }; })();
  fairy.step(0); let fairyT = 0;
  const steam = CALM ? [] : Array.from({ length: 5 }, (_, i) => { const o = new T.Sprite(new T.SpriteMaterial({ map: softTex, transparent: true, opacity: 0, depthWrite: false })); o.userData.k = i / 5; liveG.add(o); return o; });
  function stepFx(dt) {
    if (ring.visible) { const on = turnSeat >= 0 && !intro, mt = ring.material; mt.opacity += ((on ? 0.6 + Math.sin(clockT * 4) * 0.22 : 0) - mt.opacity) * Math.min(1, dt * 6);
      if (on) { const [x, z] = seatXZ(turnSeat), k = Math.min(1, dt * 8); ring.position.x += (x - ring.position.x) * k; ring.position.z += (z - ring.position.z) * k; ring.scale.setScalar(1 + Math.sin(clockT * 4) * 0.03); } else if (turnSeat < 0 && mt.opacity < 0.01) ring.visible = false; }
    if (conf.visible) { let live = 0; for (let i = 0; i < CN; i++) { const b = bits[i]; if (b.life > 0) { b.life -= dt; live++; b.v.y -= 3.4 * dt; const dr = 1 - Math.min(1, dt * 1.6); b.v.x *= dr; b.v.z *= dr; if (b.v.y < -0.75) b.v.y = -0.75; b.p.addScaledVector(b.v, dt); if (b.p.y < 0.015) { b.p.y = 0.015; b.v.set(0, 0, 0); } else { b.r.x += b.s * dt; b.r.y += b.s * 0.7 * dt; } }
        _o.position.copy(b.p); _o.rotation.copy(b.r); _o.scale.setScalar(clamp(b.life * 3, 0, 1)); _o.updateMatrix(); conf.setMatrixAt(i, _o.matrix); } conf.instanceMatrix.needsUpdate = true; if (!live) conf.visible = false; }
    if (!CALM) { const fk = Math.sin(clockT * 11) * 0.06 + Math.sin(clockT * 23.7) * 0.05; flame.material.opacity = 0.6 + fk; flame.scale.setScalar(0.2 + fk * 0.12); lanterns.forEach((g, i) => { g.rotation.z = Math.sin(clockT * 0.9 + i * 1.3) * 0.045; g.rotation.x = Math.cos(clockT * 0.7 + i) * 0.03; }); fairyT -= dt; if (fairyT <= 0) { fairyT = 0.08; fairy.step(clockT); } }
    for (const o of steam) { const u = o.userData; u.k += dt * 0.28; if (u.k > 1) u.k -= 1; const k = u.k; o.position.set(0.23 + Math.sin(k * 6 + clockT * 0.6) * 0.018, 0.15 + k * 0.26, 0.03 + Math.cos(k * 5) * 0.012); o.scale.setScalar(0.035 + k * 0.08); o.material.opacity = Math.sin(Math.PI * k) * 0.13; }
  }

  /* ---------- hành động ---------- */
  let focus = null, focusT = 0;
  function focusOn(id, sec = 2.5) { if (actors[id]) { focus = id; focusT = sec; } }
  function act(id, kind, quiet) {
    const a = actors[id]; if (!a) return Promise.resolve();
    const dur = { eat: 2.4, drink: 2.2, shake: 1.0, nod: 0.9, laugh: 1.2, think: 1.4, draw: 0.6, sad: 1.4, wave: 1.6 }[kind] || 1;
    if (a.held) { a.R.hand.remove(a.held.obj); a.held.done && a.held.done(); a.held = null; }
    a.anim = { kind, t: 0, dur };
    if (kind === 'eat') {
      const c = cakes.pop(); if (c) liveG.remove(c);
      const obj = cakeMesh(); obj.position.set(0.0, a.human ? 0 : -0.1, 0); obj.scale.setScalar(1.1); a.R.hand.add(obj);
      a.held = { obj }; const t0 = performance.now();
      const shrink = () => { if (!a.held || a.held.obj !== obj) return; const k = (performance.now() - t0) / (dur * 1000); obj.scale.setScalar(1.1 * Math.max(0.2, 1 - Math.max(0, k - 0.3) * 1.4)); requestAnimationFrame(shrink); }; shrink();
      if (cakes.length < 2) setTimeout(refillCakes, dur * 1000 + 400);
    } else if (kind === 'drink') {
      const cup = a.seat >= 0 ? cups[a.seat] : null; if (cup) cup.visible = false; const obj = cupMesh(); obj.position.set(0, a.human ? -0.05 : -0.14, 0); a.R.hand.add(obj);
      a.held = { obj, done: () => { if (cup) cup.visible = true; } };
    }
    if (!quiet) focusOn(id, dur + 0.4);
    return new Promise(r => setTimeout(r, dur * 1000));
  }

  /* ---------- toạ độ màn hình ---------- */
  function headScreen(id) {
    const a = actors[id]; if (!a) return null;
    a.head.getWorldPosition(tmp); tmp.y += 0.24; tmp.project(camera);
    if (tmp.z > 1) return null;
    return { x: (tmp.x + 1) * 50, y: (1 - tmp.y) * 50 };
  }
  function seatScreen(seat) { const [x, z] = seatXZ(seat, 0.45); tmp.set(x, TOPY, z).project(camera); return { x: (tmp.x + 1) * 50, y: (1 - tmp.y) * 50 }; }
  function myPos() { const a = actors[meId]; if (!a) return null; return { x: Math.round(a.root.position.x * 100) / 100, z: Math.round(a.root.position.z * 100) / 100, yaw: Math.round(a.yaw * 100) / 100, c: a.chair >= 0 && a.base === 'sit' ? a.chair : -1 }; }

  /* ---------- sàn gạch bóng: soi lại cảnh qua mặt sàn ---------- */
  const refl = { on: true, rt: new T.WebGLRenderTarget(512, 288, { minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, encoding: T.sRGBEncoding }), cam: new T.PerspectiveCamera(), uK: { value: 0 }, uM: { value: new T.Matrix4() } };
  refl.uT = { value: refl.rt.texture };
  floor.material.onBeforeCompile = sh => {
    sh.uniforms.uRT = refl.uT; sh.uniforms.uRM = refl.uM; sh.uniforms.uRK = refl.uK;
    sh.vertexShader = 'uniform mat4 uRM;\nvarying vec4 vRf;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vRf = uRM * modelMatrix * vec4(position, 1.0);');
    sh.fragmentShader = 'uniform sampler2D uRT;\nuniform float uRK;\nvarying vec4 vRf;\n' + sh.fragmentShader.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', `if (uRK > 0.0) {
    vec2 q = vRf.xy / vRf.w + (normal.xy - geometryNormal.xy) * 0.05; float fr = 0.1 + 0.75 * pow(1.0 - saturate(dot(geometryNormal, geometry.viewDir)), 2.5); vec2 px = vec2(0.0035, 0.006);
    vec3 rc = texture2D(uRT, q, 0.6).rgb * 0.4 + (texture2D(uRT, q + px, 1.2).rgb + texture2D(uRT, q - px, 1.2).rgb + texture2D(uRT, q + px * vec2(-1.0, 1.0), 1.2).rgb + texture2D(uRT, q + px * vec2(1.0, -1.0), 1.2).rgb) * 0.15;
    outgoingLight = mix(outgoingLight, pow(rc, vec3(2.2)) * 1.15, fr * uRK * (1.0 - 0.55 * roughnessFactor)); }
  gl_FragColor = vec4( outgoingLight, diffuseColor.a );`);
  };
  floor.material.needsUpdate = true;
  const _dir = new T.Vector3(), _tg = new T.Vector3();
  function renderRefl() {
    const on = refl.on && ql.lv === 0 && camera.position.y > 0.05 && Z.sees('shop') && frus.intersectsObject(floor); refl.uK.value = on ? 1 : 0; if (!on) return;
    const c = refl.cam, cp = camera.position; camera.getWorldDirection(_dir); _tg.copy(cp).add(_dir); c.position.set(cp.x, -cp.y, cp.z); c.up.set(0, 1, 0).applyQuaternion(camera.quaternion); c.up.y *= -1; c.lookAt(_tg.x, -_tg.y, _tg.z);
    c.projectionMatrix.copy(camera.projectionMatrix); c.updateMatrixWorld(); refl.uM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    floor.visible = false; renderer.setRenderTarget(refl.rt); renderer.render(scene, c); renderer.setRenderTarget(null); floor.visible = true;
  }

  /* ---------- hậu kỳ: toả sáng, chỉnh màu ấm, tối nhẹ bốn góc ---------- */
  const post = !GL2 || !renderer.capabilities.isWebGL2 ? null : (() => {
    const o = { minFilter: T.LinearFilter, magFilter: T.LinearFilter }, rt = new T.WebGLMultisampleRenderTarget(4, 4, { ...o, format: T.RGBAFormat, encoding: T.sRGBEncoding }); rt.samples = 4; rt.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType);
    const AO = [0, 1].map(() => new T.WebGLRenderTarget(4, 4, { ...o, depthBuffer: false }));
    const B = [0, 1, 2, 3].map(() => new T.WebGLRenderTarget(4, 4, { ...o, depthBuffer: false })), sc = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false; sc.add(quad);
    const mk = (u, f) => new T.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'varying vec2 u;\n' + f });
    const bright = mk({ t: { value: rt.texture }, p: { value: new T.Vector2() } }, 'uniform sampler2D t; uniform vec2 p; vec3 g(vec2 o) { vec3 c = texture2D(t, u + o * p).rgb; float m = max(c.r, max(c.g, c.b)), sat = m - min(c.r, min(c.g, c.b)); return c * smoothstep(0.93, 1.0, m + sat * 0.06); } void main() { gl_FragColor = vec4((g(vec2(-1.0)) + g(vec2(1.0)) + g(vec2(-1.0, 1.0)) + g(vec2(1.0, -1.0))) * 0.25, 1.0); }');
    const blur = mk({ t: { value: null }, d: { value: new T.Vector2() } }, 'uniform sampler2D t; uniform vec2 d; void main() { vec3 c = texture2D(t, u).rgb * 0.227; c += (texture2D(t, u + d * 1.385).rgb + texture2D(t, u - d * 1.385).rgb) * 0.316; c += (texture2D(t, u + d * 3.231).rgb + texture2D(t, u - d * 3.231).rgb) * 0.0703; gl_FragColor = vec4(c, 1.0); }');
    // bóng tiếp xúc (SSAO): góc tường, gầm bàn, chỗ người ngồi chạm sàn tối lại như thật
    const uPJ = { value: new T.Vector4() }, DZ = 'uniform sampler2D d; uniform vec4 pj; float vz(vec2 q) { return -pj.w / (texture2D(d, q).x * 2.0 - 1.0 + pj.z); } vec3 vp(vec2 q) { float z = vz(q); return vec3((q * 2.0 - 1.0) / pj.xy * -z, z); }\n';
    const ssao = mk({ d: { value: rt.depthTexture }, pj: uPJ, p: { value: new T.Vector2() } }, DZ + `uniform vec2 p; void main() { vec3 c = vp(u); if (c.z < -30.0) { gl_FragColor = vec4(1.0); return; }
      vec3 l = c - vp(u - vec2(p.x, 0.0)), r = vp(u + vec2(p.x, 0.0)) - c, b = c - vp(u - vec2(0.0, p.y)), t = vp(u + vec2(0.0, p.y)) - c; vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(b.z) < abs(t.z) ? b : t));
      float R = 0.42, a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831, s = 0.0; vec2 k = min(R * pj.xy * 0.5 / -c.z, vec2(0.22));
      for (int i = 0; i < 12; i++) { float f = (float(i) + 0.5) / 12.0, g = a + float(i) * 2.399; vec3 v = vp(u + vec2(cos(g), sin(g)) * f * k) - c; float q = dot(v, v); s += max(0.0, dot(v, n) - 0.012 + c.z * 0.0012) / (q + 0.012) * max(0.0, 1.0 - q / (R * R)); }
      gl_FragColor = vec4(vec3(clamp(1.0 - s * 0.034, 0.0, 1.0)), 1.0); }`);
    const aoBlur = mk({ d: { value: rt.depthTexture }, pj: uPJ, t: { value: null }, s: { value: new T.Vector2() } }, DZ + 'uniform sampler2D t; uniform vec2 s; void main() { float z = vz(u), w = 1.0, r = texture2D(t, u).r; for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec2 q = u + s * float(i); float k = exp(-abs(vz(q) - z) * 14.0 / max(0.4, -z * 0.35)); r += texture2D(t, q).r * k; w += k; } gl_FragColor = vec4(vec3(r / w), 1.0); }');
    const fin = mk({ t: { value: rt.texture }, a: { value: B[0].texture }, b: { value: B[2].texture }, ao: { value: AO[0].texture }, ak: { value: 0 }, pip: { value: new T.Vector4() } }, `uniform sampler2D t, a, b, ao; uniform float ak; uniform vec4 pip; void main() { vec3 c = texture2D(t, u).rgb; if (ak > 0.0 && (u.x < pip.x || u.x > pip.z || u.y < pip.y || u.y > pip.w)) { float k = mix(1.0, texture2D(ao, u).r, ak); c *= mix(vec3(k * k * 0.25 + k * 0.75, k, k), vec3(1.0), smoothstep(0.86, 1.0, max(c.r, max(c.g, c.b)))); } vec3 bl = texture2D(a, u).rgb * 0.45 + texture2D(b, u).rgb * 0.6;
      c = 1.0 - (1.0 - c) * (1.0 - min(bl, 1.0) * 0.6); float l = dot(c, vec3(0.299, 0.587, 0.114)); c = mix(vec3(l), c, 1.03); c = mix(c, c * c * (3.0 - 2.0 * c), 0.24); c *= mix(vec3(0.97, 0.985, 1.05), vec3(1.03, 1.0, 0.945), smoothstep(0.1, 0.8, l));
      vec2 q = (u - 0.5) * vec2(1.05, 0.95); c *= 1.0 - smoothstep(0.32, 0.85, length(q)) * 0.42; c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 160.0; gl_FragColor = vec4(c, 1.0); }`);
    const pass = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(sc, cam); }, bl = (from, to, x, y) => { blur.uniforms.t.value = from.texture; blur.uniforms.d.value.set(x, y); pass(blur, to); }, sz = new T.Vector2();
    return { rt, size() { renderer.getDrawingBufferSize(sz); if (rt.width !== sz.x || rt.height !== sz.y) { rt.setSize(sz.x, sz.y); const w = Math.max(2, sz.x >> 2), h = Math.max(2, sz.y >> 2); B[0].setSize(w, h); B[1].setSize(w, h); B[2].setSize(Math.max(1, w >> 2), Math.max(1, h >> 2)); B[3].setSize(Math.max(1, w >> 2), Math.max(1, h >> 2)); bright.uniforms.p.value.set(1 / sz.x, 1 / sz.y); const aw = Math.max(2, sz.x >> 1), ah = Math.max(2, sz.y >> 1); AO[0].setSize(aw, ah); AO[1].setSize(aw, ah); ssao.uniforms.p.value.set(1 / aw, 1 / ah); } return sz; },
      finish(box) { const F = fin.uniforms, useAO = ql.lv < 2; F.ak.value = useAO ? 0.92 : 0; if (box) F.pip.value.set(box.x / 100, 1 - (box.y + box.h) / 100, (box.x + box.w) / 100, 1 - box.y / 100); else F.pip.value.set(0, 0, 0, 0);
        if (useAO) { const e = camera.projectionMatrix.elements; uPJ.value.set(e[0], e[5], e[10], e[14]); pass(ssao, AO[0]); for (const [i, x, y] of [[0, 1, 0], [1, 0, 1]]) { aoBlur.uniforms.t.value = AO[i].texture; aoBlur.uniforms.s.value.set(x / AO[0].width, y / AO[0].height); pass(aoBlur, AO[1 - i]); } }
        const w = B[0].width, h = B[0].height, w2 = B[2].width, h2 = B[2].height; pass(bright, B[0]); bl(B[0], B[1], 1 / w, 0); bl(B[1], B[0], 0, 1 / h); bl(B[0], B[3], 1 / w2, 0); bl(B[3], B[2], 0, 1 / h2); bl(B[2], B[3], 2 / w2, 0); bl(B[3], B[2], 0, 2 / h2); pass(fin, null); } };
  })();

  /* ---------- gộp đồ đứng yên: cùng chất liệu, cùng khu thì vẽ một lần ---------- */
  function bakeStatic() {
    scene.updateMatrixWorld(true);
    const topOf = o => { while (o && o.parent && o.parent !== scene) o = o.parent; return o; };
    const move = [fan, propFan, clock, doorL, doorR, dust, shaft, FLAG.m, ...propClock.map(pc => topOf(pc.find(Boolean)))].filter(Boolean), live = new Set([...move, liveG]);
    for (const m of [actors, npcs]) for (const k in m) live.add(m[k].root);
    const TX = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'bumpMap', 'alphaMap', 'lightMap', 'displacementMap', 'envMap'], groups = new Map(), still = [], bx = new T.Box3();
    const plain = a => a && a.array instanceof Float32Array && !a.normalized || a && a.isInterleavedBufferAttribute && a.data.array instanceof Float32Array && !a.normalized;
    const visit = o => {
      if (!o.visible || o.isLight) return; still.push(o);
      const m = o.material, g = o.geometry;
      if (o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && !Array.isArray(m) && m.type === 'MeshStandardMaterial' && !m.transparent && !m.vertexColors && !m.vertexTangents && !m.displacementMap && !Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile') && !Object.keys(g.morphAttributes).length && !o.renderOrder && plain(g.attributes.position) && plain(g.attributes.normal)) {
        const tex = TX.some(k => m[k]), uv2 = !!(m.aoMap || m.lightMap);
        if ((!tex || plain(g.attributes.uv)) && (!uv2 || plain(g.attributes.uv2))) {
          if (!g.boundingBox) g.computeBoundingBox(); const cell = Z.maskOfBox(bx.copy(g.boundingBox).applyMatrix4(o.matrixWorld));
          const key = [cell, o.castShadow, o.receiveShadow, m.roughness, m.metalness, m.side, m.shadowSide, m.flatShading, m.alphaTest, m.envMapIntensity, m.emissive.getHex(), m.emissiveIntensity, m.aoMapIntensity, m.bumpScale, m.normalScale.x, m.normalScale.y, m.depthWrite, m.depthTest, m.polygonOffset, ...TX.map(k => m[k] ? m[k].uuid : '')].join();
          if (!groups.has(key)) groups.set(key, { list: [], tex, uv2, cell }); groups.get(key).list.push(o);
        }
      }
      for (const c of o.children) visit(c);
    };
    for (const o of scene.children) if (!live.has(o)) visit(o);
    const v = new T.Vector3(), nm = new T.Matrix3(), done = new Set();
    for (const { list, tex, uv2, cell } of groups.values()) {
      if (list.length < 2) continue;
      let nv = 0, ni = 0; for (const o of list) { const g = o.geometry; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
      const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), U = tex ? new Float32Array(nv * 2) : null, U2 = uv2 ? new Float32Array(nv * 2) : null, I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let a = 0, b = 0;
      for (const o of list) {
        const g = o.geometry, at = g.attributes, n = at.position.count, mw = o.matrixWorld, col = o.material.color; nm.getNormalMatrix(mw);
        for (let i = 0; i < n; i++) { const j = (a + i) * 3; v.fromBufferAttribute(at.position, i).applyMatrix4(mw).toArray(P, j); v.fromBufferAttribute(at.normal, i).applyMatrix3(nm).normalize().toArray(N, j); C[j] = col.r; C[j + 1] = col.g; C[j + 2] = col.b; if (U) { U[(a + i) * 2] = at.uv.getX(i); U[(a + i) * 2 + 1] = at.uv.getY(i); } if (U2) { U2[(a + i) * 2] = at.uv2.getX(i); U2[(a + i) * 2 + 1] = at.uv2.getY(i); } }
        const m = g.index ? g.index.count : n, flip = mw.determinant() < 0;
        for (let i = 0; i < m; i++) { const q = flip ? i - i % 3 + 2 - i % 3 : i; I[b + i] = a + (g.index ? g.index.getX(q) : q); }
        a += n; b += m;
      }
      const G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(P, 3)); G.setAttribute('normal', new T.BufferAttribute(N, 3)); G.setAttribute('color', new T.BufferAttribute(C, 3)); if (U) G.setAttribute('uv', new T.BufferAttribute(U, 2)); if (U2) G.setAttribute('uv2', new T.BufferAttribute(U2, 2)); G.setIndex(new T.BufferAttribute(I, 1));
      const M = list[0].material.clone(); M.color.set('#ffffff'); M.vertexColors = true;
      const mesh = new T.Mesh(G, M); mesh.castShadow = list[0].castShadow; mesh.receiveShadow = list[0].receiveShadow; mesh.matrixAutoUpdate = false; scene.add(mesh); Z.track(mesh, cell); done.add(mesh);
      for (const o of list) { for (const c of o.children.slice()) scene.attach(c); o.parent.remove(o); o.geometry.dispose(); }
    }
    for (const o of still) { o.updateMatrix(); o.matrixAutoUpdate = false; }
    for (let i = still.length - 1; i >= 0; i--) { const o = still[i]; if (o.type === 'Group' && !o.children.length && o.parent) o.parent.remove(o); }
    Z.track(liveG, 1 << Z.IDX.shop); for (const o of scene.children) if (o.visible && !o.isLight && !done.has(o) && o !== liveG && !(o.parent !== scene) && (!live.has(o) || move.includes(o)) && !(o.isObject3D && o.type === 'Object3D' && !o.children.length)) Z.track(o, Z.maskOf(o));
    renderer.shadowMap.needsUpdate = true;
  }

  /* ---------- mỗi khung hình: khu nào nhìn thấy mới vẽ và mới bật đèn ---------- */
  Z.takeLights();
  const frus = new T.Frustum(), _pm = new T.Matrix4(), _sp = new T.Sphere(new T.Vector3(), 1.3);
  function stepLights() {
    camera.updateMatrixWorld(); frus.setFromProjectionMatrix(_pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    if (Z.update(camera)) shadowT = 0;
  }
  const inView = a => { const p = a.root.position; _sp.center.set(p.x, 0.85, p.z); return Z.seesAt(p.x, p.z) && frus.intersectsSphere(_sp); };
  const pause = ms => new Promise(r => setTimeout(r, ms));
  // tải xong hết thì gộp cảnh rồi biên dịch sẵn shader cho từng kiểu bật đèn, để lúc chơi không bị khựng
  const sceneReady = Promise.all([assetsP, humansReady]).then(async () => {
    try { bakeStatic(); } catch (e) { console.warn('gộp cảnh', e); }
    await pause(30); Z.showAll(); renderer.setRenderTarget(post ? post.rt : null); try { renderer.compile(scene, camera); } catch (e) { } renderer.setRenderTarget(null);
  }).catch(e => console.warn('chuẩn bị cảnh', e));

  /* ---------- tự chỉnh độ nét theo sức máy ---------- */
  const QS = [1, 1, 0.85, 0.7, 0.58, 0.48], ql = { lv: 0, t: 0, n: 0, slow: 0, good: 0, before: 0, miss: 0, hold: 0, lock: false };
  function setQuality(lv) { ql.lv = lv; ql.t = ql.n = ql.slow = ql.good = 0; renderer.setPixelRatio(Math.max(Math.min(0.75, basePx()), basePx() * QS[lv])); }
  function tuneQuality(raw) {
    if (ql.lock || !humansOK || intro || raw > 0.25) { ql.t = ql.n = 0; return; }
    ql.t += raw; ql.n++; if (ql.hold > 0) ql.hold -= raw; if (ql.t < 0.8) return;
    const ms = ql.t / ql.n * 1000; ql.t = ql.n = 0;
    if (ql.before) { // vừa giảm nét: không nhanh hơn thì máy nghẽn chỗ khác (hoặc trình duyệt khoá 30 hình/giây), trả nét lại
      ql.miss = ms > ql.before * 0.93 ? ql.miss + 1 : 0; ql.before = 0; if (ql.miss >= 2) { setQuality(Math.max(0, ql.lv - 2)); ql.miss = 0; ql.hold = 60; return; } }
    if (ms > 20.5) { ql.good = 0; if (++ql.slow >= 2 && ql.hold <= 0 && ql.lv < QS.length - 1) { ql.before = ms; if (ql.up) { ql.hold = 0; ql.cap = 90; ql.up = false; } setQuality(ql.lv + 1); } }
    else { ql.slow = 0; ql.good++; if (ql.cap > 0) ql.cap -= 0.8; if (ql.up && ql.good > 6) ql.up = false; if (ms < 17.7 && ql.good >= 12 && ql.lv > 0 && !(ql.cap > 0)) { setQuality(ql.lv - 1); ql.up = true; } }
  }

  /* ---------- vòng lặp ---------- */
  let faceBox = null, clockT = 0, dbgCam = null, shadowT = 0, tick = 0; const viewSize = new T.Vector2();
  const fp = new T.Vector3(), fd = new T.Vector3(), yAxis = new T.Vector3(0, 1, 0);
  function frame(dt, input) {
    tuneQuality(dt); tick++;
    dt = Math.min(0.05, dt);
    for (let i = tweens.length - 1; i >= 0; i--) { const tw = tweens[i]; tw.t += dt; const e = Math.min(1, tw.t / tw.dur); tw.fn(e); if (e >= 1) { tweens.splice(i, 1); tw.done(); } }
    blades.rotation.y += dt * 5.5; if (propFan) propFan.rotation.y += dt * 4.2;
    clockT += dt; const now = new Date(); hands[0].rotation.z = -((now.getHours() % 12) + now.getMinutes() / 60) / 12 * Math.PI * 2; hands[1].rotation.z = -(now.getMinutes() / 60) * Math.PI * 2;
    for (const pc of propClock) if (pc[0] && pc[1]) { pc[0].rotation.z = hands[0].rotation.z; pc[1].rotation.z = hands[1].rotation.z; if (pc[2]) pc[2].rotation.z = -(now.getSeconds() / 60) * Math.PI * 2; }
    const pa = dust.geometry.attributes.position; for (let i = 0; i < dustN; i++) { let y = pa.getY(i) + dt * 0.04; if (y > 2.4) y = 0; pa.setY(i, y); pa.setX(i, pa.getX(i) + Math.sin(clockT + i) * dt * 0.01); } pa.needsUpdate = true;
    stepIntro(dt); stepFx(dt);
    if (!intro) { let o = 0; for (const k in actors) { const p = actors[k].root.position; if (Math.abs(p.x) < 1.6 && Math.abs(p.z - W) < 2) o = Math.max(o, Math.min(1, (2 - Math.abs(p.z - W)) / 1.0)); } doorOpenK = lerp(doorOpenK, o, Math.min(1, dt * 4)); doorL.position.x = -0.47 - doorOpenK * 0.8; doorR.position.x = 0.47 + doorOpenK * 0.8; }
    if (FLAG.m) FLAG.m.rotation.y = Math.sin(clockT * 1.3) * 0.08;
    const me = actors[meId];
    if (walkMode && me && input) walkActor(me, input.x, input.z, dt);
    stepPuppets(dt); stepNpcs(dt); if (Z.sees('shop')) REAR.tv.step(dt, CALM);
    for (const k in actors) {
      const a = actors[k];
      if (a.seat < 0 && a.home && !puppets[k] && k !== meId && !a.returning && !a.follow && a.chair < 0) {
        a.wander = (a.wander || Math.random() * 8) - dt;
        if (a.wander < 0) { a.wander = 6 + Math.random() * 8; const g = [a.home[0] + (Math.random() - 0.5) * 0.9, a.home[1] + (Math.random() - 0.5) * 0.9]; if (!blocked(g[0], g[1], a)) a.goal = g; }
        if (a.goal) { const p = a.root.position, dx = a.goal[0] - p.x, dz = a.goal[1] - p.z, dd = Math.hypot(dx, dz);
          if (dd > 0.05) { a.base = 'walk'; a.walk += dt * 7; p.x += dx / dd * dt * 0.7; p.z += dz / dd * dt * 0.7; a.yaw = Math.atan2(-dz, dx); } else { a.base = 'stand'; a.goal = null; a.yaw = a.home[2]; } }
      }
      const fa = focus && focusT > 0 ? actors[focus] : null;
      if (fa && fa !== a) { const dx = fa.root.position.x - a.root.position.x, dz = fa.root.position.z - a.root.position.z; let d = Math.atan2(-dz, dx) - a.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; a.look = a.base === 'walk' ? 0 : clamp(d, -1.0, 1.0) * 0.7; } else a.look = 0;
      // người ở ngoài khung hình: không vẽ, chỉ cập nhật dáng thưa
      const show = !a.G || k === focus || inView(a); if (a.G) a.model.visible = show;
      a.lag = (a.lag || 0) + dt; if (show || (tick + (a.lagI = a.lagI || (Math.random() * 6 | 0) + 1)) % 6 === 0) { poseActor(a, a.lag); a.lag = 0; }
    }
    if (dbgCam) { camera.position.set(dbgCam[0], dbgCam[1], dbgCam[2]); camera.lookAt(dbgCam[3], dbgCam[4], dbgCam[5]); }
    else if (intro) { camera.position.copy(camPos); camera.lookAt(camLook); }
    else {
      if (walkMode && me) orbit.goalTgt.set(me.root.position.x, 1.05, me.root.position.z); else orbit.goalTgt.set(0, 0.3, 0);
      camera.position.copy(placeCamera(dt)); camera.lookAt(_lk.copy(orbit.tgt).add(lookOff));
    }
    for (const g of lanterns) { const p = camera.position; g.visible = Math.hypot(p.x - g.position.x, p.z - g.position.z) > 1.1; } // đèn lồng sát ống kính thì giấu đi
    stepLights();
    shadowT -= dt; if (shadowT <= 0) { shadowT = ql.lv > 3 ? 0.066 : 0.03; if (Z.sees('shop') || Z.sees('street')) renderer.shadowMap.needsUpdate = true; } // bóng đổ 30 lần/giây là đủ mượt
    const size = renderer.getSize(viewSize);
    renderRefl();
    renderer.setScissorTest(false); renderer.setViewport(0, 0, size.x, size.y);
    if (post) { const d = post.size(); post.rt.scissorTest = false; post.rt.viewport.set(0, 0, d.x, d.y); renderer.setRenderTarget(post.rt); }
    renderer.render(scene, camera);
    faceBox = null;
    if (focus && focusT > 0 && actors[focus] && walkMode) focusT -= dt; // đang đứng dậy đi dạo: không hiện khung cận cảnh
    else if (focus && focusT > 0 && actors[focus]) {
      focusT -= dt; const a = actors[focus];
      a.head.getWorldPosition(fp); fd.set(1, 0, 0).applyAxisAngle(yAxis, a.yaw);
      faceCam.position.copy(fp).addScaledVector(fd, 1.45); faceCam.position.y -= 0.12; faceCam.lookAt(fp.x, fp.y - 0.07, fp.z);
      const bw = Math.round(clamp(size.x * 0.17, 110, 250)), bh = Math.round(bw * 1.12), bx = size.x - bw - Math.round(size.x * 0.012), by = Math.round(Math.max(76, size.y * 0.11));
      faceCam.aspect = bw / bh; faceCam.updateProjectionMatrix();
      refl.uK.value = 0;
      if (post) { const r = renderer.getPixelRatio(), v = [bx * r, (size.y - by - bh) * r, bw * r, bh * r].map(Math.floor); post.rt.viewport.set(...v); post.rt.scissor.set(...v); post.rt.scissorTest = true; renderer.setRenderTarget(post.rt); renderer.render(scene, faceCam); }
      else { renderer.setScissorTest(true); renderer.setScissor(bx, size.y - by - bh, bw, bh); renderer.setViewport(bx, size.y - by - bh, bw, bh); renderer.render(scene, faceCam); renderer.setScissorTest(false); renderer.setViewport(0, 0, size.x, size.y); }
      faceBox = { id: focus, x: bx / size.x * 100, y: by / size.y * 100, w: bw / size.x * 100, h: bh / size.y * 100 };
      if (focusT <= 0) focus = null;
    }
    if (post) post.finish(faceBox);
  }
  let sized = false;
  function resize() {
    if (!stageEl.clientWidth && sized) return; sized = true; // đang ẩn thì giữ nguyên khung vẽ
    const w = stageEl.clientWidth || 1280, h = stageEl.clientHeight || 720;
    renderer.setPixelRatio(Math.max(Math.min(0.75, basePx()), basePx() * QS[ql.lv])); renderer.setSize(w, h, false); camera.aspect = w / h;
    const az = w / h < 0.9 ? -0.12 : 0.42; if (az !== DEF.az) { if (!walkMode) orbit.az += az - DEF.az; DEF.az = az; } // màn hình dọc: nhìn thẳng, khỏi vướng giá treo và đèn lồng
    const ar = w / h, need = Math.tan(37 * Math.PI / 180); // giữ đủ bề ngang vòng ngồi trên màn hình dọc của điện thoại
    const vf = Math.min(68, Math.max(46, 2 * Math.atan(need / ar) * 180 / Math.PI)); camera.fov = vf;
    distK = clamp(need / (Math.tan(vf * Math.PI / 360) * ar), 1, 1.5); camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(stageEl); resize();
  return { _assets: assetsP, humansReady, sceneReady, setTurn, burst(i, m) { burst(chipPos(i), m); }, get quality() { return ql.lv; }, lockQuality(lv) { ql.lock = true; setQuality(lv); }, get w() { return viewSize.x; }, get h() { return viewSize.y; },
    kind: '3d', setCast, setDealerSeat, playIntro, skipIntro, dealCard, revealSeat, peekSeat, clearCards, cardCount, setBet, betBack, payout, act, focusOn,
    headScreen, seatScreen, frame, refillCakes, resetView, standUp, sitDown, setPuppet, myPos, setNear, nearChair, sitChair, standChair() { return leaveChair(actors[meId]); }, _who() { return { ...actors, ...npcs }; }, _bl(x, z) { return blocked(x, z, null); }, _cam() { return camera.position.clone(); }, _camOK(v) { return camOK(v); }, _tp(p) { const a = actors[meId]; if (a) a.root.position.set(p[0], 0, p[1]); }, get onChair() { const a = actors[meId]; return !!(a && a.chair >= 0); },
    get walking() { return walkMode; }, get room() { const p = actors[meId] && actors[meId].root.position; return p ? Z.NAMES[Z.zoneAt(p.x, p.z)] : ''; }, talk(id, ms) { const a = actors[id]; if (a) a.talk = ms / 1000; }, debugView(v) { dbgCam = v; }, get isHuman() { return !!Object.keys(RIGS).length; }, get faceBox() { return faceBox; }, get introOn() { return !!intro; }
  };
}
