import * as THREE from 'three';

const PLUM = '#210016';
const L = 1.56, D = 0.68, THICK = 0.034;
const CELL = 0.1, N = 64; // height map under each pile

function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An invented bill. It copies no real one. */
function billTexture(paper, label) {
  const c = document.createElement('canvas');
  c.width = 768; c.height = 336;
  const g = c.getContext('2d');
  g.fillStyle = paper; g.fillRect(0, 0, 768, 336);
  g.strokeStyle = g.fillStyle = PLUM;
  g.lineWidth = 9; g.strokeRect(24, 24, 720, 288);
  g.lineWidth = 3; g.strokeRect(40, 40, 688, 256);
  g.save(); g.translate(190, 168); g.lineWidth = 7;
  for (let i = 0; i < 20; i++) { g.rotate(Math.PI / 10); g.beginPath(); g.moveTo(0, 66); g.lineTo(0, i % 2 ? 88 : 100); g.stroke(); }
  g.beginPath(); g.arc(0, 0, 54, 0, 7); g.fill(); g.restore();
  g.font = '800 128px Bricolage, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(label, 500, 176, 390);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function createScene(canvas, { reduced }) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: false });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 200);
  scene.add(new THREE.HemisphereLight('#ffffff', '#ffb0d6', 2.1));
  const sun = new THREE.DirectionalLight('#fff4e0', 2.3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02; sun.shadow.radius = 5;
  scene.add(sun, sun.target);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ color: '#4a0028', opacity: 0.5 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Every bill is slightly bent, so the pile doesn't look like bricks.
  const shape = new THREE.BoxGeometry(L, THICK * 0.55, D, 10, 1, 1);
  const p = shape.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + 0.05 * Math.sin((p.getX(i) / L) * Math.PI * 1.6 + 0.6) - 0.02);
  shape.computeVertexNormals();

  const MAX = 620;
  const makePile = (x, paper, seed) => {
    const edge = new THREE.MeshStandardMaterial({ color: paper, roughness: 0.95 });
    const face = new THREE.MeshStandardMaterial({ roughness: 0.9 });
    const mesh = new THREE.InstancedMesh(shape, [edge, edge, face, face, edge, edge], MAX);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.count = 0;
    scene.add(mesh);
    const rnd = random(seed), rest = [], heights = [0];
    const field = new Float32Array(N * N);
    let top = 0;
    // Where each bill rests is decided once, in order, so the pile can grow and shrink.
    for (let i = 0; i < MAX; i++) {
      const a = rnd() * Math.PI * 2, r = Math.min(1.25, 0.62 * Math.sqrt(-2 * Math.log(1 - rnd() * 0.97)));
      const bx = Math.cos(a) * r, bz = Math.sin(a) * r * 0.8, yaw = (rnd() - 0.5) * 2.6;
      const cos = Math.cos(yaw), sin = Math.sin(yaw), cells = [];
      let high = 0, sum = 0, left = 0, right = 0, nl = 0, nr = 0;
      for (let u = -L / 2 + 0.05; u <= L / 2; u += CELL * 0.8) for (let v = -D / 2 + 0.05; v <= D / 2; v += CELL * 0.8) {
        const cx = Math.floor((bx + u * cos + v * sin) / CELL + N / 2), cz = Math.floor((bz - u * sin + v * cos) / CELL + N / 2);
        if (cx < 0 || cz < 0 || cx >= N || cz >= N) continue;
        const k = cz * N + cx, h = field[k];
        cells.push([k, u]);
        high = Math.max(high, h); sum += h;
        if (u < 0) { left += h; nl++; } else { right += h; nr++; }
      }
      const tilt = Math.max(-0.42, Math.min(0.42, Math.atan2(right / nr - left / nl, L / 2)));
      const y = high * 0.55 + (sum / cells.length) * 0.45 + THICK * 0.6;
      for (const [k, u] of cells) field[k] = Math.max(field[k], y + Math.tan(tilt) * u * 0.8 + THICK * 0.5);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.09, yaw, tilt * 0.8, 'YXZ'));
      top = Math.max(top, y);
      heights.push(top);
      rest.push({ pos: new THREE.Vector3(x + bx, y, bz), q, phase: rnd() * 6.28, spin: 1.5 + rnd() * 2.5, drift: (rnd() - 0.5) * 2.4 });
    }
    return { x, paper, mesh, face, rest, heights, state: Array.from({ length: MAX }, () => ({ mode: 'off', at: 0 })), used: 0, tex: {} };
  };
  const piles = [makePile(-1.75, '#fff6e6', 11), makePile(1.75, '#4fe0a0', 29)];

  let maxTop = 4, now = 0, needs = true, aim = { x: 0, y: 0 }, view = { x: 0, y: 0 }, size = [1, 1];
  const FALL = 1.15;
  const m = new THREE.Matrix4(), pos = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), none = new THREE.Matrix4().makeScale(0, 0, 0);

  function pose(pile, i) {
    const s = pile.state[i], r = pile.rest[i];
    if (s.mode === 'off') return none;
    if (s.mode === 'fall') {
      const t = (now - s.at) / FALL;
      if (t < 0) return none;
      if (t >= 1) s.mode = 'rest';
      else {
        const left = 1 - t, h = left * (0.55 + 0.45 * left) * (maxTop + 3.2);
        pos.set(r.pos.x + Math.sin(t * 7 + r.phase) * 0.42 * left + r.drift * left * 0.5, r.pos.y + h, r.pos.z + Math.cos(t * 5 + r.phase) * 0.3 * left);
        e.set(Math.sin(t * 9 + r.phase) * 1.1 * left, r.spin * left * 1.4, Math.cos(t * 8 + r.phase) * 0.9 * left, 'YXZ');
        q.setFromEuler(e).premultiply(r.q);
        return m.compose(pos, q, one);
      }
    }
    if (s.mode === 'leave') {
      const t = (now - s.at) / 0.5;
      if (t >= 1) { s.mode = 'off'; return none; }
      if (t > 0) {
        pos.copy(r.pos); pos.y += t * t * 3.4; pos.x += r.drift * t * 0.8;
        e.set(t * r.spin, t * 1.2, t * r.drift, 'YXZ'); q.setFromEuler(e).premultiply(r.q);
        return m.compose(pos, q, one.setScalar(1 - t * t));
      }
    }
    one.setScalar(1);
    return m.compose(r.pos, r.q, one);
  }

  function frame() {
    const lively = Math.abs(aim.x - view.x) + Math.abs(aim.y - view.y) > 0.002;
    let moving = false;
    for (const pile of piles) {
      for (let i = 0; i < pile.used; i++) {
        const mode = pile.state[i].mode;
        if (needs || mode === 'fall' || mode === 'leave') {
          one.setScalar(1);
          pile.mesh.setMatrixAt(i, pose(pile, i));
          moving = true;
        }
      }
      pile.mesh.count = pile.used;
      if (moving) pile.mesh.instanceMatrix.needsUpdate = true;
    }
    if (!moving && !lively && !needs) return false;
    needs = false;
    view.x += (aim.x - view.x) * 0.06; view.y += (aim.y - view.y) * 0.06;
    place();
    renderer.render(scene, camera);
    return true;
  }

  function place(w = size[0], h = size[1]) {
    camera.aspect = w / h;
    const tan = Math.tan((camera.fov / 2) * Math.PI / 180);
    const tall = maxTop + 1.5, wide = 7.4;
    const dist = Math.max(tall / 2 / tan, wide / 2 / tan / camera.aspect) * 1.12 + 1.5;
    const angle = view.x * 0.32, lift = 0.24 + view.y * 0.08, cy = maxTop / 2 - 0.1;
    camera.position.set(Math.sin(angle) * Math.cos(lift) * dist, cy + Math.sin(lift) * dist, Math.cos(angle) * Math.cos(lift) * dist);
    camera.lookAt(0, cy, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  return {
    MAX,
    resize(w, h) {
      size = [w, h];
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
      renderer.setSize(w, h, false);
      needs = true;
    },
    point(x, y) { aim = { x, y }; },
    /** What each bill is worth and how tall the piles can get. */
    setup(label, counts) {
      for (const pile of piles) {
        for (const t of Object.values(pile.tex)) t.dispose();
        pile.tex = { value: billTexture(pile.paper, label), secret: billTexture(pile.paper, '$') };
        pile.face.map = pile.tex.value; pile.face.needsUpdate = true;
      }
      maxTop = Math.max(2.2, ...piles.map((pile, k) => pile.heights[Math.min(MAX, counts[k])]));
      const s = maxTop + 3;
      sun.position.set(-s * 0.9, s * 1.9, s * 1.1); sun.target.position.set(0, maxTop / 2, 0);
      Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 0.1, far: s * 5 });
      sun.shadow.camera.updateProjectionMatrix();
      needs = true;
    },
    /** when(pile, i) → seconds from now when that bill falls. */
    rain(counts, when) {
      piles.forEach((pile, k) => {
        for (let i = 0; i < MAX; i++) pile.state[i].mode = 'off';
        pile.used = Math.min(MAX, counts[k]);
        for (let i = 0; i < pile.used; i++) Object.assign(pile.state[i], reduced ? { mode: 'rest' } : { mode: 'fall', at: now + when(k, i) });
      });
      needs = true;
    },
    /** Changes the piles live: extra bills leave, missing ones fall. */
    change(counts) {
      piles.forEach((pile, k) => {
        const want = Math.min(MAX, counts[k]);
        for (let i = 0; i < MAX; i++) {
          const s = pile.state[i], on = s.mode === 'fall' || s.mode === 'rest';
          if (i < want && !on) Object.assign(s, reduced ? { mode: 'rest' } : { mode: 'fall', at: now + Math.min(0.5, (i - want + 60) * 0.004) - 0.35 });
          else if (i < want && s.mode === 'fall' && s.at > now) s.at = now - 0.2;
          else if (i >= want && on) Object.assign(s, reduced || s.mode === 'fall' ? { mode: 'off' } : { mode: 'leave', at: now });
        }
        pile.used = MAX;
      });
      needs = true;
    },
    tick(dt) { now += dt; return frame(); },
    /** Where the labels go: under each pile, in pixels. */
    feet() {
      place();
      return piles.map((pile) => {
        const v = new THREE.Vector3(pile.x, 0, 1.5).project(camera);
        return [(v.x * 0.5 + 0.5) * size[0], (-v.y * 0.5 + 0.5) * size[1]];
      });
    },
    photo(w, h, secret) {
      const back = piles.map((pile) => pile.face.map);
      if (secret) for (const pile of piles) pile.face.map = pile.tex.secret;
      const keep = view; view = { x: 0, y: 0 };
      renderer.setPixelRatio(1); renderer.setSize(w, h, false);
      place(w, h);
      renderer.render(scene, camera);
      const feet = piles.map((pile) => { const v = new THREE.Vector3(pile.x, 0, 1.5).project(camera); return [(v.x * 0.5 + 0.5) * w, (-v.y * 0.5 + 0.5) * h]; });
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      c.getContext('2d').drawImage(canvas, 0, 0);
      piles.forEach((pile, k) => { pile.face.map = back[k]; });
      view = keep;
      this.resize(...size);
      return { image: c, feet };
    },
  };
}
