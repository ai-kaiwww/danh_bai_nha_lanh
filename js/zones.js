/* ===== Chia nhà thành từng khu: khu nào nhìn thấy qua cửa mới vẽ, đèn khu nào chỉ sáng khu đó =====
   Số đèn thật trong cảnh luôn cố định (rẻ và không phải biên dịch lại shader); đèn "ảo" của từng phòng lần lượt được gắn vào. */
function makeZones({ T, zones, portals, nPoint = 10, nSpot = 5 }) {
  let scene = null;
  const NAMES = Object.keys(zones), BOX = NAMES.map(n => zones[n]), IDX = Object.fromEntries(NAMES.map((n, i) => [n, i])), ALL = (1 << NAMES.length) - 1;
  const PORTS = NAMES.map(() => []);
  for (const [a, b, ax, at, lo, hi, top] of portals) { const c = (ax === 'z' ? [[lo, 0], [hi, 0], [hi, top], [lo, top]].map(([x, y]) => new T.Vector4(x, y, at, 1)) : [[lo, 0], [hi, 0], [hi, top], [lo, top]].map(([z, y]) => new T.Vector4(at, y, z, 1))); const p = { c, ax, at, lo, hi, top }; PORTS[IDX[a]].push({ p, to: IDX[b] }); PORTS[IDX[b]].push({ p, to: IDX[a] }); }

  /* ---------- đèn chỉ chiếu trong phòng của nó: số thứ tự khu gói chung vào decay ---------- */
  function patchShaders(gl2) {
    const C = T.ShaderChunk; if (/zoneFade/.test(C.lights_pars_begin)) return;
    C.lights_fragment_begin = C.lights_fragment_begin.replace(/RE_Direct\( directLight, geometry, material, reflectedLight \);/g, 'if ( directLight.visible ) { RE_Direct( directLight, geometry, material, reflectedLight ); }'); // đèn không tới được thì bỏ qua phần tính nặng
    const f = n => n.toFixed(3), tb = BOX.map((b, i) => `if ( k == ${i + 1} ) return vec4( ${b.map(f).join(', ')} );`).join(' ');
    const fade = gl2 ? `vec4 zoneBox( int k ) { ${tb} return vec4( -99.0, 99.0, -99.0, 99.0 ); }
float zoneFade( float code, vec3 vp ) { vec4 b = zoneBox( int( floor( code * 0.1 + 0.001 ) ) ); vec2 p = ( cameraPosition + ( vec4( vp, 0.0 ) * viewMatrix ).xyz ).xz; vec2 d = max( max( b.xz - p, p - b.yw ), 0.0 ); return 1.0 - smoothstep( 0.0, 0.5, max( d.x, d.y ) ); }\n` : 'float zoneFade( float code, vec3 vp ) { return 1.0; }\n';
    C.lights_pars_begin = fade + C.lights_pars_begin
      .replace('pointLight.distance, pointLight.decay );', 'pointLight.distance, mod( pointLight.decay, 10.0 ) );\n\t\tif ( directLight.color != vec3( 0.0 ) ) directLight.color *= zoneFade( pointLight.decay, geometry.position );')
      .replace('spotLight.distance, spotLight.decay );', 'spotLight.distance, mod( spotLight.decay, 10.0 ) ) * zoneFade( spotLight.decay, geometry.position );');
  }

  /* ---------- đèn ảo và ổ cắm đèn thật ---------- */
  const VL = [], slotP = [], slotS = [];
  const zoneAt = (x, z) => { for (let i = 0; i < BOX.length; i++) { const b = BOX[i]; if (x >= b[0] && x <= b[1] && z >= b[2] && z <= b[3]) return i; } return -1; };
  function addLight(l) { // nhận một đèn đã đặt sẵn trong cảnh, gỡ ra thành đèn ảo
    l.updateWorldMatrix(true, false); const p = l.getWorldPosition(new T.Vector3()), v = { spot: !!l.isSpotLight, p, z: l.userData.open ? -1 : zoneAt(p.x, p.z), color: l.color.clone(), k: l.intensity, dist: l.distance, decay: l.decay, angle: l.angle, pen: l.penumbra, tg: null };
    if (v.spot) { l.target.updateWorldMatrix(true, false); v.tg = l.target.getWorldPosition(new T.Vector3()); if (l.target.parent) l.target.parent.remove(l.target); }
    if (l.parent) l.parent.remove(l); VL.push(v);
  }
  function takeLights() {
    const L = []; scene.traverse(o => { if (o.isPointLight || o.isSpotLight) L.push(o); }); L.forEach(addLight);
    for (let i = 0; i < nPoint; i++) { const l = new T.PointLight('#ffffff', 0, 5, 2); scene.add(l); slotP.push(l); }
    for (let i = 0; i < nSpot; i++) { const l = new T.SpotLight('#ffffff', 0, 5, 0.5, 0.5, 2); scene.add(l, l.target); slotS.push(l); }
    plug(ALL, new T.Vector3());
  }
  function plug(mask, cam) { // gắn đèn của các khu đang thấy vào ổ, gần camera trước
    const on = VL.filter(v => v.z < 0 ? mask & (1 << IDX.shop | 1 << IDX.street) : mask & (1 << v.z)); for (const v of on) v.o = v.p.distanceTo(cam) - (v.z >= 0 && v.z === here ? 6 : 0); on.sort((a, b) => a.o - b.o);
    let ip = 0, is = 0; for (const v of on) { const l = v.spot ? slotS[is++] : slotP[ip++]; if (!l) continue; l.position.copy(v.p); l.color.copy(v.color); l.intensity = v.k; l.distance = v.dist; l.decay = v.decay + (v.z + 1) * 10; if (v.spot) { l.angle = v.angle; l.penumbra = v.pen; l.target.position.copy(v.tg); } }
    for (; ip < slotP.length; ip++) slotP[ip].intensity = 0; for (; is < slotS.length; is++) slotS[is].intensity = 0;
  }

  /* ---------- đồ đạc thuộc khu nào ---------- */
  const items = []; const _b = new T.Box3();
  const maskOfBox = b => { let m = 0; for (let i = 0; i < BOX.length; i++) { const q = BOX[i], e = 0.02; if (b.max.x > q[0] + e && b.min.x < q[1] - e && b.max.z > q[2] + e && b.min.z < q[3] - e) m |= 1 << i; } return m || ALL; };
  const maskOf = o => { _b.setFromObject(o); return _b.isEmpty() ? ALL : maskOfBox(_b); };
  const track = (o, m) => { if (m !== ALL) items.push({ o, m }); };

  /* ---------- nhìn xuyên qua cửa ---------- */
  const _v = [0, 1, 2, 3].map(() => new T.Vector4()), _pv = new T.Matrix4(), NEAR = 0.02;
  let mask = ALL, here = -1, cp = null; const path = [];
  function screenRect(p) { // khung cửa trên màn hình (-1..1), cắt phần nằm sau lưng
    let x0 = 1, x1 = -1, y0 = 1, y1 = -1, n = 0; const put = (x, y, w) => { x /= w; y /= w; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; n++; };
    for (let i = 0; i < 4; i++) _v[i].copy(p.c[i]).applyMatrix4(_pv);
    for (let i = 0; i < 4; i++) { const a = _v[i], b = _v[(i + 1) % 4], ia = a.w > NEAR, ib = b.w > NEAR; if (ia) put(a.x, a.y, a.w); if (ia !== ib) { const t = (NEAR - a.w) / (b.w - a.w); put(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, NEAR); } }
    return n ? [x0, x1, y0, y1] : null;
  }
  function look(z, r) {
    mask |= 1 << z; path.push(z);
    for (const { p, to } of PORTS[z]) {
      if (path.includes(to)) continue;
      const d = Math.abs((p.ax === 'z' ? cp.z : cp.x) - p.at), u = p.ax === 'z' ? cp.x : cp.z; let q;
      if (z === here && d < 0.35 && u > p.lo - 0.3 && u < p.hi + 0.3) q = r; // đang đứng ngay ngưỡng cửa
      else { q = screenRect(p); if (!q) continue; q = [Math.max(q[0], r[0]), Math.min(q[1], r[1]), Math.max(q[2], r[2]), Math.min(q[3], r[3])]; if (q[0] >= q[1] || q[2] >= q[3]) continue; }
      look(to, q);
    }
    path.pop();
  }
  let last = -1, lastHere = -2, tick = 0;
  function update(camera) { // gọi mỗi khung hình, trả về true khi các khu nhìn thấy vừa đổi
    cp = camera.position; here = zoneAt(cp.x, cp.z); _pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (here < 0) mask = ALL; else { mask = 0; path.length = 0; look(here, [-1.02, 1.02, -1.02, 1.02]); }
    const ch = mask !== last; if (ch) for (const { o, m } of items) o.visible = (m & mask) !== 0;
    if (ch || here !== lastHere || ++tick > 20) { tick = 0; plug(mask, cp); }
    last = mask; lastHere = here; return ch;
  }
  const showAll = () => { for (const { o } of items) o.visible = true; plug(ALL, new T.Vector3(0, 1, 0)); last = -1; };
  return { setScene(s) { scene = s; }, NAMES, IDX, patchShaders, takeLights, maskOf, maskOfBox, track, zoneAt, update, showAll, sees: n => (mask & (1 << IDX[n])) !== 0, seesAt: (x, z) => { const i = zoneAt(x, z); return i < 0 || (mask & (1 << i)) !== 0; }, get mask() { return mask; }, ALL };
}
