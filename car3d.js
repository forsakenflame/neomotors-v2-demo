/* Neo Motors — 3D-кроссовер (three.js). Своя модель, без логотипов и без сходства с конкретной маркой.
   Рисуется поверх SVG-машины: на первом экране и в примерке плёнки.
   Нет WebGL или библиотека не загрузилась — остаётся SVG из index.html (не удалять).
   Метры; перёд машины смотрит в сторону −x, земля y = 0. */
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const gauss = (x, s) => Math.exp(-(x * x) / (s * s));
const outCubic = (t) => 1 - Math.pow(1 - t, 3);
const inOut = (t) => t * t * (3 - 2 * t);
// плавная кривая через точки [x, y]
const curve = (pts) => (x) => {
  const n = pts.length;
  if (x <= pts[0][0]) return pts[0][1];
  if (x >= pts[n - 1][0]) return pts[n - 1][1];
  let i = 0; while (x > pts[i + 1][0]) i++;
  const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], h = x1 - x0, t = (x - x0) / h;
  const sl = (a, b) => (b[1] - a[1]) / (b[0] - a[0]);
  const m0 = i ? (sl(pts[i - 1], pts[i]) + sl(pts[i], pts[i + 1])) / 2 : sl(pts[0], pts[1]);
  const m1 = i < n - 2 ? (sl(pts[i], pts[i + 1]) + sl(pts[i + 1], pts[i + 2])) / 2 : sl(pts[n - 2], pts[n - 1]);
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * m0 + (3 * t2 - 2 * t3) * y1 + (t3 - t2) * h * m1;
};

const WF = -1.47, WR = 1.46, WY = 0.4, ARCH = 0.455;   // оси колёс, высота оси, радиус арки

/* ---------- кузов: скруглённый ящик, выгнутый по кривым ---------- */
function shell(L, H, W, R, seg, deform) {
  let g = new THREE.BoxGeometry(L, H, W, ...seg);
  const p = g.attributes.position, box = new Float32Array(p.count * 3), v = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    box.set([v.x / L * 2, v.y / H + 0.5, v.z / W * 2], i * 3);
    q.set(clamp(v.x, R - L / 2, L / 2 - R), clamp(v.y, R - H / 2, H / 2 - R), clamp(v.z, R - W / 2, W / 2 - R));
    v.sub(q);
    if (v.lengthSq() > 0) v.setLength(R);
    v.add(q);
    const o = deform(v.x / L * 2, v.y / H + 0.5, v.z / W * 2);
    p.setXYZ(i, o[0], o[1], o[2]);
  }
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  g.setAttribute('box', new THREE.BufferAttribute(box, 3));
  g = mergeVertices(g, 1e-5); g.computeVertexNormals();
  return g;
}
const yBot = curve([[-2.4, 0.37], [-1.95, 0.37], [-1.5, 0.33], [-1, 0.27], [1, 0.27], [1.5, 0.34], [1.95, 0.4], [2.4, 0.45]]);
const yTop = curve([[-2.4, 0.985], [-2.15, 1.03], [-1.7, 1.075], [-1.2, 1.105], [0, 1.11], [1.2, 1.145], [2, 1.18], [2.4, 1.17]]);
const half = curve([[-2.4, 0.83], [-2.1, 0.915], [-1.5, 0.965], [0, 0.945], [1.45, 0.975], [2, 0.945], [2.4, 0.86]]);
const flank = curve([[0, 0.94], [0.16, 0.99], [0.42, 0.955], [0.6, 0.975], [0.76, 1], [0.88, 0.985], [1, 0.93]]);
const nose = curve([[0, 0.1], [0.2, 0.02], [0.42, 0], [0.68, 0.025], [0.88, 0.055], [1, 0.1]]);
const tail = curve([[0, 0.17], [0.25, 0.05], [0.5, 0], [0.78, 0.035], [1, 0.1]]);

function bodyGeo() {
  return shell(4.8, 0.8, 1.94, 0.115, [136, 30, 46], (u, t, r) => {
    let x = u * 2.4; const a = Math.abs(r);
    const wf = smooth(-0.5, -1, u), wr = smooth(0.6, 1, u);
    let top = yTop(x) - 0.05 * r * r * r * r;
    top += 0.022 * gauss(a - 0.78, 0.17) * smooth(-0.35, -0.6, u);            // «крылья» вдоль капота
    top -= 0.012 * gauss(a - 0.42, 0.14) * smooth(-0.4, -0.6, u) * smooth(-1, -0.85, u);
    const y = mix(yBot(x), top, t);
    // выпуклые арки
    const fl = Math.max(gauss(Math.hypot(x - WF, y - WY) - 0.485, 0.15), gauss(Math.hypot(x - WR, y - WY) - 0.485, 0.17)) * smooth(0.98, 0.7, t);
    const z = r * (half(x) * flank(t) + 0.028 * fl);
    x += wf * (0.34 * Math.pow(a, 2.5) + nose(t)) - wr * (0.2 * Math.pow(a, 2.7) + tail(t));
    return [x, y, z];
  });
}
const roof = curve([[-1.2, 1.46], [-0.45, 1.69], [0.1, 1.745], [0.8, 1.74], [1.5, 1.69], [2.3, 1.6]]);
function cabinGeo() {
  return shell(3.4, 0.64, 1.72, 0.085, [100, 28, 42], (u, t, r) => {
    const k = (u + 1) / 2, a = Math.abs(r);
    const x0 = mix(-1.24, -0.44, Math.pow(t, 1.13)), x1 = mix(2.3, 1.98, Math.pow(t, 1.6));
    let x = mix(x0, x1, k);
    const wf = smooth(-0.35, -1, u), wr = smooth(0.45, 1, u);
    const y = mix(yTop(x) - 0.09, roof(x) - 0.05 * r * r, t);
    const z = r * mix(0.885, 0.68, Math.pow(t, 1.4)) * (1 - 0.13 * wr) * (1 - 0.03 * wf);
    x += wf * 0.24 * a * a - wr * 0.2 * a * a;
    return [x, y, z];
  });
}

/* ---------- «раскраска» кузова: красный канал — чёрный пластик/стекло, зелёный — свет, синий — швы ---------- */
function canvasMap(w, h, x0, x1, y0, y1, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'lighter';
  g.setTransform(w / (x1 - x0), 0, 0, -h / (y1 - y0), -x0 * w / (x1 - x0), y1 * h / (y1 - y0));
  g.lineCap = g.lineJoin = 'round';
  draw(g);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace;
  return t;
}
const BLACK = '#f00', LIGHT = '#0f0', SEAM = '#00f';
const poly = (g, pts, fill) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fillStyle = fill; g.fill(); };
const line = (g, d, w = 0.009, c = SEAM) => { g.beginPath(); d(g); g.strokeStyle = c; g.lineWidth = w; g.stroke(); };

const sideMap = () => canvasMap(2048, 512, -2.6, 2.6, 0, 1.3, (g) => {
  g.save(); g.beginPath();
  g.arc(WF, WY, 0.505, 0, 7); g.closePath();
  g.moveTo(WR + 0.505, WY); g.arc(WR, WY, 0.505, 0, 7); g.closePath();
  g.moveTo(-2.6, 0); g.lineTo(-2.6, 0.4); g.lineTo(-1.95, 0.42); g.lineTo(-1, 0.4);
  g.bezierCurveTo(-0.4, 0.42, 0.5, 0.42, 1, 0.41); g.lineTo(1.95, 0.48); g.lineTo(2.6, 0.54); g.lineTo(2.6, 0); g.closePath();
  g.fillStyle = BLACK; g.fill('nonzero'); g.restore();
  line(g, (c) => { c.moveTo(-0.88, 1.25); c.bezierCurveTo(-0.88, 1, -0.91, 0.75, -0.87, 0.42); });
  line(g, (c) => { c.moveTo(0.34, 1.25); c.bezierCurveTo(0.35, 1, 0.33, 0.65, 0.31, 0.42); });
  line(g, (c) => { c.moveTo(1.4, 1.25); c.bezierCurveTo(1.4, 1.08, 1.2, 0.98, 1.03, 0.78); c.bezierCurveTo(0.94, 0.66, 0.91, 0.55, 0.9, 0.42); });
  line(g, (c) => { c.roundRect(0.06, 0.95, 0.21, 0.034, 0.016); }, 0.007);
  line(g, (c) => { c.roundRect(1.05, 0.975, 0.21, 0.034, 0.016); }, 0.007);
  line(g, (c) => { c.roundRect(1.84, 0.95, 0.15, 0.12, 0.03); }, 0.006);
});
// перёд и корма: по горизонтали угол вокруг оси, по вертикали высота
const frontMap = () => canvasMap(1024, 1024, 0, 1.1, 0.15, 1.25, (g) => {
  poly(g, [[0, 0], [1.1, 0], [1.1, 0.4], [0.8, 0.4], [0.5, 0.385], [0, 0.385]], BLACK);
  g.beginPath(); g.roundRect(-0.2, 0.425, 0.6, 0.125, 0.03); g.fillStyle = BLACK; g.fill();
  poly(g, [[0.55, 0.45], [0.69, 0.455], [0.78, 0.66], [0.71, 0.67]], BLACK);
  poly(g, [[0.44, 0.7], [0.86, 0.725], [0.92, 0.815], [0.47, 0.79]], BLACK);
  for (let i = 0; i < 3; i++) { g.beginPath(); g.roundRect(0.515 + i * 0.11, 0.733 + i * 0.008, 0.075, 0.034, 0.01); g.fillStyle = LIGHT; g.fill(); }
  const bar = (c) => { c.moveTo(-0.1, 0.885); c.lineTo(0.6, 0.89); c.quadraticCurveTo(0.85, 0.897, 0.99, 0.925); };
  line(g, bar, 0.058, BLACK); line(g, bar, 0.017, LIGHT);
  line(g, (c) => { c.moveTo(-0.1, 0.945); c.lineTo(0.7, 0.955); c.lineTo(0.95, 0.985); }, 0.008);
});
const rearMap = () => canvasMap(1024, 1024, 0, 1.1, 0.15, 1.25, (g) => {
  poly(g, [[0, 0], [1.1, 0], [1.1, 0.54], [0.6, 0.57], [0.45, 0.52], [0, 0.52]], BLACK);
  const bar = (c) => { c.moveTo(-0.1, 1.005); c.lineTo(0.6, 1.01); c.lineTo(1, 1.02); };
  line(g, bar, 0.075, BLACK); line(g, bar, 0.03, LIGHT);
  line(g, (c) => { c.moveTo(-0.1, 0.63); c.lineTo(0.62, 0.64); c.quadraticCurveTo(0.68, 0.67, 0.67, 0.77); c.lineTo(0.66, 1.25); }, 0.008);
  line(g, (c) => { c.roundRect(-0.3, 0.71, 0.58, 0.15, 0.03); }, 0.007);
});
// боковые стёкла: красный — стекло, синий — стойки между ними
const glassMap = () => canvasMap(2048, 512, -1.4, 2.4, 0.95, 1.9, (g) => {
  g.beginPath(); g.moveTo(-0.96, 1.1);
  g.bezierCurveTo(-0.66, 1.34, -0.36, 1.53, -0.08, 1.605); g.bezierCurveTo(0.4, 1.675, 1, 1.665, 1.5, 1.59);
  g.bezierCurveTo(1.72, 1.55, 1.86, 1.48, 1.95, 1.39); g.quadraticCurveTo(1.99, 1.3, 1.86, 1.265);
  g.lineTo(1.35, 1.195); g.lineTo(0, 1.155); g.lineTo(-0.9, 1.1); g.closePath(); g.fillStyle = BLACK; g.fill();
  line(g, (c) => { c.moveTo(0.36, 0.9); c.lineTo(0.3, 1.8); }, 0.075);
  line(g, (c) => { c.moveTo(1.38, 0.9); c.lineTo(1.27, 1.8); }, 0.05);
  line(g, (c) => { c.moveTo(-0.6, 0.9); c.lineTo(-0.58, 1.8); }, 0.022);
});

/* ---------- материал краски с раскраской в шейдере ---------- */
function paint(uni, kind, maps) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, side: kind === 'body' ? THREE.DoubleSide : THREE.FrontSide });
  m.customProgramCacheKey = () => 'nm-' + kind;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni, maps);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 box; varying vec3 vP, vB, vN0;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vB = box; vN0 = normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vP, vB, vN0;
        uniform vec3 uPaint; uniform float uMatte, uLights;
        uniform sampler2D tA, tF, tR;
        float band(float d){ float w = fwidth(d) + 1e-5; return 1. - smoothstep(-w, w, d); }`)
      .replace('#include <color_fragment>', kind === 'body' ? `
        vec3 n0 = normalize(vN0); float az = abs(vP.z);
        if (az > .52 && min(distance(vP.xy, vec2(${WF}, ${WY})), distance(vP.xy, vec2(${WR}, ${WY}))) < ${ARCH.toFixed(3)}) discard;
        vec3 k = texture2D(tA, vec2((vP.x + 2.6) / 5.2, vP.y / 1.3)).rgb;
        k.b *= smoothstep(.35, .6, abs(n0.z));
        vec3 kf = texture2D(tF, vec2(atan(az, -(vP.x + 1.3)) / 1.1, (vP.y - .15) / 1.1)).rgb;
        vec3 kr = texture2D(tR, vec2(atan(az, vP.x - 1.3) / 1.1, (vP.y - .15) / 1.1)).rgb;
        kf *= 1. - smoothstep(.55, .8, n0.y);
        kr *= 1. - smoothstep(.6, .85, n0.y);
        float inF = step(vP.x, -1.955), inR = step(1.955, vP.x);
        k = mix(k, kf, inF); k = mix(k, kr, inR);
        float up = smoothstep(.6, .8, n0.y);
        float hood = band(abs(az - (.70 + .05 * smoothstep(-2.1, -1.2, vP.x))) - .0045) * step(vP.x, -1.05) * step(-2.13, vP.x) * up;
        k.b = max(k.b, hood);
        k.r = max(k.r, smoothstep(-.35, -.6, n0.y) * step(vP.y, .6));
        if (!gl_FrontFacing) k = vec3(1., 0., 0.);
        float dark = k.r, seam = k.b * (1. - k.r), glow = k.g;
        diffuseColor.rgb = mix(uPaint, vec3(.012, .013, .015), dark);
        diffuseColor.rgb *= 1. - .86 * seam;
        float glossy = inF * step(.42, vP.y) + inR * step(.66, vP.y);
        float kRough = mix(mix(.38, .62, uMatte), mix(.62, .16, min(glossy, 1.)), dark);
        float kMetal = mix(mix(.4, .12, max(uMatte, smoothstep(.15, .7, uPaint.g))), 0., dark);
        float kCoat = mix(1. - uMatte, min(glossy, 1.), dark) * (1. - seam);`
        : `
        vec3 n0 = normalize(vN0);
        vec3 sideK = texture2D(tA, vec2((vP.x + 1.4) / 3.8, (vP.y - .95) / .95)).rgb;
        float az = abs(vB.z), e = 1e-3;
        float isSide = step(1. - e, az), isF = step(vB.x, -1. + e), isR = step(1. - e, vB.x), isT = step(1. - e, vB.y);
        float gS = isSide * sideK.r;
        float gF = isF * band(az - .93) * band(vB.y - .93);
        float gR = isR * band(az - .86) * band(vB.y - .88) * band(.3 - vB.y);
        float gT = isT * band(az - .70) * band(vB.x - .62) * band(-.80 - vB.x);
        float glass = max(max(gS, gF), max(gR, gT));
        float post = gS * sideK.b;
        float rim = isT * band(abs(az - .84) - .006);
        diffuseColor.rgb = mix(uPaint, vec3(.004, .005, .007), glass);
        diffuseColor.rgb *= 1. - .85 * rim * (1. - glass);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.004), post);
        float glow = 0.;
        float kRough = mix(mix(.38, .62, uMatte), mix(.1, .3, post), glass);
        float kMetal = mix(mix(.4, .12, max(uMatte, smoothstep(.15, .7, uPaint.g))), 0., glass);
        float kCoat = mix(1. - uMatte, .55 - .4 * post, glass);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = kRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = kMetal;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += glow * uLights * (vP.x > 0. ? vec3(1.5, .03, .04) : vec3(1.5, 1.6, 1.75));')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat = clamp(kCoat, 0., 1.);');
  };
  return m;
}

/* ---------- колесо ---------- */
function wheelParts() {
  const lathe = (pts, n = 72) => { const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n); g.rotateX(Math.PI / 2); return g; };
  const tyre = lathe([[0.27, -0.12], [0.31, -0.128], [0.35, -0.122], [0.37, -0.1], [0.375, -0.06], [0.375, 0.06], [0.37, 0.1], [0.35, 0.122], [0.31, 0.128], [0.285, 0.122], [0.272, 0.11]]);
  const rim = lathe([[0.268, -0.1], [0.262, -0.02], [0.256, 0.07], [0.258, 0.1], [0.266, 0.116], [0.276, 0.118], [0.282, 0.112], [0.28, 0.1]]);
  const dish = lathe([[0.0, -0.03], [0.262, -0.03]]);
  const disc = lathe([[0.06, -0.012], [0.19, -0.012], [0.19, 0.012], [0.06, 0.012]]);
  // пять двойных спиц
  const sh = new THREE.Shape();
  sh.moveTo(0.05, -0.034); sh.lineTo(0.268, -0.072); sh.lineTo(0.268, -0.03); sh.lineTo(0.125, -0.009);
  sh.lineTo(0.125, 0.009); sh.lineTo(0.268, 0.03); sh.lineTo(0.268, 0.072); sh.lineTo(0.05, 0.034); sh.closePath();
  const spoke = new THREE.ExtrudeGeometry(sh, { depth: 0.018, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.007, bevelSegments: 2 });
  const p = spoke.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + 0.062 + 0.028 * smooth(0.06, 0.27, p.getX(i)));
  spoke.computeVertexNormals();
  const hub = lathe([[0, 0.096], [0.032, 0.096], [0.038, 0.09], [0.06, 0.086], [0.066, 0.06], [0.066, -0.02]], 40);
  const cal = new THREE.RingGeometry(0.135, 0.215, 24, 1, -0.55, 1.1);
  return { tyre, rim, dish, disc, spoke, hub, cal };
}

/* ---------- студийный свет: отражается в лаке ---------- */
function studio(renderer) {
  const s = new THREE.Scene();
  const add = (w, h, c, i, pos) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 0, 0); s.add(m);
  };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(20, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec3 p; void main(){ float y = normalize(p).y;
      vec3 c = mix(vec3(.20,.205,.215), vec3(.10,.105,.115), smoothstep(-.6, -.02, y));
      c = mix(c, vec3(.42,.44,.47), smoothstep(-.01, .10, y));
      c = mix(c, vec3(.62,.64,.67), smoothstep(.2, 1., y));
      gl_FragColor = vec4(c, 1.); }`,
  }));
  s.add(dome);
  add(9, 3.2, '#ffffff', 4.2, [0, 9, 0]);
  add(12, 1.5, '#ffffff', 3.4, [0, 4.6, 9]);
  add(12, 1.5, '#ffffff', 2.4, [0, 4.6, -9]);
  add(1.1, 5, '#f7faff', 1.5, [-10, 4, 6]);
  add(1.1, 5, '#ffffff', 1.1, [10, 4, 6]);
  const pm = new THREE.PMREMGenerator(renderer), t = pm.fromScene(s, 0.015).texture;
  pm.dispose();
  return t;
}
function shadowMap() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  const blob = (x, y, w, h, blur, a) => { g.shadowColor = `rgba(18,22,28,${a})`; g.shadowBlur = blur; g.shadowOffsetX = 2000; g.fillStyle = '#000'; g.beginPath(); g.roundRect(x - 2000, y, w, h, 26); g.fill(); };
  blob(70, 72, 372, 112, 46, 0.5); blob(92, 88, 328, 80, 16, 0.55);
  return new THREE.CanvasTexture(c);
}

let shared;
const parts = () => shared || (shared = { body: bodyGeo(), cabin: cabinGeo(), w: wheelParts(), side: sideMap(), front: frontMap(), rear: rearMap(), glass: glassMap(), shadow: shadowMap() });

/* Создать машину в элементе host. Возвращает управление или бросает ошибку (тогда остаётся SVG). */
export function createCar(host, { color = '#4a4f55', film = 'gloss', yaw = 0.6, onLost } = {}) {
  const P = parts();
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.12;
  const el = renderer.domElement;
  el.className = 'car3d'; el.setAttribute('aria-hidden', 'true');

  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(16, 2, 1, 60);
  scene.environment = studio(renderer);
  const key = new THREE.DirectionalLight(0xffffff, 1.1); key.position.set(-4, 7, 6); scene.add(key);

  const uni = { uPaint: { value: new THREE.Color(color) }, uMatte: { value: film === 'matte' ? 1 : 0 }, uLights: { value: 1 } };
  const dark = new THREE.MeshStandardMaterial({ color: 0x0c0d0f, roughness: 0.85 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x141517, roughness: 0.78, side: THREE.DoubleSide });
  const alloy = new THREE.MeshStandardMaterial({ color: 0xc3c8ce, roughness: 0.24, metalness: 1, side: THREE.DoubleSide });
  const steel = new THREE.MeshStandardMaterial({ color: 0x8d9298, roughness: 0.42, metalness: 1, side: THREE.DoubleSide });
  const teal = new THREE.MeshStandardMaterial({ color: 0x0f8f86, roughness: 0.4, side: THREE.DoubleSide });

  const car = new THREE.Group(); scene.add(car);
  const mBody = paint(uni, 'body', { tA: { value: P.side }, tF: { value: P.front }, tR: { value: P.rear } });
  const mCab = paint(uni, 'cabin', { tA: { value: P.glass } });
  car.add(new THREE.Mesh(P.body, mBody), new THREE.Mesh(P.cabin, mCab));

  // тёмные ниши колёс и днище
  const floor = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.62, 1.06), dark); floor.position.set(0, 0.64, 0); car.add(floor);
  const niche = new THREE.MeshBasicMaterial({ color: 0x060708, side: THREE.DoubleSide });
  for (const x of [WF, WR]) {
    const g = new THREE.CylinderGeometry(ARCH + 0.004, ARCH + 0.004, 1.87, 48, 1, true, Math.PI / 2 - 0.3, Math.PI + 0.6);
    g.rotateX(Math.PI / 2);
    const c = new THREE.Mesh(g, niche); c.position.set(x, WY, 0); car.add(c);
  }
  // зеркала
  const mirror = new THREE.SphereGeometry(1, 28, 20);
  { const p = mirror.attributes.position; for (let i = 0; i < p.count; i++) { const f = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e); p.setXYZ(i, f(p.getX(i), 0.75) * 0.085, f(p.getY(i), 0.7) * 0.062, f(p.getZ(i), 0.7) * 0.105); } mirror.computeVertexNormals(); }
  const mPaint = new THREE.MeshPhysicalMaterial({ roughness: 0.38, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.03 });
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(mirror, mPaint); m.position.set(-0.68, 1.24, s * 0.965); m.rotation.y = s * 0.16; car.add(m);
    const a = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.022, 0.17), dark); a.position.set(-0.68, 1.175, s * 0.9); a.rotation.x = s * -0.25; car.add(a);
  }
  // рейлинги и козырёк над задним стеклом
  for (const s of [-1, 1]) {
    const pts = []; for (let i = 0; i <= 14; i++) { const x = mix(-0.2, 1.72, i / 14); pts.push(new THREE.Vector3(x, roof(x) - 0.045 + 0.04 * Math.min(1, Math.sin(i / 14 * Math.PI) * 5), s * 0.6)); }
    car.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.013, 10), alloy));
  }
  // колёса
  const spins = [], steers = [];
  for (const x of [WF, WR]) for (const s of [-1, 1]) {
    const st = new THREE.Group(), sp = new THREE.Group(); st.position.set(x, WY, s * 0.845);
    st.scale.set(WY / 0.375, WY / 0.375, s * 1.02);
    sp.add(new THREE.Mesh(P.w.tyre, rubber), new THREE.Mesh(P.w.rim, alloy), new THREE.Mesh(P.w.dish, new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.9, side: THREE.DoubleSide })), new THREE.Mesh(P.w.disc, steel), new THREE.Mesh(P.w.hub, alloy));
    for (let i = 0; i < 5; i++) { const k = new THREE.Mesh(P.w.spoke, alloy); k.rotation.z = i * Math.PI * 0.4 + 0.3; sp.add(k); }
    const cal = new THREE.Mesh(P.w.cal, teal); cal.position.z = 0.03; st.add(sp, cal);
    car.add(st); spins.push(sp); if (x === WF) steers.push(st);
  }
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(6.3, 3.15), new THREE.MeshBasicMaterial({ map: P.shadow, transparent: true, depthWrite: false, toneMapped: false }));
  sh.rotation.x = -Math.PI / 2; sh.position.y = 0.002; car.add(sh);

  /* состояние и кадры: рисуем только когда что-то меняется */
  let cur = 0, aim = yaw, spin = 0, anim = null, raf = 0, last = 0, dead = false, drag = null, vel = 0;
  const from = new THREE.Color(), to = new THREE.Color(color); let mTo = uni.uMatte.value, mFrom = mTo, cT = 1, cT0 = 0;
  const syncMirror = () => { mPaint.color.copy(uni.uPaint.value); const m = uni.uMatte.value; mPaint.roughness = mix(0.38, 0.62, m); mPaint.metalness = mix(0.4, 0.12, Math.max(m, smooth(0.15, 0.7, uni.uPaint.value.g))); mPaint.clearcoat = 1 - m; };
  let leanK = 0, leanS = 0; // уезд вслед за прокруткой (телефон): добавляется поверх остальных движений
  const draw = () => {
    car.rotation.y = cur * (1 - leanK);
    for (const s of spins) s.rotation.z = spin + leanS;
    renderer.render(scene, cam);
  };
  const size = () => {
    const w = el.clientWidth, h = el.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    // по ширине в кадр всегда помещается 6,2 м
    const D = 17; cam.fov = 2 * Math.atan(6.2 / 2 / D / cam.aspect) * 180 / Math.PI;
    cam.position.set(0, 2.55, D); cam.lookAt(0, 0.8, 0); cam.updateProjectionMatrix();
    draw();
  };
  const tick = (now) => {
    raf = 0; if (dead) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    let busy = false;
    if (anim) { const t = clamp((now - anim.t0) / anim.ms); anim.step(t); if (t < 1) busy = true; else anim = null; }
    if (!drag && Math.abs(vel) > 0.02) { cur += vel * dt; vel *= Math.exp(-4 * dt); busy = true; }
    if (cT < 1) { cT = clamp((now - cT0) / 450); const k = inOut(cT); uni.uPaint.value.lerpColors(from, to, k); uni.uMatte.value = mix(mFrom, mTo, k); syncMirror(); busy = true; }
    draw();
    if (busy) wake();
  };
  const wake = () => { if (!raf && !dead) { raf = requestAnimationFrame(tick); } };
  const run = (ms, step) => { vel = 0; last = performance.now(); anim = { t0: last, ms, step }; wake(); };

  /* покрутить мышью или пальцем (вертикальная прокрутка страницы не ломается) */
  host.addEventListener('pointerdown', (e) => { if (e.button || dead) return; drag = { x: e.clientX, t: e.timeStamp }; anim = null; vel = 0; host.setPointerCapture(e.pointerId); host.classList.add('is-drag'); });
  host.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const d = (e.clientX - drag.x) * 0.0095, dt = Math.max(8, e.timeStamp - drag.t) / 1000;
    cur += d; vel = mix(vel, clamp(d / dt, -5, 5), 0.5); drag = { x: e.clientX, t: e.timeStamp }; wake();
  });
  const up = (e) => { if (!drag) return; if (e.timeStamp - drag.t > 80) vel = 0; drag = null; host.classList.remove('is-drag'); last = performance.now(); wake(); };
  host.addEventListener('pointerup', up); host.addEventListener('pointercancel', up);

  const stop = () => { if (dead) return; dead = true; ro.disconnect(); host.classList.remove('is-3d'); el.remove(); renderer.dispose(); if (onLost) onLost(); };
  el.addEventListener('webglcontextlost', (e) => { e.preventDefault(); stop(); });
  host.appendChild(el);
  const ro = new ResizeObserver(size); ro.observe(el);
  syncMirror(); size();
  if (renderer.getContext().isContextLost()) { stop(); throw new Error('webgl'); }
  host.classList.add('is-3d');

  return {
    el,
    face(a = aim) { cur = a; anim = null; draw(); },
    // приезжает боком и у остановки поворачивается к зрителю
    driveIn(ms = 1900, metres = 13) {
      cur = 0;
      run(ms + 500, (t) => {
        const s = t * (ms + 500), d = outCubic(clamp(s / ms));
        spin = (1 - d) * metres / WY;
        const k = inOut(clamp((s - ms * 0.3) / (ms * 0.7 + 500)));
        cur = aim * k;
        const w = Math.sin(Math.PI * k) * 0.3; steers.forEach((g) => { g.rotation.y = w; });
      });
    },
    driveOut(ms = 1500, metres = 16) {
      const c0 = Math.atan2(Math.sin(cur), Math.cos(cur)), s0 = spin;
      run(ms, (t) => { cur = c0 * (1 - inOut(clamp(t / 0.55))); spin = s0 + t * t * t * metres / WY; });
    },
    // k — насколько машина повернулась боком (0…1), metres — сколько проехала; без своей анимации, кадр в кадр с прокруткой
    follow(k, metres) { cur = Math.atan2(Math.sin(cur), Math.cos(cur)); leanK = k; leanS = metres / WY; if (!raf && !dead) draw(); },
    turnTo(a = aim, ms = 1400) { const c0 = cur; run(ms, (t) => { cur = mix(c0, a, inOut(t)); }); },
    paint(hex, f, instant) {
      from.copy(uni.uPaint.value); mFrom = uni.uMatte.value; to.set(hex); mTo = f === 'matte' ? 1 : 0; cT = 0;
      if (instant) { cT = 1; uni.uPaint.value.copy(to); uni.uMatte.value = mTo; syncMirror(); draw(); } else { last = cT0 = performance.now(); wake(); }
    },
  };
}
