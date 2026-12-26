/* ===== Nhân vật 3D: mẫu người thật Microsoft Rocketbox (giấy phép MIT, xem people/LICENSE-Rocketbox.txt) =====
   Mỗi người có da, tóc, quần áo thật; mí mắt, hàm, môi, ngón tay đều cử động được.
   X là những thứ dùng chung lấy từ scene3d.js. */
function makePeople(X) {
  const { T, scene, lin, lerp, clamp, mkCanvas, texOf, std, IMG, skinFromPhoto, skinLift, skinTone, blobTex, CALM } = X;
  const V3 = (x, y, z) => new T.Vector3(x, y, z), mixV = (a, b, t) => V3(lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t)), mirX = v => V3(-v.x, v.y, v.z);

  // da, ao, toc: màu da, độ sáng áo và tóc trung bình (tuyến tính) đo sẵn trên ảnh của từng mẫu; mai: mái tóc rủ xuống tới đâu trên mắt; bare: chỗ nào trên người có thể lộ da (0 chỉ bàn tay, 1 tay và chân, 2 cả vai)
  const AV = {
    f03: { da: [0.652, 0.301, 0.193], ao: 0.13, toc: 0.0052, bare: 2, mai: 0.03 }, f05: { da: [0.658, 0.314, 0.189], ao: 0.48, toc: 0.0052, bare: 0 }, f08: { da: [0.601, 0.288, 0.171], ao: 0.22, toc: 0.016, bare: 1, mai: 0.034 },
    f12: { da: [0.633, 0.294, 0.177], ao: 0.03, toc: 0.016, bare: 1, mai: 0.016 }, f14: { da: [0.631, 0.275, 0.156], ao: 0.2, toc: 0.025, bare: 0 }, m01: { da: [0.59, 0.318, 0.212], ao: 0.47, toc: 0.011, bare: 1 },
    m07: { da: [0.6, 0.259, 0.142], ao: 0.05, toc: 0.01, bare: 0 }, m08: { da: [0.682, 0.32, 0.195], ao: 0.37, toc: 0.04, bare: 1 }, m10: { da: [0.735, 0.348, 0.14], ao: 0.06, toc: 0.004, bare: 0 }, m20: { da: [0.603, 0.275, 0.198], ao: 0.03, toc: 0.02, bare: 0 }
  };
  const B = n => 'Bip01_' + n;
  const MAP = { Hips: B('Pelvis'), Spine: B('Spine'), Spine1: B('Spine1'), Spine2: B('Spine2'), Neck: B('Neck'), Head: B('Head') };
  for (const [s, k] of [['Left', 'L_'], ['Right', 'R_']]) Object.assign(MAP, { [s + 'UpLeg']: B(k + 'Thigh'), [s + 'Leg']: B(k + 'Calf'), [s + 'Foot']: B(k + 'Foot'), [s + 'Toe']: B(k + 'Toe0'), [s + 'Arm']: B(k + 'UpperArm'), [s + 'ForeArm']: B(k + 'Forearm'), [s + 'Hand']: B(k + 'Hand'), [s + 'Mid']: B(k + 'Finger2') });
  const AIM_CHILD = { Spine: 'Spine1', Spine1: 'Spine2', Spine2: 'Neck' };
  for (const s of ['Left', 'Right']) Object.assign(AIM_CHILD, { [s + 'UpLeg']: s + 'Leg', [s + 'Leg']: s + 'Foot', [s + 'Foot']: s + 'Toe', [s + 'Arm']: s + 'ForeArm', [s + 'ForeArm']: s + 'Hand', [s + 'Hand']: s + 'Mid' });

  // điểm mắt trái-ảnh, mắt phải-ảnh, miệng trên ảnh mặt đã tách nền (tỉ lệ 0..1, đo bằng mô hình nhận diện mặt)
  const FACE_LM = {"cam":[0.2873,0.4765,0.5475,0.367,0.5482,0.7555],"chien":[0.3869,0.4134,0.6823,0.4677,0.4763,0.7809],"hien":[0.1544,0.4165,0.4288,0.441,0.1833,0.7832],"huy":[0.3389,0.5022,0.6405,0.3998,0.5816,0.7507],"khang":[0.3789,0.4156,0.6767,0.4193,0.5233,0.7215],"lanh":[0.3126,0.4312,0.6583,0.4547,0.4456,0.8064],"my":[0.5473,0.4145,0.8119,0.4586,0.6531,0.7459],"quynh":[0.2312,0.4452,0.511,0.3629,0.4124,0.7193],"trung":[0.3072,0.4568,0.5947,0.4222,0.469,0.7439],"tuyen":[0.3224,0.37,0.6637,0.4652,0.3494,0.7545]};
  function rawFaceTex(id) { // ảnh mặt đã cân màu da
    const cv = mkCanvas(512, 512), g = cv.getContext('2d'), t = texOf(cv);
    const paint = () => {
      g.clearRect(0, 0, 512, 512); const im = IMG[id];
      if (im && im.naturalWidth) {
        g.filter = 'saturate(1.04) contrast(1.03)'; g.drawImage(im, 0, 0, 512, 512); g.filter = 'none';
        try {
          const sm = [[115, 269, 77, 77], [320, 269, 77, 77], [218, 346, 77, 51]], da = g.getImageData(0, 0, 512, 512), d = da.data; let l = 0, n = 0;
          for (const [x, y, w, h] of sm) for (let j = y; j < y + h; j += 4) for (let i = x; i < x + w; i += 4) { const o = (j * 512 + i) * 4; if (d[o + 3] < 128) continue; l += 0.3 * d[o] + 0.59 * d[o + 1] + 0.11 * d[o + 2]; n++; }
          if (n) { // san đều sáng tối của ảnh chụp (nửa mặt khuất bóng, chụp thiếu sáng) để đèn trong cảnh tự tạo bóng
            const avg = l / n, sc = mkCanvas(14, 14), s = sc.getContext('2d'); s.fillStyle = `rgb(${avg},${avg},${avg})`; s.fillRect(0, 0, 14, 14); s.drawImage(im, 0, 0, 14, 14); const lc = mkCanvas(512, 512), q = lc.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(sc, 0, 0, 512, 512); const lo = q.getImageData(0, 0, 512, 512).data, kg = skinLift(avg);
            for (let i = 0; i < d.length; i += 4) if (d[i + 3]) { const e = clamp(Math.pow(avg / Math.max(24, 0.3 * lo[i] + 0.59 * lo[i + 1] + 0.11 * lo[i + 2]), 0.72), 0.7, 1.7); d[i] *= e; d[i + 1] *= e; d[i + 2] *= e; skinTone(d, i, kg); }
            g.putImageData(da, 0, 0); }
        } catch (e) { }
      }
      t.needsUpdate = true;
    };
    paint(); const im = IMG[id]; if (im && !im.naturalWidth) im.addEventListener('load', paint);
    return t;
  }
  function solveAffine(src, dst) { // 3 cặp điểm (x,y)->(u,v): trả về 2 hàng [a,b,c]
    const [x1, y1, x2, y2, x3, y3] = src, det = x1 * (y2 - y3) - y1 * (x2 - x3) + (x2 * y3 - x3 * y2);
    const row = (a, b, c) => [(a * (y2 - y3) + b * (y3 - y1) + c * (y1 - y2)) / det, (a * (x3 - x2) + b * (x1 - x3) + c * (x2 - x1)) / det, (a * (x2 * y3 - x3 * y2) + b * (x3 * y1 - x1 * y3) + c * (x1 * y2 - x2 * y1)) / det];
    return [row(dst[0], dst[2], dst[4]), row(dst[1], dst[3], dst[5])];
  }

  /* ---------- chất liệu: da có ánh hồng dưới da, vải nhuộm lại màu, tóc đen, mắt nâu ---------- */
  const SKIN_TEST = `float mx = max(t.r, max(t.g, t.b)), mn = min(t.r, min(t.g, t.b)), sat = (mx - mn) / max(mx, 1e-4), hue = (t.g - t.b) / max(mx - mn, 1e-4), lum = dot(t, vec3(0.299, 0.587, 0.114));
    float skin = smoothstep(0.34, 0.5, sat) * smoothstep(0.05, 0.11, lum) * step(t.b, t.g + 0.01) * step(t.g, t.r) * smoothstep(0.0, 0.12, hue) * (1.0 - smoothstep(0.55, 0.75, hue));`;
  function patch(m, key, uniforms, head, body) {
    m.skinning = true;
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, uniforms);
      sh.vertexShader = 'attribute vec3 aB;\nattribute vec3 aBN;\nvarying vec3 vB;\nvarying vec3 vBN;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vB = aB; vBN = aBN;');
      sh.fragmentShader = 'varying vec3 vB;\nvarying vec3 vBN;\nfloat gSkin = 0.0;\nfloat gHair = 0.0;\n' + head + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n  { vec3 t = diffuseColor.rgb;\n' + body + ' }')
        // da thật cho ánh sáng lọt qua: viền sáng tối ngả hồng, má ấm hơn
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n  { float nv = saturate(dot(normal, normalize(vViewPosition))); reflectedLight.indirectDiffuse += diffuseColor.rgb * (vec3(0.34, 0.1, 0.05) * gSkin * pow(1.0 - nv, 1.6) + vec3(0.1) * pow(1.0 - nv, 3.0)); reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.26, 0.18, 0.14) * gSkin; reflectedLight.directSpecular *= mix(1.0, 0.75, gSkin); if (gHair > 0.0) { float st = clamp(gHair * 0.45, 0.12, 1.3); reflectedLight.directSpecular *= st; reflectedLight.indirectSpecular *= st * 0.8; } }');
    };
    m.customProgramCacheKey = () => key; return m;
  }
  const hairOf = (c, av) => { const h = lin(c.hair || '#2b201a'); return V3(h.r, h.g, h.b).multiplyScalar(1 / av.toc); }; // nhân với độ sáng từng sợi ra màu tóc
  function materials(c, rig, skinCol) {
    const av = AV[rig.name], L = rig.lm, lmk = FACE_LM[c.id], hasF = !!(lmk && IMG[c.id]);
    const sk = V3(...['r', 'g', 'b'].map((k, i) => clamp(skinCol[k] / av.da[i], 0.45, 1.7)));
    const A = hasF ? solveAffine([L.eyeR.x, L.eyeR.y, L.eyeL.x, L.eyeL.y, L.mouth.x, L.mouth.y], lmk) : [[0, 0, -9], [0, 0, -9]];
    const ed = L.eyeL.x - L.eyeR.x, em = L.eyeL.y - L.mouth.y;
    const uK = { value: sk }, uH = { value: hairOf(c, av) };
    const src = rig.src;
    const head = patch(src.head.clone(), 'p-head1', { uK, uH, uFace: { value: hasF ? rawFaceTex(c.id) : null }, uA0: { value: V3(...A[0]) }, uA1: { value: V3(...A[1]) }, uFC: { value: new T.Vector4(0, L.eyeL.y * 0.6 + L.mouth.y * 0.4, ed * 1.12, em * 1.95) }, uEy: { value: new T.Vector4(ed / 2, L.eyeL.y, L.eyeL.y + (av.mai || 0.2), hasF ? 1 : 0) } },
      'uniform vec3 uK;\nuniform vec3 uH;\nuniform sampler2D uFace;\nuniform vec3 uA0;\nuniform vec3 uA1;\nuniform vec4 uFC;\nuniform vec4 uEy;\n', SKIN_TEST + `
    vec2 iq = vUv - vec2(0.262, 0.932); float eye = step(0.17, vUv.x) * step(vUv.x, 0.36) * step(0.84, vUv.y), iris = eye * (1.0 - smoothstep(0.021, 0.026, length(iq)));
    vec2 fq = (vB.xy - uFC.xy) / uFC.zw; float inFace = (1.0 - smoothstep(0.85, 1.1, length(fq))) * smoothstep(0.0, 0.3, vBN.z) * (1.0 - smoothstep(uEy.z - 0.006, uEy.z + 0.008, vB.y));
    float hair = (1.0 - smoothstep(0.05, 0.15, lum)) * (1.0 - inFace) * (1.0 - step(vUv.x, 0.4) * step(0.58, vUv.y)); gHair = hair * clamp(lum * uH.x * 60.0, 0.0, 3.0);
    gSkin = (1.0 - hair) * (1.0 - eye) * smoothstep(0.2, 0.4, sat);
    vec3 col = mix(t * uK, uH * min(lum, 0.12), hair);
    col = mix(col, t, eye); col = mix(col, vec3(0.055, 0.026, 0.014) * (0.35 + lum * 5.0), iris * step(0.006, length(iq)));
    if (uEy.w > 0.5) {
      vec2 fu = vec2(dot(uA0, vec3(vB.xy, 1.0)), dot(uA1, vec3(vB.xy, 1.0))); vec4 f = texture2D(uFace, vec2(fu.x, 1.0 - fu.y));
      float ins = step(0.0, fu.x) * step(fu.x, 1.0) * step(0.0, fu.y) * step(fu.y, 1.0);
      float w = smoothstep(0.35, 0.9, f.a) * smoothstep(0.12, 0.5, vBN.z) * (1.0 - smoothstep(0.66, 1.0, length(fq))) * (1.0 - smoothstep(uEy.z - 0.012, uEy.z, vB.y)) * ins;
      w = max(w, eye * step(0.5, f.a) * ins); col = mix(col, pow(f.rgb, vec3(2.2)), w); gSkin = max(gSkin, w * 0.9);
    }
    diffuseColor.rgb = col;`);
    const tint = c.tint || 0;
    const body = patch(src.body.clone(), 'p-body1', { uK, uTop: { value: lin(c.top) }, uBo: { value: new T.Vector4(tint, av.ao, av.bare, L.wrist.x - 0.035) } },
      'uniform vec3 uK;\nuniform vec3 uTop;\nuniform vec4 uBo;\n', SKIN_TEST + `
    float ax = abs(vB.x), may = smoothstep(uBo.w - 0.02, uBo.w + 0.015, ax); // bàn tay
    if (uBo.z > 0.5) may = max(may, max(step(0.2, ax) * step(0.85, vB.y), step(vB.y, 0.72))); if (uBo.z > 1.5) may = max(may, step(1.25, vB.y));
    skin *= may; gSkin = skin;
    float top = max(step(0.3, vUv.x) * step(vUv.x, 0.7), step(0.185, ax) * step(0.9, vB.y)) * step(0.86, vB.y);
    vec3 dye = uTop * clamp(lum / uBo.y, 0.12, 2.1);
    diffuseColor.rgb = mix(mix(t, dye, top * uBo.x), t * uK, skin);`);
    const mats = { head, body };
    if (src.opacity) { const m = src.opacity.clone(); m.side = T.DoubleSide; m.alphaTest = 0.42; m.transparent = false; m.envMapIntensity = 0.35; m.roughness = 0.6;
      mats.opacity = patch(m, 'p-hair1', { uH }, 'uniform vec3 uH;\n', 'float l = dot(t, vec3(0.299, 0.587, 0.114)); gHair = clamp(l * uH.x * 60.0, 0.05, 3.0); diffuseColor.rgb = uH * min(l, 0.12);'); }
    head.envMapIntensity = 0.7; head.roughness = 0.52; body.envMapIntensity = 0.8; body.roughness = 0.86;
    return mats;
  }

  /* ---------- chuẩn bị mẫu ---------- */
  function prep(name, g, targetH) {
    const sc = g.scene; sc.updateMatrixWorld(true); const meshes = []; sc.traverse(o => { if (o.isSkinnedMesh) meshes.push(o); }); if (!meshes.length) throw new Error('mẫu người thiếu lưới: ' + name);
    const bb = new T.Box3(), v = V3(0, 0, 0); for (const m of meshes) { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i += 3) bb.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld)); }
    const H = bb.max.y - bb.min.y, k = 1.8 / H, src = {};
    for (const m of meshes) {
      const geo = m.geometry, p = geo.attributes.position, nr = geo.attributes.normal, a = new Float32Array(p.count * 3), n = new Float32Array(p.count * 3), nm = new T.Matrix3().getNormalMatrix(m.matrixWorld);
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); a[i * 3] = v.x * k; a[i * 3 + 1] = (v.y - bb.min.y) * k; a[i * 3 + 2] = v.z * k; v.fromBufferAttribute(nr, i).applyMatrix3(nm).normalize().toArray(n, i * 3); }
      geo.setAttribute('aB', new T.BufferAttribute(a, 3)); geo.setAttribute('aBN', new T.BufferAttribute(n, 3)); src[m.material.name] = m.material;
    }
    const bones = meshes[0].skeleton.bones, P = n => { const q = bones.find(b => b.name === B(n)).getWorldPosition(V3(0, 0, 0)); return V3(q.x * k, (q.y - bb.min.y) * k, q.z * k); };
    const lm = { eyeL: P('LEye'), eyeR: P('REye'), mouth: P('LMouthCorner').add(P('RMouthCorner')).multiplyScalar(0.5), wrist: P('L_Hand') };
    return { name, g, H, minY: bb.min.y, s: targetH / H, src, lm };
  }

  /* ---------- tạo một người ---------- */
  const DEF_SKIN = '#d8a37e';
  function make(c, rig) {
    const root = new T.Group(), canon = new T.Group(); canon.rotation.y = Math.PI / 2; root.add(canon);
    const model = T.SkeletonUtils.clone(rig.g.scene); model.scale.multiplyScalar(rig.s); model.position.y = -rig.minY * rig.s; canon.add(model);
    const mats = materials(c, rig, skinFromPhoto(c.id) || lin(c.skin || DEF_SKIN)); let sk = null;
    model.traverse(o => { if (!o.isSkinnedMesh) return; if (sk) o.skeleton = sk; else sk = o.skeleton; o.material = mats[o.material.name] || mats.body; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; }); // ba lưới dùng chung một bộ xương
    root.updateMatrixWorld(true);
    const bone = {}; for (const b of sk.bones) bone[b.name] = b;
    const wp = o => o.getWorldPosition(V3(0, 0, 0)), wq = o => o.getWorldQuaternion(new T.Quaternion()), G = {};
    for (const k in MAP) { const b = bone[MAP[k]]; if (b) G[k] = { bone: b, q0: b.quaternion.clone(), p0: b.position.clone(), c: V3(0, 1, 0) }; }
    for (const k in AIM_CHILD) if (G[k] && G[AIM_CHILD[k]]) G[k].c = wp(G[AIM_CHILD[k]].bone).sub(wp(G[k].bone)).applyQuaternion(wq(G[k].bone).invert()).normalize();
    G.hipsRoot = root.worldToLocal(wp(G.Hips.bone));
    // khớp nhỏ xoay quanh trục của thân người (đổi sẵn về hệ của xương cha)
    const cq = wq(canon), joint = (n, ax) => { const b = bone[B(n)]; if (!b) return null; const inv = wq(b.parent).invert(); return { b, q0: b.quaternion.clone(), p0: b.position.clone(), ax: ax.map(a => a.clone().applyQuaternion(cq).applyQuaternion(inv)), sc: 1 / b.parent.getWorldScale(V3(0, 0, 0)).x }; };
    const XX = V3(1, 0, 0), YY = V3(0, 1, 0), F = { eL: joint('LEye', [XX, YY]), eR: joint('REye', [XX, YY]), jaw: joint('MJaw', [XX]), lids: ['LEyeBlinkTop', 'REyeBlinkTop'].map(n => joint(n, [V3(0, -1, 0.12)])), lows: ['LEyeBlinkBottom', 'REyeBlinkBottom'].map(n => joint(n, [YY])),
      smile: [['LMouthCorner', 1], ['RMouthCorner', -1]].map(([n, s]) => joint(n, [V3(s * 0.6, 0.8, -0.35).normalize()])), brows: ['LInnerEyebrow', 'RInnerEyebrow', 'LOuterEyebrow', 'ROuterEyebrow'].map(n => joint(n, [YY])), photo: !!(FACE_LM[c.id] && IMG[c.id]), blinkT: 1 + Math.random() * 4, blink: 0, gx: 0, gy: 0, gt: 0, cx: 0, cy: 0, mouth: 0, sm: 0.25 };
    // ngón tay: trục gập là phương ngang bàn tay
    F.fingers = []; for (const s of ['L', 'R']) {
      const q = n => bone[B(s + '_Finger' + n)], across = wp(q('4')).sub(wp(q('1'))).normalize(), dir = wp(q('21')).sub(wp(q('2'))).normalize(), palm = across.clone().cross(dir), sg = palm.y > 0 ? 1 : -1; // gập về phía lòng bàn tay (đang úp xuống)
      for (const n of ['1', '11', '12', '2', '21', '22', '3', '31', '32', '4', '41', '42']) { const b = q(n); if (b) F.fingers.push({ b, q0: b.quaternion.clone(), ax: across.clone().multiplyScalar(sg).applyQuaternion(wq(b.parent).invert()), k: n.length > 1 ? 1.15 : 0.7, s }); }
      const th = q('01'); if (th) F.fingers.push({ b: th, q0: th.quaternion.clone(), ax: dir.clone().multiplyScalar(-sg * (s === 'L' ? 1 : 1)).applyQuaternion(wq(th.parent).invert()), k: 0.35, s });
    }
    const toC = b => canon.worldToLocal(wp(b)), em = toC(F.eL.b).add(toC(F.eR.b)).multiplyScalar(0.5);
    const head = new T.Group(); head.position.copy(em).add(V3(0, 0.01, -0.07)); canon.add(head); head.updateMatrixWorld(true); G.Head.bone.attach(head);
    const holder = new T.Group(); holder.position.copy(toC(G.RightMid.bone)).add(V3(0, -0.035, 0.02)); canon.add(holder); holder.updateMatrixWorld(true); G.RightHand.bone.attach(holder);
    const blob = new T.Mesh(new T.PlaneGeometry(1.0, 1.0), new T.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false })); blob.rotation.x = -Math.PI / 2; blob.position.y = 0.011; root.add(blob);
    scene.add(root);
    return { c, human: true, G, F, root, model: canon, head, blob, R: { hand: holder }, base: 'stand', sitK: 0, walk: 0, anim: null, held: null, yaw: 0, idle: Math.random() * 10, look: 0, lookCur: 0, talk: 0, grip: 0 };
  }

  /* ---------- tư thế ---------- */
  const _q = new T.Quaternion(), _mq = new T.Quaternion(), _mi = new T.Quaternion(), _d = V3(0, 0, 0), _r = V3(0, 0, 0), _t = new T.Quaternion(), _p = new T.Quaternion(), _e = new T.Quaternion(), _eu = new T.Euler(), _hr = V3(0, 0, 0);
  const ST = { thL: V3(0.03, -1, 0.02), shL: V3(0.02, -1, -0.03), ftL: V3(0.08, -0.5, 0.86), uaL: V3(0.16, -0.98, 0.0), faL: V3(0.06, -0.96, 0.22) };
  const CHS = { thL: V3(0.1, -0.06, 1), shL: V3(0.03, -1, 0.06), ftL: V3(0.05, -0.45, 0.89), uaL: V3(0.16, -0.93, 0.3), faL: V3(0.02, -0.4, 0.92) }; // ngồi ghế
  const SI = { thL: V3(0.66, 0.05, 0.75), shL: V3(-0.92, -0.12, 0.36), ftL: V3(-0.55, -0.35, 0.75), uaL: V3(0.26, -0.86, 0.36), faL: V3(0.02, -0.5, 0.86) }; // ngồi xếp bằng dưới sàn
  const STUDY = { thL: V3(0.1, -0.06, 1), shL: V3(0.03, -1, 0.06), ftL: V3(0.05, -0.55, 0.85), uaL: V3(0.14, -0.8, 0.58), faL: V3(-0.12, -0.05, 0.99) }; // ngồi bàn học
  function aim(G, key, dir) {
    const b = G[key]; if (!b) return;
    b.bone.parent.getWorldQuaternion(_q); _d.copy(dir).normalize().applyQuaternion(_mq).applyQuaternion(_q.invert()).normalize();
    _r.copy(b.c).applyQuaternion(b.q0); _t.setFromUnitVectors(_r, _d); b.bone.quaternion.copy(_t).multiply(b.q0); b.bone.updateMatrixWorld(true);
  }
  const turn = (j, i, ang) => { _t.setFromAxisAngle(j.ax[i], ang); j.b.quaternion.premultiply(_t); }, shift = (j, i, d) => j.b.position.copy(j.p0).addScaledVector(j.ax[i], d * j.sc);
  function face(a, dt, an, up) { // chớp mắt, liếc, nhép miệng khi nói, cười khi thắng
    const F = a.F; F.blinkT -= dt; if (F.blinkT < 0) { F.blinkT = 2.2 + Math.random() * 4; F.blink = 1; }
    if (F.blink > 0) F.blink = Math.max(0, F.blink - dt * 6);
    F.gt -= dt; if (F.gt < 0) { F.gt = 0.8 + Math.random() * 2.6; F.gx = (Math.random() - 0.5) * 0.12; F.gy = (Math.random() - 0.5) * 0.36; }
    const e = Math.min(1, dt * 18); F.cx += (F.gx - F.cx) * e; F.cy += (F.gy - F.cy) * e;
    const lid = Math.sin(Math.PI * F.blink) * (F.photo ? 0.55 : 1), eyeK = F.photo ? 0.25 : 1;
    for (const j of [F.eL, F.eR]) if (j) { j.b.quaternion.copy(j.q0); turn(j, 1, F.cy * eyeK); turn(j, 0, F.cx * eyeK); }
    for (const j of F.lids) if (j) shift(j, 0, lid * 0.0095); for (const j of F.lows) if (j) shift(j, 0, lid * 0.0015);
    if (a.talk > 0) a.talk -= dt;
    const say = a.talk > 0 ? 0.35 + 0.65 * Math.abs(Math.sin(a.idle * 11) * Math.sin(a.idle * 4.3 + 1)) : 0, chew = an && an.kind === 'eat' && an.t > 0.8 ? 0.5 + 0.5 * Math.sin(an.t * 14) : 0, laugh = an && an.kind === 'laugh' ? up : 0;
    F.mouth += (Math.max(say, chew * 0.7, laugh * 0.8) - F.mouth) * Math.min(1, dt * 16); if (F.jaw) { F.jaw.b.quaternion.copy(F.jaw.q0); turn(F.jaw, 0, F.mouth * 0.17); }
    const sm = an && an.kind === 'laugh' ? 1 : an && an.kind === 'sad' ? -0.7 : 0.25; F.sm += (sm - F.sm) * Math.min(1, dt * 5); for (const j of F.smile) if (j) shift(j, 0, F.sm * 0.006);
    const br = an && (an.kind === 'think' || an.kind === 'sad') ? -0.6 : laugh; F.br = (F.br || 0) + (br - (F.br || 0)) * Math.min(1, dt * 5); for (const j of F.brows) if (j) shift(j, 0, F.br * 0.004);
  }
  function pose(a, dt) {
    if (!a.G) return poseBlock(a, dt);
    a.idle += dt;
    a.sitK += ((a.base === 'sit' ? 1 : 0) - a.sitK) * Math.min(1, dt * 4.5);
    const k = a.sitK, G = a.G, walking = a.base === 'walk', SX = a.chairH ? (a.chairPose || CHS) : SI;
    a.root.rotation.y = a.yaw; a.lookCur += (a.look - a.lookCur) * Math.min(1, dt * 3);
    const an = a.anim; let q = 0, up = 0; if (an) { an.t += dt; q = Math.min(1, an.t / an.dur); up = Math.sin(Math.PI * Math.min(1, q * 1.25)); }
    a.root.updateMatrixWorld(true); a.model.getWorldQuaternion(_mq);
    const w = a.walk, W = a.wk = (a.wk || 0) + ((walking && k < 0.5 ? 1 : 0) - (a.wk || 0)) * Math.min(1, dt * 6), S = G.hipsRoot.y / 0.92;
    // hông hạ khi ngồi; đứng yên thì dồn trọng tâm qua lại, đi thì nhún theo bước
    const sway = CALM ? 0 : Math.sin(a.idle * 0.45) * 0.012 * (1 - k) * (1 - W);
    _hr.copy(G.hipsRoot); _hr.y = lerp(_hr.y, a.chairH ? a.chairH + 0.085 : 0.105, k) - Math.abs(Math.sin(w)) * 0.026 * W; _hr.z += sway + Math.sin(w) * 0.012 * W;
    G.Hips.bone.position.copy(G.Hips.bone.parent.worldToLocal(a.root.localToWorld(_hr))); G.Hips.bone.quaternion.copy(G.Hips.q0); G.Hips.bone.updateMatrixWorld(true);
    const br = Math.sin(a.idle * 1.7) * 0.016, lean = k * (a.chairH ? 0.03 : 0.13) + 0.05 * W;
    aim(G, 'Spine', V3(-sway * 2, 1, lean - 0.02 + br)); aim(G, 'Spine1', V3(-sway, 1, lean * 0.8 - 0.03)); aim(G, 'Spine2', V3(Math.sin(w) * 0.02 * W, 1, lean * 0.6 - 0.05 - br * 0.5));
    for (const s of [1, -1]) {
      const side = s > 0 ? 'Left' : 'Right', M = v => s > 0 ? v : mirX(v), ph = w + (s > 0 ? 0 : Math.PI), th = Math.sin(ph) * 0.46 * W, kb = Math.max(0, Math.sin(ph + Math.PI / 2)) * 0.75 * W;
      aim(G, side + 'UpLeg', M(mixV(V3(ST.thL.x, -Math.cos(th), Math.sin(th)), SX.thL, k))); aim(G, side + 'Leg', M(mixV(V3(ST.shL.x, -Math.cos(th - kb), Math.sin(th - kb)), SX.shL, k)));
      const lift = Math.sin(ph) * 0.35 * W; aim(G, side + 'Foot', M(mixV(V3(ST.ftL.x, ST.ftL.y + lift - 0.3 * kb, ST.ftL.z), SX.ftL, k)));
      const sw = -Math.sin(ph) * 0.38 * W, ua = M(mixV(V3(ST.uaL.x, -Math.cos(sw), Math.sin(sw)), SX.uaL, k)), fa = M(mixV(V3(ST.faL.x, -0.94, ST.faL.z + Math.sin(sw) + 0.18 * W), SX.faL, k)); ua.y += Math.sin(a.idle * 0.7 + s) * 0.02;
      aim(G, side + 'Arm', ua); aim(G, side + 'ForeArm', fa); aim(G, side + 'Hand', k > 0.5 && !a.chairH ? V3(fa.x - s * 0.25, fa.y - 0.15, fa.z) : fa);
    }
    let grip = 0.32 + 0.12 * k;
    if (an) {
      const R = (ua, fa) => { aim(G, 'RightArm', ua); aim(G, 'RightForeArm', fa); aim(G, 'RightHand', fa); }, bu = mirX(mixV(ST.uaL, SX.uaL, k)), bf = mirX(mixV(ST.faL, SX.faL, k));
      if (an.kind === 'eat' || an.kind === 'drink') { const m = q < 0.22 ? q / 0.22 : q > 0.82 ? Math.max(0, 1 - (q - 0.82) / 0.18) : 1; R(mixV(bu, V3(-0.3, -0.5, 0.8), m), mixV(bf, V3(0.44, 0.84, 0.18), m)); grip = lerp(grip, 0.75, m); }
      else if (an.kind === 'deal' || an.kind === 'draw') { R(mixV(bu, V3(-0.12, -0.42, 0.9), up), mixV(bf, V3(0.05, -0.4, 0.9), up)); grip = lerp(grip, 0.55, up); }
      else if (an.kind === 'wave') { R(mixV(bu, V3(-0.6, 0.25, 0.4), up), mixV(bf, V3(-0.15 + Math.sin(an.t * 12) * 0.35, 1, 0.1), up)); grip = lerp(grip, 0.05, up); }
      else if (an.kind === 'think') { aim(G, 'LeftArm', mixV(mixV(ST.uaL, SX.uaL, k), V3(0.14, -0.55, 0.82), up)); aim(G, 'LeftForeArm', mixV(mixV(ST.faL, SX.faL, k), V3(-0.42, 0.86, 0.22), up)); aim(G, 'LeftHand', mixV(mixV(ST.faL, SX.faL, k), V3(-0.5, 0.8, 0.1), up)); }
      if (q >= 1) { if (a.held) { a.R.hand.remove(a.held.obj); a.held.done && a.held.done(); a.held = null; } a.anim = null; }
    }
    a.grip += (grip - a.grip) * Math.min(1, dt * 8);
    for (const f of a.F.fingers) { _t.setFromAxisAngle(f.ax, f.k * (f.s === 'R' ? a.grip : 0.32 + 0.12 * k)); f.b.quaternion.copy(_t).multiply(f.q0); }
    // cổ và đầu cùng quay, chia đôi cho mềm
    let ny = a.lookCur + Math.sin(a.idle * 0.5) * 0.05, nx = 0.02 * k, nz = Math.sin(a.idle * 0.37) * 0.03; a.model.position.y = 0;
    if (a.talk > 0) { nx += Math.sin(a.idle * 5.1) * 0.035; ny += Math.sin(a.idle * 2.3) * 0.04; }
    if (an) { if (an.kind === 'shake') ny += Math.sin(an.t * 16) * 0.35 * (1 - q); if (an.kind === 'nod') nx += Math.sin(an.t * 12) * 0.25 * (1 - q); if (an.kind === 'laugh') { nx -= 0.22 * up; a.model.position.y = Math.abs(Math.sin(an.t * 18)) * 0.012 * (1 - q); } if (an.kind === 'sad') { nx += 0.3 * up; nz += 0.15 * up; } if (an.kind === 'think') nz += 0.16 * up; }
    _mi.copy(_mq).invert();
    for (const N of [G.Neck, G.Head]) { N.bone.parent.getWorldQuaternion(_p); _e.setFromEuler(_eu.set(nx * 0.5, ny * 0.5, nz * 0.5, 'YXZ')).premultiply(_mq).multiply(_mi); N.bone.quaternion.copy(_p).invert().multiply(_e).multiply(_p).multiply(N.q0); N.bone.updateMatrixWorld(true); }
    face(a, dt, an, up);
  }
  /* ---------- người khối đơn giản: chỉ dùng khi không tải được mẫu người thật ---------- */
  function block(c) {
    const root = new T.Group(), body = new T.Group(), skin = new T.MeshStandardMaterial({ color: skinFromPhoto(c.id) || lin(DEF_SKIN), roughness: 0.55 }), top = std(c.top, 0.9), bot = std('#2b2d38', 0.9);
    const put = (geo, m, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = o.receiveShadow = true; body.add(o); return o; };
    put(new T.CylinderGeometry(0.15, 0.17, 0.56, 20), top, 0, 1.2, 0, 0.75); put(new T.SphereGeometry(0.17, 20, 12), top, 0, 1.45, 0, 0.75, 0.6, 1.15);
    const legs = [-1, 1].map(s => put(new T.CylinderGeometry(0.075, 0.05, 0.9, 14), bot, 0, 0.46, s * 0.09)), arms = [-1, 1].map(s => put(new T.CylinderGeometry(0.045, 0.035, 0.56, 12), skin, 0.02, 1.14, s * 0.23));
    const head = new T.Group(); head.position.y = 1.62; body.add(head); const sk = new T.Mesh(new T.SphereGeometry(0.115, 28, 20), skin); sk.scale.set(0.95, 1.2, 0.9); sk.castShadow = true; head.add(sk);
    const hair = new T.Mesh(new T.SphereGeometry(0.124, 28, 14, 0, Math.PI * 2, 0, Math.PI * (c.g === 'f' ? 0.55 : 0.42)), std('#17110e', 0.7)); hair.position.set(-0.014, 0.02, 0); hair.scale.set(0.98, 1.16, 0.95); head.add(hair);
    const hand = new T.Group(); hand.position.set(0.06, 0.88, 0.23); body.add(hand); root.add(body); scene.add(root);
    return { c, root, body, legs, arms, head, R: { hand }, base: 'stand', sitK: 0, walk: 0, anim: null, held: null, yaw: 0, idle: Math.random() * 10, look: 0, lookCur: 0, talk: 0 };
  }
  function poseBlock(a, dt) {
    a.idle += dt; a.sitK += ((a.base === 'sit' ? 1 : 0) - a.sitK) * Math.min(1, dt * 5); a.root.rotation.y = a.yaw; a.lookCur += (a.look - a.lookCur) * Math.min(1, dt * 3);
    const k = a.sitK, sw = a.base === 'walk' ? Math.sin(a.walk) * 0.5 : 0, an = a.anim; a.body.position.y = lerp(0, (a.chairH || 0) - 0.86, k); a.head.rotation.set(0, a.lookCur, 0);
    a.legs.forEach((l, i) => { l.rotation.z = lerp(i ? sw : -sw, Math.PI / 2, k); l.position.set(lerp(0, 0.36, k), lerp(0.46, 0.93, k), (i ? 1 : -1) * 0.09); }); a.arms.forEach((l, i) => { l.rotation.z = lerp(i ? -sw : sw, 0.5, k); });
    if (an) { an.t += dt; const q = Math.min(1, an.t / an.dur); if (an.kind === 'shake') a.head.rotation.y += Math.sin(an.t * 16) * 0.3 * (1 - q); if (an.kind === 'nod') a.head.rotation.z = Math.sin(an.t * 12) * 0.2 * (1 - q);
      if (q >= 1) { if (a.held) { a.R.hand.remove(a.held.obj); a.held.done && a.held.done(); a.held = null; } a.anim = null; } }
  }
  return { AV, STUDY, prep, make, block, pose };
}
