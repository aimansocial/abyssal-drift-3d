const canvas = document.getElementById('game-canvas');
const overlayCanvas = document.getElementById('overlay-canvas');
const octx = overlayCanvas.getContext('2d');
const hudTop = document.getElementById('hud-top');
const hudMobileDepth = document.getElementById('hud-mobile-depth');
const hudO2Bar = document.getElementById('hud-o2-bar');
const hudO2Text = document.getElementById('hud-o2-text');
const hudHullBar = document.getElementById('hud-hull-bar');
const hudHullText = document.getElementById('hud-hull-text');
const hudBoostBar = document.getElementById('hud-boost-bar');
const hudDepth = document.getElementById('hud-depth');
const hudBiome = document.getElementById('hud-biome');
const hudDepthMobile = document.getElementById('hud-depth-mobile');
const hudBiomeMobile = document.getElementById('hud-biome-mobile');
const hudPressureWarn = document.getElementById('hud-pressure-warn');
const hudCredits = document.getElementById('hud-credits');
const hudCargo = document.getElementById('hud-cargo');
const hudRelics = document.getElementById('hud-relics');
const btnDock = document.getElementById('btn-dock');
const btnCamLabel = document.getElementById('btn-cam-label');
const dockBanner = document.getElementById('dock-banner');
const touchControls = document.getElementById('touch-controls');
const toastContainer = document.getElementById('toast-container');
const overlayTitle = document.getElementById('overlay-title');
const modalUpgrades = document.getElementById('modal-upgrades');
const upgradeCredits = document.getElementById('upgrade-credits');
const upgradeList = document.getElementById('upgrade-list');
const modalJournal = document.getElementById('modal-journal');
const journalSubtitle = document.getElementById('journal-subtitle');
const journalGrid = document.getElementById('journal-grid');
const journalMaxDepth = document.getElementById('journal-max-depth');
const modalPause = document.getElementById('modal-pause');
const modalEvent = document.getElementById('modal-event');
const eventIcon = document.getElementById('event-icon');
const eventTitle = document.getElementById('event-title');
const eventDesc = document.getElementById('event-desc');
const eventStats = document.getElementById('event-stats');
let W = window.innerWidth;
let H = window.innerHeight;
let rafId = null;
let lastTime = 0;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(W, H);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0d7a9c);
scene.fog = new THREE.FogExp2(0x0d7a9c, 0.0052);
const camera = new THREE.PerspectiveCamera(62, W / H, 0.3, 460);
const ambientLight = new THREE.HemisphereLight(0x99e9ff, 0x09243d, 1.05);
scene.add(ambientLight);
const sunLight = new THREE.DirectionalLight(0xe0f7ff, 1.35);
sunLight.position.set(60, 180, 40);
scene.add(sunLight);
const textures = createTextures();
const worldGroup = new THREE.Group();
scene.add(worldGroup);
const state = {
mode: 'title', // 'title' | 'playing' | 'paused' | 'modal'
camMode: 'third', // 'third' | 'first'
time: 0,
credits: 0,
totalEarned: 0,
maxDepth: 0,
victoryShown: false,
upgrades: { o2: 1, hull: 1, sonar: 1, thruster: 1, cargo: 1 },
discoveredRelics: new Set(),
cargo: [],
sub: {
pos: new THREE.Vector3(0, -6, 0),
vel: new THREE.Vector3(),
yaw: 0,
pitch: 0,
roll: 0,
o2: 100,
hull: 100,
boost: 100,
invuln: 0,
docked: true,
sonarCooldown: 0
},
camPos: new THREE.Vector3(0, -1, 16),
camLook: new THREE.Vector3(0, -6, 0),
camShake: 0,
rocks: [],
vents: [],
treasures: [],
fish: [],
jellies: [],
stalkers: [],
kelp: [],
bubbles: [],
sonarWaves: [],
floatingTexts: []
};
const keys = {};
const touchJoy = { active: false, id: null, startX: 0, startY: 0, dx: 0, dy: 0 };
let boostHeldTouch = false;
let ascendHeldTouch = false;
let descendHeldTouch = false;
function getMaxO2() { return 100 + (state.upgrades.o2 - 1) * 45; }
function getMaxHull() { return 100 + (state.upgrades.hull - 1) * 35; }
function getSafeDepth() { return [1200, 2100, 3100, 3800, 4500][state.upgrades.hull - 1]; }
function getSonarRangeU() { return 70 + (state.upgrades.sonar - 1) * 26; } // in 3D units (700m+)
function getLightDist() { return 68 + (state.upgrades.sonar - 1) * 22; }
function getSpeedMult() { return 1 + (state.upgrades.thruster - 1) * 0.16; }
function getCargoCap() { return 5 + (state.upgrades.cargo - 1) * 3; }
function getBiomeAt(depth) {
for (const b of BIOMES) {
if (depth >= b.minD && depth < b.maxD) return b;
}
return BIOMES[BIOMES.length - 1];
}
const subGroup = new THREE.Group();
scene.add(subGroup);
const hullMat = new THREE.MeshStandardMaterial({
map: textures.subHullTex,
roughness: 0.35,
metalness: 0.45
});
const darkSteelMat = new THREE.MeshStandardMaterial({
color: 0x1e293b,
roughness: 0.4,
metalness: 0.7
});
const glassMat = new THREE.MeshPhysicalMaterial({
color: 0x7dd3fc,
emissive: 0x0c4a6e,
emissiveIntensity: 0.4,
roughness: 0.08,
metalness: 0.1,
transparent: true,
opacity: 0.72
});
const mainBody = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.05, 3.2, 24), hullMat);
mainBody.rotation.x = Math.PI / 2;
subGroup.add(mainBody);
const frontDome = new THREE.Mesh(new THREE.SphereGeometry(1.14, 24, 18), glassMat);
frontDome.position.set(0, 0, -1.55);
subGroup.add(frontDome);
const cockpitCore = new THREE.Mesh(
new THREE.SphereGeometry(0.55, 12, 12),
new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
);
cockpitCore.position.set(0, -0.1, -1.25);
subGroup.add(cockpitCore);
const tailCone = new THREE.Mesh(new THREE.ConeGeometry(1.05, 1.4, 20), hullMat);
tailCone.rotation.x = Math.PI / 2;
tailCone.position.set(0, 0, 2.25);
subGroup.add(tailCone);
const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.68, 0.95, 16), hullMat);
tower.position.set(0, 1.25, -0.1);
subGroup.add(tower);
const towerCap = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.16, 16), darkSteelMat);
towerCap.position.set(0, 1.75, -0.1);
subGroup.add(towerCap);
[-1.32, 1.32].forEach(sx => {
const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 2.2, 14), darkSteelMat);
pod.rotation.x = Math.PI / 2;
pod.position.set(sx, -0.35, 0.15);
subGroup.add(pod);
const lamp = new THREE.Mesh(
new THREE.SphereGeometry(0.2, 10, 10),
new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
);
lamp.position.set(sx, -0.35, -0.95);
subGroup.add(lamp);
});
const propGroup = new THREE.Group();
propGroup.position.set(0, 0, 3.0);
const bladeMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.8, roughness: 0.25 });
for (let i = 0; i < 3; i++) {
const blade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.1, 0.06), bladeMat);
blade.rotation.z = (i / 3) * Math.PI * 2;
propGroup.add(blade);
}
subGroup.add(propGroup);
const subSpot = new THREE.SpotLight(0xdff6ff, 3.2, 90, Math.PI / 4.2, 0.55, 1.2);
subSpot.position.set(0, 0.1, -1.5);
const spotTarget = new THREE.Object3D();
spotTarget.position.set(0, -1.2, -26);
subGroup.add(spotTarget);
subSpot.target = spotTarget;
subGroup.add(subSpot);
const subGlowLight = new THREE.PointLight(0x38bdf8, 1.25, 28);
subGlowLight.position.set(0, 0.5, 0);
subGroup.add(subGlowLight);
const beamGeo = new THREE.ConeGeometry(7.5, 24, 24, 1, true);
beamGeo.translate(0, -12, 0);
beamGeo.rotateX(Math.PI / 2);
const beamMat = new THREE.MeshBasicMaterial({
color: 0x7dd3fc,
transparent: true,
opacity: 0.09,
side: THREE.DoubleSide,
depthWrite: false,
blending: THREE.AdditiveBlending
});
const beamMesh = new THREE.Mesh(beamGeo, beamMat);
beamMesh.position.set(0, -0.2, -1.6);
subGroup.add(beamMesh);
function rand(min, max) { return min + Math.random() * (max - min); }
let waterSurfaceMesh = null;
let buoyBeaconMesh = null;
let dockRingMesh = null;
let planktonPoints = null;
function clearWorld() {
while (worldGroup.children.length > 0) {
const child = worldGroup.children[0];
worldGroup.remove(child);
}
state.rocks = [];
state.vents = [];
state.treasures = [];
state.fish = [];
state.jellies = [];
state.stalkers = [];
state.kelp = [];
state.bubbles = [];
state.sonarWaves = [];
state.floatingTexts = [];
}
function generateWorld() {
clearWorld();
const waterGeo = new THREE.PlaneGeometry(540, 540, 24, 24);
waterGeo.rotateX(Math.PI / 2);
const waterMat = new THREE.MeshBasicMaterial({
map: textures.waterTex,
color: 0x7dd3fc,
transparent: true,
opacity: 0.55,
side: THREE.DoubleSide
});
waterSurfaceMesh = new THREE.Mesh(waterGeo, waterMat);
waterSurfaceMesh.position.y = 0;
worldGroup.add(waterSurfaceMesh);
const rayMat = new THREE.MeshBasicMaterial({
color: 0xbae6fd,
transparent: true,
opacity: 0.065,
side: THREE.DoubleSide,
depthWrite: false,
blending: THREE.AdditiveBlending
});
for (let i = 0; i < 14; i++) {
const ang = (i / 14) * Math.PI * 2;
const dist = rand(18, 120);
const ray = new THREE.Mesh(new THREE.CylinderGeometry(3, 14, 95, 12, 1, true), rayMat);
ray.position.set(Math.cos(ang) * dist, -46, Math.sin(ang) * dist);
ray.rotation.z = rand(-0.14, 0.14);
worldGroup.add(ray);
}
const bedGeo = new THREE.PlaneGeometry(540, 540, 32, 32);
bedGeo.rotateX(-Math.PI / 2);
const posAttr = bedGeo.attributes.position;
for (let i = 0; i < posAttr.count; i++) {
const vx = posAttr.getX(i);
const vz = posAttr.getZ(i);
const h = Math.sin(vx * 0.04) * 3.5 + Math.cos(vz * 0.04) * 3.5;
posAttr.setY(i, h);
}
bedGeo.computeVertexNormals();
const bedMat = new THREE.MeshStandardMaterial({
map: textures.seabedTex,
bumpMap: textures.rockBump,
bumpScale: 1.4,
roughness: 0.82,
metalness: 0.15
});
const seabed = new THREE.Mesh(bedGeo, bedMat);
seabed.position.y = -MAX_DEPTH_U;
worldGroup.add(seabed);
const buoyGroup = new THREE.Group();
const buoyMat = new THREE.MeshStandardMaterial({ map: textures.buoyTex, roughness: 0.35, metalness: 0.3 });
const buoyRing = new THREE.Mesh(new THREE.TorusGeometry(4.6, 1.15, 14, 28), buoyMat);
buoyRing.rotation.x = Math.PI / 2;
buoyGroup.add(buoyRing);
const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 6.5, 10), darkSteelMat);
mast.position.y = 3.2;
buoyGroup.add(mast);
buoyBeaconMesh = new THREE.Mesh(
new THREE.SphereGeometry(0.65, 12, 12),
new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
);
buoyBeaconMesh.position.y = 6.6;
buoyGroup.add(buoyBeaconMesh);
dockRingMesh = new THREE.Mesh(
new THREE.TorusGeometry(8.5, 0.28, 12, 36),
new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.72 })
);
dockRingMesh.rotation.x = Math.PI / 2;
dockRingMesh.position.y = -6;
buoyGroup.add(dockRingMesh);
worldGroup.add(buoyGroup);
const rockMatShallow = new THREE.MeshStandardMaterial({
map: textures.rockTex,
bumpMap: textures.rockBump,
bumpScale: 1.6,
color: 0x7ec8c9,
roughness: 0.78
});
const rockMatDeep = new THREE.MeshStandardMaterial({
map: textures.rockTex,
bumpMap: textures.rockBump,
bumpScale: 1.8,
color: 0x4b6b8a,
roughness: 0.85
});
const ruinMat = new THREE.MeshStandardMaterial({
map: textures.ruinTex,
bumpMap: textures.rockBump,
bumpScale: 1.1,
roughness: 0.72
});
for (let i = 0; i < 68; i++) {
const ang = rand(0, Math.PI * 2);
const dist = rand(24, BASIN_RADIUS - 20);
const rx = Math.cos(ang) * dist;
const rz = Math.sin(ang) * dist;
const ry = -rand(24, MAX_DEPTH_U - 18);
const rad = rand(6.5, 16);
if (Math.hypot(rx, rz) < 28 && ry > -45) continue;
const isRuin = i % 6 === 0 && ry < -70 && ry > -260;
let mesh;
if (isRuin) {
mesh = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.42, rad * 0.48, rad * 2.2, 8), ruinMat);
mesh.rotation.set(rand(-0.2, 0.2), rand(0, Math.PI), rand(-0.2, 0.2));
} else {
const geo = new THREE.DodecahedronGeometry(rad, 1);
const p = geo.attributes.position;
for (let k = 0; k < p.count; k++) {
const vx = p.getX(k), vy = p.getY(k), vz = p.getZ(k);
const n = 0.85 + 0.28 * Math.sin(vx * 0.45 + vy * 0.35 + vz * 0.4);
p.setXYZ(k, vx * n, vy * n * 0.82, vz * n);
}
geo.computeVertexNormals();
mesh = new THREE.Mesh(geo, ry > -120 ? rockMatShallow : rockMatDeep);
}
mesh.position.set(rx, ry, rz);
worldGroup.add(mesh);
state.rocks.push({ pos: new THREE.Vector3(rx, ry, rz), r: isRuin ? rad * 0.55 : rad * 0.88 });
}
const isClearOfRocks = (x, y, z, pad = 6) => {
for (const rk of state.rocks) {
if (Math.hypot(x - rk.pos.x, y - rk.pos.y, z - rk.pos.z) < rk.r + pad) return false;
}
return true;
};
const kelpMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.7, side: THREE.DoubleSide });
for (let i = 0; i < 36; i++) {
const ang = rand(0, Math.PI * 2);
const dist = rand(22, 130);
const h = rand(14, 30);
const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.6, h, 1, 6), kelpMat);
const kx = Math.cos(ang) * dist;
const kz = Math.sin(ang) * dist;
const ky = -rand(32, 85);
mesh.position.set(kx, ky, kz);
mesh.rotation.y = rand(0, Math.PI);
worldGroup.add(mesh);
state.kelp.push({ mesh, phase: rand(0, Math.PI * 2) });
}
const ventDepths = [55, 105, 155, 205, 260, 315, 365];
ventDepths.forEach(d => {
for (let k = 0; k < 2; k++) {
let vx, vy, vz, tries = 0;
do {
const a = rand(0, Math.PI * 2);
const r = rand(22, 130);
vx = Math.cos(a) * r;
vz = Math.sin(a) * r;
vy = -(d + rand(-12, 12));
tries++;
} while (!isClearOfRocks(vx, vy, vz, 8) && tries < 20);
const chimney = new THREE.Mesh(
new THREE.ConeGeometry(3.2, 5.5, 9),
new THREE.MeshStandardMaterial({ map: textures.rockTex, color: 0x334155, roughness: 0.9 })
);
chimney.position.set(vx, vy, vz);
worldGroup.add(chimney);
const ventColor = d > 180 ? 0xf97316 : 0x38bdf8;
const glow = new THREE.Mesh(
new THREE.SphereGeometry(1.3, 10, 10),
new THREE.MeshBasicMaterial({ color: ventColor })
);
glow.position.set(vx, vy + 2.4, vz);
worldGroup.add(glow);
state.vents.push({ pos: new THREE.Vector3(vx, vy, vz), timer: rand(0, 0.4), color: ventColor });
}
});
RELIC_CATALOG.forEach((rel, idx) => {
let tx, ty, tz, tries = 0;
do {
const a = (idx * 2.15) + rand(-0.4, 0.4);
const r = idx === 11 ? rand(10, 45) : rand(30, 145);
tx = Math.cos(a) * r;
tz = Math.sin(a) * r;
ty = -rand(rel.depthRange[0], rel.depthRange[1]) / DEPTH_SCALE;
tries++;
} while (!isClearOfRocks(tx, ty, tz, 6) && tries < 30);
const group = new THREE.Group();
group.position.set(tx, ty, tz);
const core = new THREE.Mesh(
new THREE.OctahedronGeometry(2.1, 0),
new THREE.MeshStandardMaterial({
color: rel.color,
emissive: rel.color,
emissiveIntensity: 0.75,
roughness: 0.15,
metalness: 0.6
})
);
group.add(core);
const ring = new THREE.Mesh(
new THREE.TorusGeometry(3.2, 0.14, 10, 28),
new THREE.MeshBasicMaterial({ color: rel.color, transparent: true, opacity: 0.8 })
);
group.add(ring);
const pLight = new THREE.PointLight(rel.color, 1.4, 24);
group.add(pLight);
worldGroup.add(group);
state.treasures.push({
pos: group.position,
mesh: group,
ring,
isRelic: true,
relicId: rel.id,
name: rel.name,
value: rel.value,
css: rel.css,
icon: rel.icon,
collected: false,
pinged: 0
});
});
const salvageTypes = [
{ name: 'Reef Pearl', minD: 15, maxD: 85, value: 35, color: 0x7dd3fc, css: '#7dd3fc' },
{ name: 'Amber Coral', minD: 30, maxD: 110, value: 45, color: 0xfbbf24, css: '#fbbf24' },
{ name: 'Cobalt Ore', minD: 85, maxD: 190, value: 75, color: 0x60a5fa, css: '#60a5fa' },
{ name: 'Sunken Doubloons', minD: 110, maxD: 220, value: 95, color: 0xfacc15, css: '#facc15' },
{ name: 'Trench Quartz', minD: 185, maxD: 310, value: 140, color: 0x22d3ee, css: '#22d3ee' },
{ name: 'Abyssal Prism', minD: 295, maxD: 392, value: 210, color: 0xe879f9, css: '#e879f9' }
];
const crystalGeo = new THREE.OctahedronGeometry(1.15, 0);
for (let i = 0; i < 58; i++) {
const st = salvageTypes[Math.floor(Math.random() * salvageTypes.length)];
let tx, ty, tz, tries = 0;
do {
const a = rand(0, Math.PI * 2);
const r = rand(18, 155);
tx = Math.cos(a) * r;
tz = Math.sin(a) * r;
ty = -rand(st.minD, st.maxD);
tries++;
} while (!isClearOfRocks(tx, ty, tz, 5) && tries < 25);
const mesh = new THREE.Mesh(
crystalGeo,
new THREE.MeshStandardMaterial({
color: st.color,
emissive: st.color,
emissiveIntensity: 0.55,
roughness: 0.2,
metalness: 0.45
})
);
mesh.position.set(tx, ty, tz);
worldGroup.add(mesh);
state.treasures.push({
pos: mesh.position,
mesh,
isRelic: false,
name: st.name,
value: st.value,
css: st.css,
collected: false,
pinged: 0
});
}
const fishGeo = new THREE.ConeGeometry(0.45, 1.8, 6);
fishGeo.rotateX(Math.PI / 2);
for (let i = 0; i < 48; i++) {
const d = rand(10, 175);
const color = new THREE.Color().setHSL(d < 85 ? rand(0.08, 0.55) : rand(0.52, 0.72), 0.85, 0.62);
const mesh = new THREE.Mesh(
fishGeo,
new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.22, roughness: 0.35 })
);
const a = rand(0, Math.PI * 2);
const r = rand(14, 145);
mesh.position.set(Math.cos(a) * r, -d, Math.sin(a) * r);
worldGroup.add(mesh);
const yaw = rand(0, Math.PI * 2);
state.fish.push({
mesh,
vel: new THREE.Vector3(Math.sin(yaw) * 6, rand(-0.6, 0.6), Math.cos(yaw) * 6),
phase: rand(0, Math.PI * 2)
});
}
const jellyBellGeo = new THREE.SphereGeometry(2.4, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62);
const jellyMat = new THREE.MeshPhysicalMaterial({
color: 0xe879f9,
emissive: 0xc026d3,
emissiveIntensity: 0.65,
transparent: true,
opacity: 0.78,
roughness: 0.15
});
const tentMat = new THREE.MeshBasicMaterial({ color: 0xf0abfc });
for (let i = 0; i < 20; i++) {
const a = rand(0, Math.PI * 2);
const r = rand(24, 145);
const jx = Math.cos(a) * r;
const jz = Math.sin(a) * r;
const jy = -rand(75, 315);
const group = new THREE.Group();
group.position.set(jx, jy, jz);
group.add(new THREE.Mesh(jellyBellGeo, jellyMat));
for (let t = 0; t < 5; t++) {
const ta = (t / 5) * Math.PI * 2;
const tent = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.03, 4.2, 6), tentMat);
tent.position.set(Math.cos(ta) * 1.1, -2.0, Math.sin(ta) * 1.1);
group.add(tent);
}
worldGroup.add(group);
state.jellies.push({
mesh: group,
basePos: new THREE.Vector3(jx, jy, jz),
phase: rand(0, Math.PI * 2),
pinged: 0
});
}
const anglerBodyMat = new THREE.MeshStandardMaterial({ color: 0x1e1b4b, roughness: 0.6, metalness: 0.25 });
for (let i = 0; i < 9; i++) {
const a = rand(0, Math.PI * 2);
const r = rand(32, 145);
const sx = Math.cos(a) * r;
const sz = Math.sin(a) * r;
const sy = -rand(195, 385);
const group = new THREE.Group();
group.position.set(sx, sy, sz);
const body = new THREE.Mesh(new THREE.SphereGeometry(2.6, 14, 12), anglerBodyMat);
body.scale.set(0.85, 0.8, 1.35);
group.add(body);
const lure = new THREE.Mesh(
new THREE.SphereGeometry(0.55, 10, 10),
new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
);
lure.position.set(0, 2.2, -3.6);
group.add(lure);
const lureLight = new THREE.PointLight(0x38bdf8, 1.5, 22);
lureLight.position.copy(lure.position);
group.add(lureLight);
const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfb7185 });
[-0.95, 0.95].forEach(ex => {
const eye = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), eyeMat);
eye.position.set(ex, 0.55, -2.5);
group.add(eye);
});
worldGroup.add(group);
state.stalkers.push({
mesh: group,
lure,
lureLight,
home: new THREE.Vector3(sx, sy, sz),
vel: new THREE.Vector3(),
phase: rand(0, Math.PI * 2),
alert: 0,
pinged: 0
});
}
const pCount = 900;
const pPos = new Float32Array(pCount * 3);
for (let i = 0; i < pCount; i++) {
pPos[i * 3] = rand(-BASIN_RADIUS, BASIN_RADIUS);
pPos[i * 3 + 1] = -rand(2, MAX_DEPTH_U);
pPos[i * 3 + 2] = rand(-BASIN_RADIUS, BASIN_RADIUS);
}
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
const pMat = new THREE.PointsMaterial({ color: 0xbae6fd, size: 0.65, transparent: true, opacity: 0.5 });
planktonPoints = new THREE.Points(pGeo, pMat);
worldGroup.add(planktonPoints);
}
const bubbleGeo = new THREE.SphereGeometry(0.35, 8, 8);
const bubbleMat = new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.65 });
function spawnBubble(x, y, z, scale = 1, vy = 5) {
if (state.bubbles.length > 90) return;
const m = new THREE.Mesh(bubbleGeo, bubbleMat);
m.position.set(x, y, z);
m.scale.setScalar(scale);
worldGroup.add(m);
state.bubbles.push({ mesh: m, vy, life: 2.2 });
}