import * as THREE from './lib/three.module.js';
import * as T from './toon.js';
import * as P from './paint.js';
import { SHOTS, TOTAL, shotAt, camAt, dofAt, LIGHTS, lightFor, actorsAt, worldAt, fxAt } from './story.js';

const QS = new URLSearchParams(location.search), W = +QS.get('w') || 1080, H = +QS.get('h') || 1920, SC = W / 1080;
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, W / H, 0.08, 1500);
const rx = (a) => a * Math.PI / 180;

// ---------- materials ----------
const grad = (() => { const d = new Uint8Array([90, 90, 90, 255, 255, 255, 255, 255]); const t = new THREE.DataTexture(d, 2, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const toon = (opts) => new THREE.MeshToonMaterial({ gradientMap: grad, ...opts });
const texM = (c, rx_ = 1, ry_ = 1, color = '#ffffff') => toon({ map: P.tex(c, rx_, ry_), color });
const M = {
  plank: texM(P.planks(1), 1, 6), beam: texM(P.beam(2), 1, 2), beamDark: texM(P.beam(3, [28, 36, 30]), 1, 2),
  rot: texM(P.rotten(4), 1, 1), rotB: texM(P.rotten(14), 1, 1),
  stone: texM(P.stone(4), 1, 1), stoneMoss: texM(P.mossy(P.stone(4), 5, 1.2), 1, 1),
  grass: texM(P.grass(6), 40, 40), dirt: texM(P.dirt(7), 6, 30), plaster: texM(P.plaster(8), 1, 1), plaster2: texM(P.plaster(18, 28), 1, 1),
  roof: texM(P.roof(9), 2, 2), marble: texM(P.marble(10), 1, 1), marbleTop: toon({ color: '#ece2cf' }),
  trunk: toon({ color: '#6a4a32' }), cypress: toon({ color: '#3f6b36' }), pine: toon({ color: '#5c8a3c' }), bush: toon({ color: '#6c9a42' }),
  hill: toon({ color: '#7aa64c' }), hillFar: toon({ color: '#86ad60' }), mount: toon({ color: '#8fa7b8' }), snow: toon({ color: '#f4f6fa' }),
  iron: toon({ color: '#5c5a57' }), bronze: toon({ color: '#b08a4a' }), wood: toon({ color: '#7a5434' }), door: toon({ color: '#5a3a24' }),
  window: toon({ color: '#2b2430' }), red: toon({ color: '#b8282b' }),
};
M.banner = new THREE.MeshToonMaterial({ gradientMap: grad, map: P.tex(P.banner()), alphaTest: 0.5, side: THREE.DoubleSide });
// helmet
const helmetIn = P.tex(P.helmetInside()); helmetIn.wrapS = helmetIn.wrapT = THREE.ClampToEdgeWrapping;
M.helmIn = new THREE.MeshToonMaterial({ gradientMap: grad, map: helmetIn, side: THREE.BackSide });
M.helmOut = toon({ color: '#8f8a7e' });

// ---------- ink / normal-depth contract ----------
const NOINK = 'noink'; // userData flag: never outlined (cards, fx, water handled specially)
const ndMat = new THREE.ShaderMaterial({
  vertexShader: `varying vec3 vN; varying float vD; void main(){ vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.); vD = -mv.z; gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `varying vec3 vN; varying float vD; void main(){ vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n; gl_FragColor = vec4(n*.5+.5, vD); }`,
  side: THREE.DoubleSide,
});
const cardNd = (map) => new THREE.ShaderMaterial({
  uniforms: { map: { value: map } },
  vertexShader: `varying vec2 vUv; varying float vD; void main(){ vUv=uv; vec4 mv = modelViewMatrix*vec4(position,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying float vD; void main(){ if(texture2D(map,vUv).a<.5) discard; gl_FragColor=vec4(0.,0.,0.,vD); }`,
  side: THREE.DoubleSide,
});
const waterNd = new THREE.ShaderMaterial({
  vertexShader: `varying float vD; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `varying float vD; void main(){ gl_FragColor=vec4(.5,1.,.5,vD); }`,
});

// ---------- helpers ----------
const add = (geo, mat, x = 0, y = 0, z = 0, parent = scene, opts = {}) => {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = opts.cast ?? true; m.receiveShadow = true; parent.add(m); return m;
};
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const uvScale = (geo, su, sv) => { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return geo; };
/** box with world-scaled UVs per face (texel density 1 tile per `t` metres) */
const tbox = (w, h, d, t = 2) => {
  const g = box(w, h, d), uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / t, uv.getY(i) * dims[f][1] / t); }
  return g;
};

// ---------- sky ----------
const skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, sunCol: { value: new THREE.Color() }, sunSize: { value: 0 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), new THREE.ShaderMaterial({
  uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform vec3 top, hor, sunDir, sunCol; uniform float sunSize; varying vec3 vP;
    void main(){ float h = clamp(vP.y,0.,1.); vec3 c = mix(hor, top, pow(h, .55)); if(vP.y<0.) c = hor;
      float s = dot(normalize(vP), normalize(sunDir)); c += sunCol * (smoothstep(1.-sunSize, 1.-sunSize*.6, s) + .35*pow(max(s,0.), 24.)*step(.001,sunSize));
      vec3 dd = normalize(vP); vec2 gc = vec2(atan(dd.z,dd.x)*150., dd.y*150.); vec2 gg = floor(gc); float hh = fract(sin(dot(gg, vec2(12.9898,78.233)))*43758.5453); float rr = length(fract(gc)-.5); c += vec3(smoothstep(.3,.07,rr)*step(.985,hh)*(.55+.45*fract(hh*91.7))*step(.1,dd.y)) * (1.-smoothstep(.12,.4,dot(top,vec3(.333)))) * .95;
      gl_FragColor = vec4(c,1.); }`,
}));
sky.userData.sky = true; scene.add(sky);

// ---------- lights ----------
const hemi = new THREE.HemisphereLight('#ffffff', '#ffffff', 1); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffffff', 2); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 2;
scene.add(sun); scene.add(sun.target);
scene.fog = new THREE.Fog('#ffffff', 40, 600);

// ---------- world ----------
// "Ketukan Jam Tiga Pagi": a village house at night (exterior + interior), a bedroom set, a graveyard, a pos ronda.
// All sets share one ground plane and sit far apart; cameras only ever see one at a time.
const DECK = 6, PF = DECK + 0.2; // ground level, porch / house floor level
const world = new THREE.Group(); scene.add(world);
const waterU = { t: { value: 0 }, deep: { value: new THREE.Color() }, shal: { value: new THREE.Color() }, glint: { value: new THREE.Color() } };
const helmet = new THREE.Group(); scene.add(helmet); helmet.visible = false; // unused in this story (kept for the engine contract)
const cm = (c) => toon({ color: c });
Object.assign(M, {
  wall: cm('#eadcba'), wallLow: cm('#7fbf9a'), wallIn: cm('#f3e6c8'), floorW: texM(P.planks(21), 2, 2), porch: texM(P.planks(22), 1.5, 1.5),
  roofT: texM(P.roof(23), 3, 3), doorM: cm('#7a4a2c'), doorPanel: cm('#8c5a36'), frame: cm('#5b3d24'), brass: cm('#e2b84a'), mat: cm('#b2503a'),
  bedF: cm('#8a5a34'), mattress: cm('#f1e6d6'), pillow: cm('#fbf6ee'), blanket: cm('#3f86c6'), blanketB: cm('#2f6aa6'), skinM: cm('#d9a27a'), sleeve: cm('#4f8fd0'),
  teko: cm('#d96b3c'), plate: cm('#f7f1e4'), rice: cm('#fffdf5'), basin: cm('#d8503a'), basinW: cm('#6fc1ee'), sandal: cm('#2fc06a'), sandalS: cm('#1b8f4a'),
  tomb: cm('#cfcabd'), tombD: cm('#9d988b'), earth: cm('#6e4b33'), leafG: cm('#4f9a45'), leafD: cm('#3a7a38'), trunkB: cm('#7a5a3c'), fenceB: cm('#c9a45a'),
  white: cm('#fbfbf7'), lamp: new THREE.MeshBasicMaterial({ color: '#ffd37a', fog: true }), pane: new THREE.MeshBasicMaterial({ color: '#2a3a66', fog: true }),
  clothW: cm('#eef0f3'), flower: cm('#fff7e6'), flowerP: cm('#ef8fa6'), woodL: cm('#a8794a'), nightRoof: cm('#8a4b3a'),
});
const bx = (w, h, d, m, x, y, z, p = world, t = 2) => add(tbox(w, h, d, t), m, x, y, z, p);

// ground (grass) + dirt paths
const groundMat = M.grass.clone(); groundMat.map = M.grass.map.clone(); groundMat.map.repeat.set(36, 36); groundMat.map.needsUpdate = true;
const ground = add(new THREE.PlaneGeometry(700, 700), groundMat, 0, DECK - 0.02, 0, world, { cast: false }); ground.rotation.x = -Math.PI / 2;
const dirtPlane = (w, d, x, z) => { const m = add(new THREE.PlaneGeometry(w, d), M.dirt, x, DECK + 0.01, z, world, { cast: false }); m.rotation.x = -Math.PI / 2; return m; };
dirtPlane(2.8, 26, 0, 13); dirtPlane(60, 3.2, 0, 24);

// ===== HOUSE (porch faces +z, front wall at z=-4) =====
const HOUSE = new THREE.Group(); HOUSE.position.set(0, DECK, 0); world.add(HOUSE);
const hb = (w, h, d, m, x, y, z, t = 2) => bx(w, h, d, m, x, y, z, HOUSE, t);
hb(9.6, 0.2, 8.4, M.floorW, 0, 0.1, -8.2); hb(10.4, 0.2, 3.2, M.porch, 0, 0.1, -2.5); hb(2.4, 0.1, 0.8, M.porch, 0, 0.05, -0.55);
// front wall with a door opening and two window openings
for (const s of [-1, 1]) hb(4.25, 1.0, 0.3, M.wallLow, s * 2.675, 0.7, -4);
hb(9.6, 1.1, 0.3, M.wall, 0, 2.85, -4);
for (const [x, w] of [[-4.0, 1.6], [-1.225, 1.35], [1.225, 1.35], [4.0, 1.6]]) hb(w, 1.1, 0.3, M.wall, x, 1.75, -4);
hb(0.12, 2.1, 0.34, M.frame, -0.6, 1.25, -4); hb(0.12, 2.1, 0.34, M.frame, 0.6, 1.25, -4); hb(1.32, 0.12, 0.34, M.frame, 0, 2.34, -4);
for (const wx of [-2.55, 2.55]) { hb(1.5, 0.1, 0.4, M.frame, wx, 1.17, -3.95); hb(1.5, 0.1, 0.4, M.frame, wx, 2.33, -3.95); hb(0.1, 1.2, 0.4, M.frame, wx - 0.7, 1.75, -3.95); hb(0.1, 1.2, 0.4, M.frame, wx + 0.7, 1.75, -3.95); }
// shutters (open outward) + curtain
for (const [wx, s] of [[-2.55, -1], [2.55, 1]]) { const sg = new THREE.Group(); sg.position.set(wx + s * 0.72, 1.75, -3.85); sg.rotation.y = s * 1.1; HOUSE.add(sg); bx(0.65, 1.15, 0.06, M.woodL, s * 0.32, 0, 0.05, sg); }
hb(0.32, 1.1, 0.05, cm('#c94b4b'), -3.02, 1.75, -4.1); hb(0.32, 1.1, 0.05, cm('#c94b4b'), -2.08, 1.75, -4.1);
// side + back walls, ceiling, roof
hb(0.3, 3.4, 8.3, M.wallIn, -4.8, 1.7, -8.2); hb(0.3, 3.4, 8.3, M.wallIn, 4.8, 1.7, -8.2); hb(9.9, 3.4, 0.3, M.wallIn, 0, 1.7, -12.2); hb(9.9, 0.2, 8.6, M.wallIn, 0, 3.4, -8.2);
for (const s of [-1, 1]) { const r = hb(11.2, 0.22, 5.1, M.roofT, 0, 4.35, -8.2 + s * 2.2, 3); r.rotation.x = -s * Math.atan2(1.95, 4.3); r.position.z = -8.2 + s * 2.2; }
hb(11.2, 0.28, 0.3, M.nightRoof, 0, 5.28, -8.2); hb(10.2, 1.6, 0.3, M.wall, 0, 4.2, -12.2);
// porch roof overhang on two posts
const pr = hb(11, 0.2, 3.4, M.roofT, 0, 3.55, -2.4, 3); pr.rotation.x = 0.1;
for (const s of [-1, 1]) hb(0.2, 3.4, 0.2, M.frame, s * 4.9, 1.8, -0.9);
// door (pivot at left hinge, swings inward)
const doorG = new THREE.Group(); doorG.position.set(-0.55, 0.2, -3.98); HOUSE.add(doorG);
bx(1.1, 2.1, 0.1, M.doorM, 0.55, 1.05, 0, doorG); bx(0.82, 0.8, 0.04, M.doorPanel, 0.55, 1.5, 0.06, doorG); bx(0.82, 0.8, 0.04, M.doorPanel, 0.55, 0.55, 0.06, doorG);
const knobG = new THREE.Group(); knobG.position.set(0.96, 1.05, 0.1); doorG.add(knobG);
add(new THREE.SphereGeometry(0.075, 14, 10), M.brass, 0, 0, 0.04, knobG); add(new THREE.CylinderGeometry(0.025, 0.025, 0.1, 8), M.brass, 0, 0, 0.0, knobG).rotation.x = Math.PI / 2;
// bell tied to the handle (swings)
const bellG = new THREE.Group(); bellG.position.set(0, -0.02, 0.1); knobG.add(bellG);
add(new THREE.CylinderGeometry(0.004, 0.004, 0.14, 6), cm('#222'), 0, -0.07, 0.0, bellG);
add(new THREE.SphereGeometry(0.075, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), M.brass, 0, -0.2, 0.0, bellG).scale.set(1, 1.1, 1);
add(new THREE.SphereGeometry(0.02, 8, 6), cm('#7a5a1a'), 0, -0.275, 0, bellG);
// doormat, basin, sandal
bx(1.3, 0.03, 0.8, M.mat, 0, 0.215, -3.35, HOUSE);
const basinG = new THREE.Group(); basinG.position.set(0, 0.2, -2.55); HOUSE.add(basinG);
add(new THREE.CylinderGeometry(0.46, 0.38, 0.26, 20), M.basin, 0, 0.13, 0, basinG); add(new THREE.CylinderGeometry(0.4, 0.4, 0.02, 20), M.basinW, 0, 0.23, 0, basinG);
const sandalMesh = () => { const g = new THREE.Group(); const sole = add(new THREE.CylinderGeometry(0.1, 0.09, 0.035, 18), M.sandal, 0, 0, 0, g); sole.scale.set(1, 1, 2.5);
  add(new THREE.CylinderGeometry(0.1, 0.09, 0.012, 18), M.sandalS, 0, -0.022, 0, g).scale.set(1, 1, 2.5);
  const strap = add(new THREE.TorusGeometry(0.075, 0.016, 8, 14, Math.PI), M.sandalS, 0, 0.018, -0.05, g); strap.rotation.set(Math.PI / 2 - 0.35, 0, 0); strap.scale.set(1, 1.3, 1);
  add(new THREE.SphereGeometry(0.02, 8, 6), M.sandalS, 0, 0.02, -0.12, g); return g; };
const sandalMat = sandalMesh(); sandalMat.position.set(-0.28, 0.255, -3.35); sandalMat.rotation.y = 0.35; HOUSE.add(sandalMat);
const sandalHeld = sandalMesh(); scene.add(sandalHeld); sandalHeld.visible = false;
{ const hnd = add(new THREE.SphereGeometry(0.12, 16, 12), M.white, 0.0, -0.09, 0.13, sandalHeld); hnd.scale.set(1, 0.7, 1.15);
  const slv = add(new THREE.CylinderGeometry(0.12, 0.2, 1.4, 14), M.clothW, 0.0, -0.1, 0.9, sandalHeld); slv.rotation.x = Math.PI / 2 - 0.05; }
const handG = new THREE.Group(); scene.add(handG); handG.visible = false;
{ add(new THREE.SphereGeometry(0.075, 14, 10), M.skinM, 0, 0, 0, handG).scale.set(1, 0.9, 1.1); const arm = add(new THREE.CylinderGeometry(0.04, 0.06, 1.0, 12), M.sleeve, 0.05, -0.16, -0.55, handG); arm.rotation.x = Math.PI / 2 - 0.15;
  for (let i = 0; i < 3; i++) add(new THREE.SphereGeometry(0.03, 8, 6), M.skinM, -0.05 + i * 0.05, 0.04, 0.06, handG); }
const puddle = add(new THREE.CircleGeometry(1, 28), M.basinW, 0, 0.22, -2.4, HOUSE, { cast: false }); puddle.rotation.x = -Math.PI / 2; puddle.visible = false;
add(new THREE.SphereGeometry(0.075, 14, 10), M.brass, 0.96, 1.05, -0.1, doorG);
const sandalGrave = sandalMesh(); scene.add(sandalGrave); sandalGrave.visible = false;
// interior: lamp + bits
const lampIn = add(new THREE.SphereGeometry(0.18, 12, 10), M.lamp, 1.8, 2.5, -8.5, HOUSE, { cast: false });
bx(0.04, 0.9, 0.04, M.frame, 1.8, 2.95, -8.5, HOUSE);
bx(1.5, 0.7, 0.9, M.woodL, -3.2, 0.55, -11.2, HOUSE); bx(1.0, 1.3, 0.5, M.bedF, 3.6, 0.85, -11.5, HOUSE);
// porch lantern
const lantern = new THREE.Group(); lantern.position.set(3.7, 2.55, -1.0); HOUSE.add(lantern);
bx(0.04, 0.8, 0.04, M.frame, 0, 0.5, 0, lantern); add(new THREE.SphereGeometry(0.17, 14, 10), M.lamp, 0, 0, 0, lantern, { cast: false });
bx(0.34, 0.06, 0.34, M.frame, 0, 0.19, 0, lantern); bx(0.34, 0.06, 0.34, M.frame, 0, -0.19, 0, lantern);
// point lights: porch lantern, house interior, bedroom, rt hut
const mkLamp = (x, y, z, col = '#ffc873') => { const l = new THREE.PointLight(col, 0, 16, 1.4); l.position.set(x, y, z); scene.add(l); return l; };
const lampPorch = mkLamp(3.2, DECK + 2.2, -1.2), lampHouse = mkLamp(1.2, DECK + 2.4, -7.5), lampBed = mkLamp(40.6, DECK + 2.3, 0.2), lampRT = mkLamp(-88, DECK + 2.8, 2.5, '#ffb866');

// ===== village: neighbours, trees, fence, lamp post =====
const nbHouse = (x, z, w, d, h, rot, m = M.wall) => { const g = new THREE.Group(); g.position.set(x, DECK, z); g.rotation.y = rot; world.add(g);
  add(tbox(w, h, d, 2), m, 0, h / 2, 0, g); const rf = add(new THREE.ConeGeometry(Math.hypot(w, d) / 2 + 0.5, 1.8, 4), M.nightRoof, 0, h + 0.9, 0, g); rf.rotation.y = Math.PI / 4; rf.scale.set(w / Math.hypot(w, d) * 1.414, 1, d / Math.hypot(w, d) * 1.414);
  add(box(0.9, 1.7, 0.1), M.doorM, 0, 0.85, d / 2 + 0.03, g, { cast: false }); add(box(0.7, 0.6, 0.1), M.lamp, w * 0.28, h * 0.6, d / 2 + 0.03, g, { cast: false }); return g; };
nbHouse(-22, 4, 5, 4.5, 3.2, 0.4); nbHouse(-31, -10, 5.5, 5, 3.4, -0.2, M.wallLow); nbHouse(24, 8, 5, 4.5, 3.1, -0.5); nbHouse(33, -12, 5, 5, 3.3, 0.2, M.wallLow); nbHouse(-45, 18, 5, 4.5, 3.2, 0.3); nbHouse(46, 20, 5, 4.5, 3.2, -0.3);
const coconut = (x, z, h = 8) => { const g = new THREE.Group(); g.position.set(x, DECK, z); world.add(g); const t = add(new THREE.CylinderGeometry(0.18, 0.28, h, 8), M.trunkB, 0, h / 2, 0, g); t.rotation.z = 0.12;
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, l = add(new THREE.ConeGeometry(0.35, 3.4, 5), i % 2 ? M.leafG : M.leafD, Math.cos(a) * 1.5 + 0.5, h + 0.1, Math.sin(a) * 1.5, g); l.rotation.set(Math.sin(a) * 1.25, 0, -Math.cos(a) * 1.25 + 0.0); l.scale.set(1, 1, 0.35); } return g; };
const bananaT = (x, z) => { const g = new THREE.Group(); g.position.set(x, DECK, z); world.add(g); add(new THREE.CylinderGeometry(0.12, 0.18, 2.6, 8), M.leafG, 0, 1.3, 0, g);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, l = add(new THREE.ConeGeometry(0.45, 2.6, 4), M.leafG, Math.cos(a) * 0.9, 2.6, Math.sin(a) * 0.9, g); l.rotation.set(Math.sin(a) * 1.15, 0, -Math.cos(a) * 1.15); l.scale.set(1, 1, 0.25); } };
{ const r = P.rng(5); [[-8, 3], [9, 2], [-14, -8], [15, -9], [-6, -17], [10, -18], [-26, 14], [27, 16], [-17, 20]].forEach(([x, z], i) => (i % 3 ? bananaT : coconut)(x, z, 7 + r() * 3));
  for (let i = 0; i < 18; i++) coconut(-60 + r() * 120, 40 + r() * 60, 7 + r() * 4); for (let i = 0; i < 14; i++) bananaT(-60 + r() * 120, -30 - r() * 50); }
for (let x = -13; x <= 13; x += 1.3) { if (Math.abs(x) < 1.6) continue; bx(0.08, 1.1, 0.08, M.fenceB, x, DECK + 0.55, 6.5, world, 1); }
for (const y of [0.35, 0.8]) { bx(11.8, 0.07, 0.06, M.fenceB, -7.4, DECK + y, 6.5, world, 1); bx(11.8, 0.07, 0.06, M.fenceB, 7.4, DECK + y, 6.5, world, 1); }
const post = new THREE.Group(); post.position.set(-5.5, DECK, 9); world.add(post); bx(0.14, 4.6, 0.14, M.frame, 0, 2.3, 0, post); bx(0.5, 0.1, 0.5, M.frame, 0, 4.65, 0, post); add(new THREE.SphereGeometry(0.2, 12, 8), M.lamp, 0, 4.45, 0, post, { cast: false });
// moon
const moon = new THREE.Mesh(new THREE.SphereGeometry(46, 24, 16), new THREE.MeshBasicMaterial({ color: '#fff4d2', fog: false })); moon.userData.ndSkip = true; moon.renderOrder = -1; scene.add(moon);
const moonHalo = new THREE.Mesh(new THREE.SphereGeometry(78, 24, 16), new THREE.MeshBasicMaterial({ color: '#cfe0ff', fog: false, transparent: true, opacity: 0.16, depthWrite: false })); moonHalo.userData.ndSkip = true; moonHalo.renderOrder = -2; scene.add(moonHalo);

// ===== BEDROOM set at (40, ., 0) =====
const BED = new THREE.Group(); BED.position.set(40, DECK, 0); world.add(BED);
const bb = (w, h, d, m, x, y, z, t = 2) => bx(w, h, d, m, x, y, z, BED, t);
bb(5.8, 0.2, 6.4, M.floorW, 0, 0.1, -0.4); bb(5.8, 3.2, 0.25, M.wallIn, 0, 1.7, -3.5); bb(0.25, 3.2, 6.4, M.wallIn, -2.9, 1.7, -0.4); bb(0.25, 3.2, 6.4, M.wallIn, 2.9, 1.7, -0.4); bb(6.2, 0.2, 6.6, M.wallIn, 0, 3.3, -0.4);
bb(5.8, 0.9, 0.25, M.wallLow, 0, 0.65, -3.5); // wainscot
// window in the back wall (opening drawn by frame + night pane)
bb(1.4, 0.1, 0.3, M.frame, -1.2, 1.5, -3.4); bb(1.4, 0.1, 0.3, M.frame, -1.2, 2.55, -3.4); bb(0.1, 1.1, 0.3, M.frame, -1.9, 2.0, -3.4); bb(0.1, 1.1, 0.3, M.frame, -0.5, 2.0, -3.4); bb(0.05, 1.1, 0.3, M.frame, -1.2, 2.0, -3.4);
const skyC = document.createElement('canvas'); skyC.width = 256; skyC.height = 210; { const g = skyC.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 210); gr.addColorStop(0, '#0b1433'); gr.addColorStop(1, '#2a3f7a'); g.fillStyle = gr; g.fillRect(0, 0, 256, 210);
  g.fillStyle = '#fff'; for (let i = 0; i < 26; i++) { g.globalAlpha = 0.5 + 0.5 * ((i * 37) % 10) / 10; g.beginPath(); g.arc((i * 97) % 256, (i * 53) % 130, 1.3 + (i % 3) * 0.5, 0, 7); g.fill(); } g.globalAlpha = 1;
  g.fillStyle = '#fff4d2'; g.beginPath(); g.arc(178, 52, 24, 0, 7); g.fill(); g.fillStyle = 'rgba(207,224,255,.18)'; g.beginPath(); g.arc(178, 52, 44, 0, 7); g.fill();
  g.fillStyle = '#0a1226'; g.beginPath(); g.moveTo(0, 210); g.lineTo(0, 160); g.quadraticCurveTo(60, 120, 120, 165); g.quadraticCurveTo(190, 130, 256, 170); g.lineTo(256, 210); g.fill();
  g.fillStyle = '#060b1a'; g.fillRect(36, 120, 5, 90); for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(38, 122); g.quadraticCurveTo(38 + Math.cos(i) * 40, 100 + i * 4, 38 + Math.cos(i) * 56, 130 + i * 6); g.lineWidth = 4; g.strokeStyle = '#060b1a'; g.stroke(); } }
const skyTex = new THREE.CanvasTexture(skyC); skyTex.colorSpace = THREE.SRGBColorSpace;
const bedPane = add(new THREE.PlaneGeometry(1.3, 1.05), new THREE.MeshBasicMaterial({ map: skyTex, fog: false }), -1.2, 2.0, -3.355, BED, { cast: false });
bb(0.9, 1.0, 0.04, cm('#c94b4b'), -2.35, 2.0, -3.3);
// bed: head to the left wall
bb(2.5, 0.4, 1.35, M.bedF, -1.5, 0.4, -2.55); bb(2.4, 0.22, 1.25, M.mattress, -1.5, 0.71, -2.55); bb(0.45, 0.14, 0.9, M.pillow, -2.55, 0.9, -2.55); bb(0.12, 1.1, 1.4, M.bedF, -2.78, 0.95, -2.55);
const blanketG = new THREE.Group(); blanketG.position.set(-1.35, 0.82, -2.3); BED.add(blanketG);
const blanket = add(tbox(1.9, 1, 1.36, 2), M.blanket, 0, 0.5, 0, blanketG); const blanketTop = add(tbox(1.9, 0.12, 1.36, 2), M.blanketB, 0, 1, 0, blanketG);
// wall clock (painted face, hands redrawn per frame)
const clockC = document.createElement('canvas'); clockC.width = clockC.height = 512; const clockTex = new THREE.CanvasTexture(clockC); clockTex.colorSpace = THREE.SRGBColorSpace; clockTex.anisotropy = 4;
const clockG = new THREE.Group(); clockG.position.set(1.4, 2.3, -3.28); BED.add(clockG);
add(new THREE.CylinderGeometry(0.46, 0.46, 0.1, 40), M.frame, 0, 0, 0, clockG).rotation.x = Math.PI / 2;
const clockFace = new THREE.Mesh(new THREE.CircleGeometry(0.4, 48), new THREE.MeshBasicMaterial({ map: clockTex, fog: true })); clockFace.position.z = 0.056; clockG.add(clockFace);
let clockKey = ''; const drawClock = (minTotal) => { const key = Math.round(minTotal * 40); if (key === clockKey) return; clockKey = key; const g = clockC.getContext('2d'); g.clearRect(0, 0, 512, 512); g.fillStyle = '#fbf6e6'; g.beginPath(); g.arc(256, 256, 250, 0, 7); g.fill();
  g.strokeStyle = '#241726'; g.lineWidth = 12; g.stroke(); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.lineWidth = i % 3 ? 8 : 16; g.beginPath(); g.moveTo(256 + Math.sin(a) * 205, 256 - Math.cos(a) * 205); g.lineTo(256 + Math.sin(a) * 232, 256 - Math.cos(a) * 232); g.stroke(); }
  const mAng = (minTotal % 60) / 60 * Math.PI * 2, hAng = (minTotal % 720) / 720 * Math.PI * 2, sAng = ((minTotal * 60) % 60) / 60 * Math.PI * 2;
  const hand = (a, l, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(256 - Math.sin(a) * l * 0.12, 256 + Math.cos(a) * l * 0.12); g.lineTo(256 + Math.sin(a) * l, 256 - Math.cos(a) * l); g.stroke(); };
  hand(hAng, 120, 20, '#241726'); hand(mAng, 185, 14, '#241726'); hand(sAng, 200, 6, '#d6322f'); g.fillStyle = '#d6322f'; g.beginPath(); g.arc(256, 256, 14, 0, 7); g.fill(); clockTex.needsUpdate = true; };
// bedside table: rice plate + two teko
bb(1.3, 0.8, 0.8, M.woodL, 1.6, 0.6, -2.7);
const plateG = new THREE.Group(); plateG.position.set(1.35, 1.0, -2.7); BED.add(plateG); add(new THREE.CylinderGeometry(0.3, 0.26, 0.04, 20), M.plate, 0, 0, 0, plateG);
add(new THREE.SphereGeometry(0.2, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.rice, 0, 0.02, 0, plateG).scale.set(1, 0.8, 1); add(new THREE.SphereGeometry(0.08, 8, 6), M.teko, 0.2, 0.05, 0.1, plateG);
const tekos = [0, 1].map((i) => { const g = new THREE.Group(); g.position.set(1.85 + i * 0.22, 1.0, -2.75 + i * 0.12); BED.add(g); add(new THREE.CylinderGeometry(0.1, 0.12, 0.2, 14), M.teko, 0, 0.12, 0, g); add(new THREE.CylinderGeometry(0.02, 0.03, 0.14, 6), M.teko, 0.16, 0.14, 0, g).rotation.z = -0.8; add(new THREE.SphereGeometry(0.04, 8, 6), M.brass, 0, 0.25, 0, g); return g; });
const rug = bb(2.4, 0.03, 1.4, cm('#c25a4a'), 0.2, 0.215, 0.3);
bb(0.7, 0.4, 0.5, M.woodL, 2.45, 0.4, 1.4);

// ===== GRAVEYARD set at (-45, ., 0) =====
const GRV = new THREE.Group(); GRV.position.set(-45, DECK, 0); world.add(GRV);
const gb = (w, h, d, m, x, y, z, t = 1.5) => bx(w, h, d, m, x, y, z, GRV, t);
const earthP = add(new THREE.CylinderGeometry(9, 9, 0.06, 28), M.earth, 0, 0.03, 0, GRV, { cast: false });
{ const r = P.rng(77); for (let i = 0; i < 9; i++) { const x = -5 + (i % 3) * 3.6 + r() * 0.6, z = -4 + Math.floor(i / 3) * 3.2 + r() * 0.4, big = i === 4; gb(big ? 1.1 : 0.8, big ? 1.3 : 0.9, 0.18, M.tomb, x, big ? 0.75 : 0.5, z - 0.9); const top = add(new THREE.CylinderGeometry(big ? 0.55 : 0.4, big ? 0.55 : 0.4, 0.18, 14), M.tomb, x, big ? 1.4 : 0.95, z - 0.9, GRV); top.rotation.x = Math.PI / 2;
  gb(big ? 1.0 : 0.8, 0.22, big ? 2.0 : 1.7, M.earth, x, 0.17, z + 0.1); } }
for (let i = 0; i < 6; i++) { add(new THREE.SphereGeometry(0.1, 8, 6), i % 2 ? M.flowerP : M.flower, -0.5 + i * 0.2, 0.34, 0.7 + (i % 2) * 0.3, GRV); }
const kamboja = new THREE.Group(); kamboja.position.set(-6.5, 0, -2.5); GRV.add(kamboja); add(new THREE.CylinderGeometry(0.2, 0.35, 3.6, 8), M.trunkB, 0, 1.8, 0, kamboja).rotation.z = 0.1;
for (const [x, y, z, r] of [[0.4, 4.2, 0, 1.3], [-0.7, 3.6, 0.5, 1.0], [1.2, 3.5, -0.4, 0.95], [0.3, 4.9, 0.3, 0.9]]) add(new THREE.SphereGeometry(r, 12, 8), M.leafG, x, y, z, kamboja);
{ const r = P.rng(9); for (let i = 0; i < 16; i++) add(new THREE.SphereGeometry(0.1, 6, 5), M.flower, (r() - 0.5) * 3.4, 3.2 + r() * 2.2, 0.9 + r() * 0.5, kamboja); }
for (let x = -9; x <= 9; x += 1.1) gb(0.08, 0.9, 0.08, M.fenceB, x, 0.45, 8, 1);
// ===== POS RONDA set at (-90, ., 0) =====
const RT = new THREE.Group(); RT.position.set(-90, DECK, 0); world.add(RT);
const rb = (w, h, d, m, x, y, z, t = 2) => bx(w, h, d, m, x, y, z, RT, t);
rb(5, 0.3, 3.6, M.porch, 0, 0.15, -2.5); for (const [x, z] of [[-2.3, -0.8], [2.3, -0.8], [-2.3, -4.2], [2.3, -4.2]]) rb(0.2, 3, 0.2, M.frame, x, 1.6, z); rb(5.8, 0.25, 4.6, M.nightRoof, 0, 3.3, -2.5); rb(5, 1.3, 0.2, M.wallLow, 0, 0.95, -4.3);
rb(3.4, 0.2, 0.9, M.woodL, 0, 0.7, -3.6); add(new THREE.SphereGeometry(0.17, 12, 10), M.lamp, 0, 2.6, -2.0, RT, { cast: false }); rb(0.04, 0.8, 0.04, M.frame, 0, 3.0, -2.0);
for (let x = -9; x <= 9; x += 1.2) rb(0.08, 1.0, 0.08, M.fenceB, x, 0.5, 4.5, 1);
coconut(-97, -6, 8); bananaT(-82, -7); bananaT(-94, 8);
// distant hills (night silhouettes)
{ const r = P.rng(15); for (let i = 0; i < 18; i++) { const a = r() * Math.PI * 2, d = 230 + r() * 150; const h = add(new THREE.SphereGeometry(40 + r() * 40, 18, 10), i % 2 ? M.hill : M.hillFar, Math.cos(a) * d, -12, Math.sin(a) * d, world, { cast: false }); h.scale.y = 0.5 + r() * 0.3; } }
const clouds = []; // none at night (kept for the engine contract)

// ===== EXTRA DETAIL PASS =====
const dm = (c) => cm(c);
const cyl = (r1, r2, h, m, x, y, z, p, seg = 12) => add(new THREE.CylinderGeometry(r1, r2, h, seg), m, x, y, z, p);
// --- porch: bench + glass, pots, shoe rack, gentong, door planks/keyhole/number plate, vent slats
hb(1.7, 0.08, 0.5, M.woodL, -3.6, 0.62, -1.9); for (const sx of [-1, 1]) for (const sz of [-1, 1]) hb(0.08, 0.42, 0.08, M.frame, -3.6 + sx * 0.75, 0.41, -1.9 + sz * 0.18);
cyl(0.05, 0.04, 0.11, dm('#e8f4ff'), -3.3, 0.72, -1.9, HOUSE, 10); cyl(0.045, 0.045, 0.02, dm('#6b3b1e'), -3.3, 0.78, -1.9, HOUSE, 10);
const potPlant = (x, z, c = '#c2653a') => { cyl(0.22, 0.16, 0.34, dm(c), x, 0.37, z, HOUSE); cyl(0.2, 0.2, 0.03, M.earth, x, 0.55, z, HOUSE);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, l = add(new THREE.ConeGeometry(0.1, 0.7, 5), i % 2 ? M.leafG : M.leafD, x + Math.cos(a) * 0.14, 0.85, z + Math.sin(a) * 0.14, HOUSE); l.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); } };
potPlant(-1.7, -1.2); potPlant(2.0, -1.15, '#b3552e'); potPlant(4.3, -1.5, '#d9894f');
hb(1.0, 0.06, 0.42, M.woodL, 4.0, 0.52, -3.55); hb(1.0, 0.06, 0.42, M.woodL, 4.0, 0.98, -3.55); hb(0.06, 0.8, 0.42, M.frame, 3.5, 0.62, -3.55); hb(0.06, 0.8, 0.42, M.frame, 4.5, 0.62, -3.55);
for (const [x, y, c] of [[3.75, 0.58, '#d94f5f'], [4.05, 0.58, '#4f7fd9'], [3.8, 1.04, '#e8c74f'], [4.2, 1.04, '#3fae7a']]) { hb(0.14, 0.05, 0.28, dm(c), x, y + 0.04, -3.55, 1); hb(0.14, 0.05, 0.28, dm(c), x + 0.2 - 0.02, y + 0.04, -3.5, 1); }
cyl(0.38, 0.32, 0.8, dm('#6e5037'), -4.4, 0.6, -3.4, HOUSE, 18); cyl(0.4, 0.4, 0.05, dm('#4a3624'), -4.4, 1.03, -3.4, HOUSE, 18); hb(0.05, 0.4, 0.05, M.frame, -4.1, 1.15, -3.4);
for (const x of [0.2, 0.55, 0.9]) bx(0.025, 2.0, 0.015, dm('#58381f'), x, 1.05, 0.066, doorG, 1);
bx(0.1, 0.16, 0.03, M.brass, 0.96, 0.9, 0.07, doorG, 1); add(new THREE.SphereGeometry(0.02, 8, 6), dm('#1a1a1a'), 0.96, 0.9, 0.09, doorG);
bx(0.22, 0.12, 0.02, M.brass, 0.55, 1.78, 0.07, doorG, 1);
for (const y of [2.62, 2.74, 2.86]) hb(0.9, 0.05, 0.05, dm('#3a2a1c'), 0, y, -3.8, 1);
// side yard: clothesline with laundry, bicycle, stepping stones, grass tufts
for (const x of [6.4, 10.4]) hb(0.1, 2.4, 0.1, M.frame, x, 1.2, -2.6); hb(4.0, 0.025, 0.025, dm('#e6e0d0'), 8.4, 2.2, -2.6);
[[6.9, '#e65f6a'], [7.5, '#f2f2f2'], [8.2, '#5aa0e6'], [8.9, '#f2c94c'], [9.6, '#7ac37a']].forEach(([x, c], i) => hb(0.42, 0.62 - (i % 2) * 0.1, 0.02, dm(c), x, 1.85 - (i % 2) * 0.05, -2.6, 1));
{ const bk = new THREE.Group(); bk.position.set(-6.2, DECK, 5.7); bk.rotation.set(0, 0.5, 0.18); world.add(bk);
  for (const x of [-0.5, 0.5]) { const w = add(new THREE.TorusGeometry(0.34, 0.025, 8, 24), M.frame, x, 0.37, 0, bk); } 
  add(tbox(1.0, 0.04, 0.04, 1), M.basin, 0, 0.55, 0, bk); add(tbox(0.04, 0.5, 0.04, 1), M.basin, -0.15, 0.7, 0, bk); add(tbox(0.3, 0.05, 0.1, 1), M.frame, -0.3, 0.97, 0, bk); add(tbox(0.04, 0.3, 0.04, 1), M.frame, 0.45, 0.65, 0, bk); add(tbox(0.04, 0.04, 0.4, 1), M.frame, 0.45, 0.82, 0, bk); }
{ const r = P.rng(31); for (let i = 0; i < 7; i++) { const s = add(new THREE.CylinderGeometry(0.28, 0.3, 0.05, 10), dm('#9b9588'), (i % 2 ? 0.35 : -0.35), DECK + 0.03, 1.4 + i * 1.7, world, { cast: false }); }
  for (let i = 0; i < 70; i++) { const side = r() < 0.5 ? -1 : 1, x = side * (1.7 + r() * 5.5), z = -0.5 + r() * 16, g = new THREE.Group(); g.position.set(x, DECK, z); world.add(g);
    for (let k = 0; k < 4; k++) { const b = add(new THREE.ConeGeometry(0.05, 0.5 + r() * 0.35, 4), k % 2 ? M.leafG : M.leafD, (k - 1.5) * 0.07, 0.25, (r() - 0.5) * 0.1, g, { cast: false }); b.rotation.z = (k - 1.5) * 0.18; } } }
// --- house interior: frames, calendar, table + stools, shelf, fan, broom, tikar
hb(0.9, 0.7, 0.04, dm('#5b3d24'), -2.4, 2.1, -12.0); hb(0.78, 0.58, 0.02, dm('#a9c7e8'), -2.4, 2.1, -11.97); hb(0.6, 0.8, 0.04, dm('#5b3d24'), 0.2, 2.0, -12.0); hb(0.5, 0.7, 0.02, dm('#f1e6c8'), 0.2, 2.0, -11.97);
hb(0.5, 0.7, 0.03, dm('#fbfbf2'), 3.0, 2.0, -12.0); hb(0.5, 0.14, 0.04, dm('#d94f4f'), 3.0, 2.28, -11.98);
hb(1.7, 0.08, 1.0, M.woodL, 0.2, 0.85, -8.9); for (const sx of [-1, 1]) for (const sz of [-1, 1]) hb(0.09, 0.62, 0.09, M.frame, 0.2 + sx * 0.75, 0.55, -8.9 + sz * 0.4);
for (const x of [-0.9, 1.3]) { cyl(0.2, 0.17, 0.42, M.woodL, x, 0.42, -8.0, HOUSE); }
cyl(0.1, 0.12, 0.2, dm('#d9d9d9'), 0.5, 1.0, -8.9, HOUSE); cyl(0.05, 0.05, 0.1, dm('#e8f4ff'), 0.0, 0.94, -8.8, HOUSE);
hb(1.6, 0.06, 0.4, M.woodL, 4.55, 1.6, -9.0); for (const [z, c] of [[-8.6, '#d94f5f'], [-8.9, '#4f7fd9'], [-9.2, '#e8c74f'], [-9.5, '#3fae7a']]) hb(0.3, 0.3, 0.2, dm(c), 4.5, 1.78, z, 1);
const fanBlades = new THREE.Group(); fanBlades.position.set(-3.6, 1.55, -9.8); HOUSE.add(fanBlades); cyl(0.04, 0.04, 1.3, M.frame, -3.6, 0.9, -9.8, HOUSE); cyl(0.2, 0.2, 0.05, M.frame, -3.6, 0.28, -9.8, HOUSE);
for (let i = 0; i < 3; i++) { const bl = add(tbox(0.55, 0.02, 0.14, 1), dm('#cfd8e0'), 0, 0, 0, fanBlades); bl.position.set(Math.cos(i * 2.094) * 0.3, 0, Math.sin(i * 2.094) * 0.3); bl.rotation.y = -i * 2.094; } fanBlades.rotation.x = Math.PI / 2; fanBlades.position.z = -9.65;
cyl(0.03, 0.03, 1.5, M.woodL, -0.95, 1.0, -5.1, HOUSE); hb(0.3, 0.22, 0.05, dm('#c9a45a'), -0.95, 0.4, -5.1, 1); HOUSE.children[HOUSE.children.length - 2].rotation.z = 0.14; // broom behind the door
add(new THREE.CylinderGeometry(0.14, 0.14, 1.4, 14), dm('#c8a96a'), -3.7, 0.34, -6.6, HOUSE).rotation.z = Math.PI / 2;
// --- bedroom: shelf + books, poster, calendar, desk lamp, ceiling fan, lone sandal beside bed, towel, glasses
bb(1.2, 0.06, 0.34, M.woodL, 2.05, 1.35, -3.25); for (const [x, c, h] of [[1.62, '#d94f5f', 0.3], [1.76, '#4f7fd9', 0.26], [1.9, '#e8c74f', 0.3], [2.1, '#3fae7a', 0.24], [2.3, '#9b59d9', 0.28], [2.48, '#d98a4f', 0.26]]) bb(0.1, h, 0.22, dm(c), x, 1.38 + h / 2, -3.25, 1);
bb(0.9, 1.2, 0.03, dm('#f2c14e'), 0.0, 2.3, -3.37); bb(0.7, 0.9, 0.02, dm('#e8663a'), 0.0, 2.3, -3.35); bb(0.4, 0.55, 0.03, dm('#fbfbf2'), -2.2, 2.4, -3.37); bb(0.4, 0.1, 0.04, dm('#4f7fd9'), -2.2, 2.6, -3.35);
cyl(0.07, 0.09, 0.05, M.frame, 1.35, 1.06, -2.9, BED); cyl(0.015, 0.015, 0.34, M.frame, 1.35, 1.25, -2.9, BED); add(new THREE.SphereGeometry(0.1, 12, 8), M.lamp, 1.35, 1.45, -2.9, BED, { cast: false });
const ceilFan = new THREE.Group(); ceilFan.position.set(0, 3.12, -0.5); BED.add(ceilFan); cyl(0.02, 0.02, 0.2, M.frame, 0, 3.22, -0.5, BED); cyl(0.12, 0.12, 0.1, M.frame, 0, 3.08, -0.5, BED);
for (let i = 0; i < 4; i++) { const bl = add(tbox(0.7, 0.025, 0.16, 1), dm('#d7c8aa'), 0, 0, 0, ceilFan); bl.position.set(Math.cos(i * 1.571) * 0.42, 0, Math.sin(i * 1.571) * 0.42); bl.rotation.y = -i * 1.571; }
const loneSandal = sandalMesh(); loneSandal.position.set(-0.55, 0.255, -1.4); loneSandal.rotation.y = 0.7; BED.add(loneSandal);
bb(0.06, 0.9, 0.18, dm('#7ac3e8'), 2.85, 1.7, 0.4, 1); bb(0.28, 0.05, 0.1, dm('#222'), 1.7, 1.08, -2.5, 1); // towel + glasses
// --- graveyard: outer graves, candles with flickering flames, gate pillars
{ const r = P.rng(88); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2 + r() * 0.3, d = 11 + r() * 5, x = Math.cos(a) * d, z = Math.sin(a) * d * 0.8 + 2; gb(0.7, 0.8, 0.16, M.tombD, x, 0.45, z); gb(0.8, 0.2, 1.5, M.earth, x, 0.15, z + 0.9); } }
const flames = []; for (let i = 0; i < 5; i++) { const x = -1.3 + i * 0.35, z = 1.6 + (i % 2) * 0.25; cyl(0.04, 0.04, 0.2, dm('#f3ead0'), x, 0.28, z, GRV, 8); const fl = add(new THREE.ConeGeometry(0.04, 0.12, 6), M.lamp, x, 0.44, z, GRV, { cast: false }); fl.userData.ndSkip = true; flames.push(fl); }
for (const sx of [-1, 1]) { gb(0.5, 2.0, 0.5, M.tomb, sx * 1.6, 1.0, 8.2); gb(0.62, 0.15, 0.62, M.tombD, sx * 1.6, 2.05, 8.2); }
// --- pos ronda: kentongan, chess board, tea glasses, thermos, flag, notice board
{ cyl(0.2, 0.2, 1.3, dm('#9a6b3a'), 1.9, 2.3, -3.3, RT, 14).rotation.z = Math.PI / 2; rb(0.9, 0.05, 0.06, dm('#2a1a0e'), 1.9, 2.3, -3.08, 1); rb(0.03, 1.0, 0.03, dm('#e6e0d0'), 1.4, 2.8, -3.3); rb(0.03, 1.0, 0.03, dm('#e6e0d0'), 2.4, 2.8, -3.3); }
rb(0.7, 0.04, 0.7, dm('#d9c28a'), -0.9, 0.82, -3.5); for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) if ((i + j) % 2) rb(0.11, 0.045, 0.11, dm('#4a3220'), -1.15 + i * 0.115, 0.83, -3.75 + j * 0.115, 1);
for (const x of [0.3, 0.5, 0.7]) cyl(0.05, 0.04, 0.1, dm('#fdf6e3'), x, 0.85, -3.5, RT, 10); cyl(0.09, 0.1, 0.35, dm('#d94f4f'), 1.1, 0.95, -3.55, RT, 12);
rb(0.1, 3.2, 0.1, M.frame, 6.5, 1.6, -1.5); rb(0.9, 0.3, 0.02, dm('#d62f2f'), 6.97, 3.0, -1.5, 1); rb(0.9, 0.3, 0.02, dm('#fafafa'), 6.97, 2.7, -1.5, 1);
rb(1.2, 0.9, 0.06, dm('#f2f2e8'), -2.2, 1.8, -4.2, 1); rb(1.3, 1.0, 0.04, M.frame, -2.2, 1.8, -4.25, 1);
// ===== 3D particles (excluded from ink pass): fireflies, moths, dust motes, petals, moon shafts =====
const pmesh = (r, c, op = 1) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 7, 5), new THREE.MeshBasicMaterial({ color: c, transparent: op < 1, opacity: op, fog: true })); m.userData.ndSkip = true; scene.add(m); return m; };
const rr_ = P.rng(404);
const flies = Array.from({ length: 34 }, () => ({ m: pmesh(0.045, '#d6ff6e'), bx: -9 + rr_() * 18, by: 0.5 + rr_() * 2.6, bz: -1 + rr_() * 16, ph: rr_() * 9, sp: 0.5 + rr_() * 1.2 }));
const moths = Array.from({ length: 7 }, () => ({ m: pmesh(0.03, '#fff8e0'), r: 0.2 + rr_() * 0.35, ph: rr_() * 9, sp: 0.18 + rr_() * 0.2, y: rr_() * 0.3 }));
const motes = Array.from({ length: 46 }, (_, i) => ({ m: pmesh(0.016, '#ffe8c0', 0.8), bx: i < 28 ? 37.7 + rr_() * 4.6 : -3.5 + rr_() * 7, by: 6.5 + rr_() * 2.6, bz: i < 28 ? -3 + rr_() * 4.5 : -11 + rr_() * 6, ph: rr_() * 9, sp: 0.4 + rr_() * 0.8, hs: i < 28 ? 0 : 1 }));
const petals = Array.from({ length: 22 }, () => ({ m: pmesh(0.04, '#fff7e6'), bx: -52 + rr_() * 12, bz: 0 + rr_() * 9, ph: rr_(), sp: 0.5 + rr_() * 0.7 }));
const beamM = new THREE.MeshBasicMaterial({ color: '#a9c4ff', transparent: true, opacity: 0.11, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
const beams = [0, 1].map((i) => { const g = new THREE.PlaneGeometry(i ? 0.9 : 1.2, 4.6); g.rotateX(Math.PI / 2); const m = new THREE.Mesh(g, beamM); m.userData.ndSkip = true; m.position.set(40 - 1.2 + 0.5, DECK + 1.2, -1.8); m.lookAt(40 - 0.4 - i * 0.2, DECK + 0.2, 0.4); m.rotation.z += i * 1.57; scene.add(m); return m; });
function detailState(S, f) {
  flies.forEach((o) => { o.m.visible = !!S.night; }); moths.forEach((o) => { o.m.visible = !!S.night; }); motes.forEach((o) => { o.m.visible = S.light === 'room'; });
  flies.forEach((o) => { const t = f * 0.02 * o.sp + o.ph; o.m.position.set(o.bx + Math.sin(t * 0.9) * 0.9, DECK + o.by + Math.sin(t * 1.4) * 0.4, o.bz + Math.cos(t * 0.7) * 0.9); o.m.scale.setScalar(0.35 + 0.65 * Math.max(0, Math.sin(t * 3.1))); });
  moths.forEach((o) => { const t = f * o.sp + o.ph; o.m.position.set(3.7 + Math.cos(t) * o.r, DECK + 2.55 + o.y + Math.sin(t * 2.3) * 0.12, -1.0 + Math.sin(t) * o.r); });
  motes.forEach((o) => { const t = f * 0.012 * o.sp + o.ph; o.m.position.set(o.bx + Math.sin(t) * 0.35, o.by + Math.sin(t * 1.3) * 0.3 - ((f * 0.0015 * o.sp) % 0.6) * 0, o.bz + Math.cos(t * 0.8) * 0.3); o.m.scale.setScalar(0.6 + 0.6 * Math.sin(t * 2 + o.ph)); });
  petals.forEach((o) => { const k = (f * 0.004 * o.sp + o.ph) % 1; o.m.position.set(o.bx + Math.sin(k * 14 + o.ph * 9) * 0.5, DECK + 5.0 - k * 5.0, o.bz + Math.cos(k * 11) * 0.4); });
  flames.forEach((o, i) => { const s = 0.8 + 0.35 * Math.sin(f * 0.7 + i * 2.3) + 0.15 * Math.sin(f * 1.9 + i); o.scale.set(s, 0.8 + 0.5 * Math.abs(Math.sin(f * 0.5 + i)), s); });
  fanBlades.rotation.y = f * 0.35; ceilFan.rotation.y = f * 0.22;
  beamM.opacity = 0.09 + 0.025 * Math.sin(f * 0.05);
}

// ---------- cards ----------
const CW = 1200, CH = 2000, CM = 2.25; // canvas px, card height in metres (design 600x1000 -> 2.25 m)
const cardGeo = new THREE.PlaneGeometry(CM * 0.6, CM); cardGeo.translate(0, CM / 2 - CM * 0.025, 0);
const blobTex = P.tex(P.radial('20,14,30', 0.6));
class Card {
  constructor(scale = 1) {
    [this.c, this.g] = (() => { const c = document.createElement('canvas'); c.width = CW; c.height = CH; return [c, c.getContext('2d')]; })();
    this.t = new THREE.CanvasTexture(this.c); this.t.colorSpace = THREE.SRGBColorSpace; this.t.anisotropy = 4;
    this.mat = new THREE.MeshBasicMaterial({ map: this.t, transparent: true, alphaTest: 0.02, side: THREE.DoubleSide, fog: true });
    this.mesh = new THREE.Mesh(cardGeo, this.mat); this.mesh.userData.nd = cardNd(this.t); this.mesh.castShadow = true;
    this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: this.t, alphaTest: 0.5 });
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, fog: true }));
    this.blob.rotation.x = -Math.PI / 2; this.blob.userData.ndSkip = true; this.blob.renderOrder = 1;
    scene.add(this.mesh); scene.add(this.blob); this.key = ''; this.mesh.visible = this.blob.visible = false;
  }
  draw(key, fn) {
    if (key === this.key) return; this.key = key;
    const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, CW, CH); g.setTransform(CW / 600, 0, 0, CH / 1000, 0, 0);
    const p = new T.Pen(g); fn(p); this.t.needsUpdate = true;
  }
}
const cards = []; const getCard = (i) => cards[i] || (cards[i] = new Card());

// ---------- render targets & post ----------
const rtColor = new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.HalfFloatType });
const rtNd = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
const rtInk = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType });
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsGeo = new THREE.PlaneGeometry(2, 2);
const fs = (mat) => { const s = new THREE.Scene(); s.add(new THREE.Mesh(fsGeo, mat)); return s; };
const inkU = { col: { value: rtColor.texture }, nd: { value: rtNd.texture }, res: { value: new THREE.Vector2(W, H) }, px: { value: Math.max(0.9, 1.6 * SC) }, fogCol: { value: new THREE.Color() },
  sat: { value: 1.08 }, lift: { value: new THREE.Color(0, 0, 0) }, gain: { value: new THREE.Color(1, 1, 1) }, vig: { value: 0.22 }, flash: { value: 0 }, dark: { value: 0 }, chroma: { value: 0 }, fcol: { value: new THREE.Color(1, 1, 1) } };
const inkScene = fs(new THREE.ShaderMaterial({ uniforms: inkU, vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader: `uniform sampler2D col, nd; uniform vec2 res; uniform float px, sat, vig, flash, dark, chroma; uniform vec3 fogCol, lift, gain, fcol; varying vec2 vUv;
  float edgeAt(vec2 uv, float r){
    vec4 c = texture2D(nd, uv); if (dot(c.rgb,c.rgb) < .01) return 0.; float d = c.a; vec3 n = c.rgb*2.-1.;
    float e = 0.; float rr = r * clamp(7./d, .62, 1.25);
    for (int i=0;i<16;i++){ float a = float(i)*.785398 + (i>7 ? .39 : 0.); float k = i>7 ? .5 : 1.;
      vec2 o = vec2(cos(a), sin(a))*rr*k/res; vec4 s = texture2D(nd, uv+o);
      float ds = s.a; bool card = dot(s.rgb,s.rgb) < .01;
      if (card && ds > 0.) continue;            // character cards: never outlined by the world ink
      if (card) ds = 1e4;                        // sky
      vec3 ns = s.rgb*2.-1.;
      e = max(e, smoothstep(.006, .02, (ds - d)/d));                           // depth jump, near side only
      if (!card && abs(ds-d)/d < .06) e = max(e, smoothstep(.88, .72, dot(n, ns)) * .9); // crease
    }
    return e * (1. - smoothstep(140., 520., d)*.8);
  }
  void main(){
    vec2 co = (vUv-.5)*chroma; vec3 c = vec3(texture2D(col, vUv+co).r, texture2D(col, vUv).g, texture2D(col, vUv-co).b);
    float e = edgeAt(vUv, px);
    c = mix(c, vec3(.012,.01,.014), e);
    if (flash < -0.5) c = vec3(e);
    float l = dot(c, vec3(.299,.587,.114)); c = mix(vec3(l), c, sat);
    c = c*gain + lift;
    vec2 q = vUv-.5; c *= 1. - vig*dot(q*vec2(1.,.75), q*vec2(1.,.75))*2.2;
    c *= 1. - dark; c = mix(c, fcol, flash);
    gl_FragColor = vec4(c,1.); }` }));
const dofU = { src: { value: rtInk.texture }, nd: { value: rtNd.texture }, res: { value: new THREE.Vector2(W, H) }, focus: { value: 5 }, cinf: { value: 0 }, near: { value: 1 } };
const dofScene = fs(new THREE.ShaderMaterial({ uniforms: dofU, vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader: `uniform sampler2D src, nd; uniform vec2 res; uniform float focus, cinf, near; varying vec2 vUv;
  float coc(vec2 uv){ float d = texture2D(nd, uv).a; if (d <= 0.) d = 2000.; float k = 1. - focus/d; return k > 0. ? cinf*k : min(-k*cinf*near, cinf*1.4); }
  void main(){
    float c0 = coc(vUv);
    if (cinf < .5 || c0 < .6) { gl_FragColor = linearToOutputTexel(vec4(texture2D(src, vUv).rgb, 1.)); return; }
    vec3 acc = vec3(0.); float wsum = 0.;
    for (int i=0;i<48;i++){ float fi = float(i); float r = sqrt((fi+.5)/48.); float a = fi*2.39996;
      vec2 o = vec2(cos(a), sin(a))*r*c0/res; float cs = coc(vUv+o);
      float w = smoothstep(r*c0-1.5, r*c0+.5, cs + .5);
      acc += texture2D(src, vUv+o).rgb*w; wsum += w; }
    gl_FragColor = linearToOutputTexel(vec4(acc/max(wsum,1e-3), 1.)); }` }));
// final copy with sRGB handled by the renderer output (we render to screen with linear->sRGB in the shader chunk)
dofScene.children[0].material.toneMapped = false;

// ---------- per-frame state ----------
const tmpV = new THREE.Vector3();
function applyLight(L, f) {
  hemi.color.set(L.sky); hemi.groundColor.set(L.ground); hemi.intensity = L.hemi;
  sun.color.set(L.sun); sun.intensity = L.sunI;
  scene.fog.color.set(L.fog); scene.fog.near = L.fogNear; scene.fog.far = L.fogFar;
  skyU.top.value.set(L.skyTop); skyU.hor.value.set(L.skyHor); skyU.sunCol.value.set(L.sunDisc || '#000'); skyU.sunSize.value = L.sunSize || 0;
  inkU.sat.value = L.sat; inkU.gain.value.set(L.gain || '#ffffff'); inkU.lift.value.set(L.lift || '#000000');
  waterU.deep.value.set(L.waterDeep); waterU.shal.value.set(L.waterShal); waterU.glint.value.set(L.glint);
}
function placeSun(L, focus) {
  // sun direction from azimuth/elevation in world space
  const az = rx(L.az), el = rx(L.el); tmpV.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
  skyU.sunDir.value.copy(tmpV);
  sun.position.copy(focus).addScaledVector(tmpV, 80); sun.target.position.copy(focus);
  const ext = L.shadowExt || 30, sc = sun.shadow.camera; sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 1; sc.far = 200; sc.updateProjectionMatrix();
}

function worldState(S, f) {
  doorG.rotation.y = S.door * 1.75 + (S.doorShake || 0);
  puddle.visible = S.puddle > 0.01; puddle.scale.set(0.01 + S.puddle * 1.3, 0.01 + S.puddle * 1.1, 1); basinG.rotation.z = S.basinTilt || 0;
  handG.visible = !!S.hand; if (S.hand) { handG.position.set(S.hand.x, S.hand.y, S.hand.z); handG.rotation.set(0, S.hand.ry || 0, 0); }
  bellG.visible = S.bell > 0.01; bellG.scale.setScalar(Math.max(0.001, S.bell)); bellG.rotation.z = S.bellSwing; knobG.position.y = 1.05;
  lantern.rotation.z = Math.sin(f * 0.05) * 0.03;
  if (S.blankLen) { const L = S.blankLen; blanketG.position.set(-0.4 - L / 2, 0.82, -2.55); blanketG.rotation.z = 0; blanket.scale.set(L / 1.9, 0.46, 0.85); blanket.position.y = 0.23; blanketTop.scale.set(L / 1.9, 1, 0.85); blanketTop.position.y = 0.46; }
  else { blanket.scale.x = 1; blanketTop.scale.x = 1; blanketG.position.z = -2.3; blanketG.position.x = -1.35 + (S.blanketDx || 0); blanketG.position.y = 0.82 + S.blanket * 0.12 + (S.blanketDy || 0); const bh = 0.72 + S.blanket * 0.19; blanket.scale.y = bh; blanket.position.y = bh / 2; blanketTop.position.y = bh; blanketG.rotation.z = S.blanketTilt || 0; }
  drawClock(S.clockMin);
  basinG.visible = S.basin > 0.01; basinG.scale.setScalar(Math.max(0.001, S.basin)); basinG.position.set(S.basinX || 0, 0.2 + (S.basinY || 0), -2.55 + (S.basinZ || 0));
  sandalMat.visible = !!S.sandalMat;
  const sh = S.sandalHeld; sandalHeld.visible = !!sh; if (sh) { sandalHeld.position.set(sh.x, sh.y, sh.z); sandalHeld.rotation.set(sh.rx || 0, sh.ry || 0, sh.rz || 0); sandalHeld.scale.setScalar(sh.s || 1); }
  const sg = S.sandalGrave; sandalGrave.visible = !!sg; if (sg) { sandalGrave.position.set(sg.x, sg.y, sg.z); sandalGrave.rotation.set(0, sg.ry || 0.5, 0); sandalGrave.scale.setScalar(sg.s || 1); }
  lampPorch.intensity = S.lamps.porch * (1 + 0.08 * Math.sin(f * 0.9)); lampHouse.intensity = S.lamps.house; lampBed.intensity = S.lamps.bed; lampRT.intensity = S.lamps.rt;
  tekos.forEach((t, i) => { t.visible = !!S.tekos; t.rotation.z = -(S.tekoTilt ? S.tekoTilt[i] : 0); }); plateG.visible = !!S.plate;
  waterU.t.value = f / 30; detailState(S, f);
}

function drawActors(list, cam) {
  cards.forEach((c) => { c.mesh.visible = c.blob.visible = false; });
  list.forEach((a, i) => {
    const c = getCard(i);
    c.draw(a.key, a.draw);
    c.mesh.visible = true; c.mesh.position.set(a.x, a.y, a.z);
    const s = a.s || 1; c.mesh.scale.set(s * (a.flip ? -1 : 1), s, s);
    c.mesh.rotation.set(0, Math.atan2(cam.position.x - a.x, cam.position.z - a.z) + (a.yaw || 0), a.roll || 0);
    c.mat.color.set(a.tint || '#ffffff'); c.mat.opacity = a.alpha ?? 1;
    c.mesh.castShadow = a.shadow !== false;
    c.mesh.renderOrder = a.order || 2;
    if (a.blob !== false && a.y < DECK + 0.5) { c.blob.visible = true; c.blob.position.set(a.x, (a.ground ?? DECK) + 0.02, a.z); c.blob.scale.set(0.95 * s, 0.6 * s, 1); }
  });
}

const helmetState = (h) => {
  helmet.visible = !!h; if (!h) return;
  helmet.position.set(h.x, h.y, h.z); helmet.rotation.set(h.rx || 0, h.ry || 0, h.rz || 0); helmet.scale.setScalar(h.s || 0.17);
};

const swapForNd = (on) => {
  scene.traverse((o) => {
    if (!o.isMesh) return;
    if (on) {
      o.userData.mat0 = o.material;
      if (o.userData.ndSkip) { o.userData.vis0 = o.visible; o.visible = false; return; }
      if (o === sky || o.userData.sky) { o.userData.vis0 = o.visible; o.visible = false; return; }
      o.material = o.userData.nd || ndMat;
    } else {
      o.material = o.userData.mat0; if (o.userData.vis0 !== undefined) { o.visible = o.userData.vis0; delete o.userData.vis0; }
    }
  });
};

window.renderFrame = (f) => {
  const S = shotAt(f), L = lightFor(S, f), C = camAt(f);
  applyLight(L, f);
  camera.position.set(...C.pos); camera.up.set(0, 1, 0); camera.lookAt(...C.look); camera.rotateZ(rx(C.roll || 0));
  camera.fov = C.fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  const W_ = worldAt(f); worldState(W_, f);
  placeSun(L, new THREE.Vector3(...(C.shadowAt || C.look)));
  drawActors([...actorsAt(f, T), ...fxAt(f, T)], camera);
  helmetState(W_.helmet);
  sky.position.copy(camera.position);
  moon.visible = moonHalo.visible = !!L.moon; if (L.moon) { const d = skyU.sunDir.value; moon.position.copy(camera.position).addScaledVector(d, 900); moonHalo.position.copy(moon.position); }
  for (const c of clouds) c.quaternion.copy(camera.quaternion);
  // pass A: colour
  renderer.setRenderTarget(rtColor); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, camera);
  // pass B: normal + depth
  const fog = scene.fog; scene.fog = null; const sm = renderer.shadowMap.enabled; renderer.shadowMap.enabled = false; renderer.shadowMap.autoUpdate = false;
  swapForNd(true); renderer.setRenderTarget(rtNd); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, camera); swapForNd(false);
  scene.fog = fog; renderer.shadowMap.enabled = sm; renderer.shadowMap.autoUpdate = true;
  if (window.DEBUG_ND) { const dm = new THREE.MeshBasicMaterial({ map: rtNd.texture }); const ds = fs(dm); renderer.setRenderTarget(null); renderer.render(ds, fsCam); return true; }
  // ink + grade
  const D = dofAt(f);
  inkU.px.value = 2.5; inkU.flash.value = window.DEBUG_E ? -1 : (C.flash || 0); inkU.vig.value = L.vig ?? 0.22; inkU.dark.value = C.dark || 0; inkU.chroma.value = C.chroma || 0; inkU.fcol.value.set(C.fcol || '#ffffff');
  renderer.setRenderTarget(rtInk); renderer.render(inkScene, fsCam);
  // lens
  dofU.focus.value = D.focus; dofU.cinf.value = D.cinf * SC; dofU.near.value = D.near ?? 1;
  renderer.setRenderTarget(null); renderer.render(dofScene, fsCam);
  return true;
};
window.TOTAL = TOTAL;
window.ready = true;
