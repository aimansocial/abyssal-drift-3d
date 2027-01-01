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
const hudSurfaceBadge = document.getElementById('hud-surface-badge');
const hudThreatWarn = document.getElementById('hud-threat-warn');
const hudThreatMobile = document.getElementById('hud-threat-mobile');
const inkOverlay = document.getElementById('ink-overlay');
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
const eventDesc = document.getElementById('modal-event');
const eventStats = document.getElementById('event-stats');

let W = window.innerWidth;
let H = window.innerHeight;
let rafId = null;
let lastTime = 0;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(W, H);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0d7a9c);
scene.fog = new THREE.FogExp2(0x0d7a9c, 0.0024);

const camera = new THREE.PerspectiveCamera(62, W / H, 0.3, 950);
const ambientLight = new THREE.HemisphereLight(0xa5f3fc, 0x09243d, 1.15);
scene.add(ambientLight);
const sunLight = new THREE.DirectionalLight(0xe0f7ff, 1.45);
sunLight.position.set(180, 420, 120);
scene.add(sunLight);

const maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 8);
const textures = createTextures(maxAniso);
const worldGroup = new THREE.Group();
scene.add(worldGroup);

const state = {
  mode: 'title',
  camMode: 'third',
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
    o2: 140,
    hull: 100,
    boost: 100,
    invuln: 0,
    docked: true,
    surfaced: false,
    wasAboveWater: false,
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
  rays: [],
  turtles: [],
  sharks: [],
  squids: [],
  serpents: [],
  leviathans: [],
  hazards: [],
  inkBlind: 0,
  disorient: 0,
  threatAlert: '',
  threatTimer: 0,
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

function getMaxO2() { return 140 + (state.upgrades.o2 - 1) * 60; }
function getMaxHull() { return 100 + (state.upgrades.hull - 1) * 40; }
function getSafeDepth() { return [2400, 4800, 7400, 9600, 11500][state.upgrades.hull - 1]; }
function getSonarRangeU() { return 160 + (state.upgrades.sonar - 1) * 65; } // 1,600m to 4,200m
function getLightDist() { return 110 + (state.upgrades.sonar - 1) * 38; }
function getSpeedMult() { return 1 + (state.upgrades.thruster - 1) * 0.25; }
function getCargoCap() { return 6 + (state.upgrades.cargo - 1) * 4; }
function getBiomeAt(depth) {
  for (const b of BIOMES) {
    if (depth >= b.minD && depth < b.maxD) return b;
  }
  return BIOMES[BIOMES.length - 1];
}

// High-Detail 3D Bathysphere Submarine (AD-01)
const subGroup = new THREE.Group();
scene.add(subGroup);

const hullMat = new THREE.MeshStandardMaterial({
  map: textures.subHullTex,
  bumpMap: textures.subHullBump,
  bumpScale: 0.08,
  roughness: 0.32,
  metalness: 0.5
});
const darkSteelMat = new THREE.MeshStandardMaterial({
  color: 0x1e293b,
  roughness: 0.35,
  metalness: 0.78
});
const trimSteelMat = new THREE.MeshStandardMaterial({
  color: 0x64748b,
  roughness: 0.28,
  metalness: 0.85
});
const glassMat = new THREE.MeshPhysicalMaterial({
  color: 0x7dd3fc,
  emissive: 0x0c4a6e,
  emissiveIntensity: 0.45,
  roughness: 0.06,
  metalness: 0.12,
  transparent: true,
  opacity: 0.74
});

// Main hull cylinder (40 segments)
const mainBody = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.08, 3.3, 40), hullMat);
mainBody.rotation.x = Math.PI / 2;
subGroup.add(mainBody);

// Hull reinforcement ribs
[-1.15, 0, 1.15].forEach(z => {
  const rib = new THREE.Mesh(new THREE.TorusGeometry(1.17, 0.055, 12, 36), darkSteelMat);
  rib.position.z = z;
  subGroup.add(rib);
});

// Panoramic front viewport dome + pressure collar
const frontDome = new THREE.Mesh(new THREE.SphereGeometry(1.16, 36, 26), glassMat);
frontDome.position.set(0, 0, -1.6);
subGroup.add(frontDome);
const domeCollar = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.09, 14, 36), trimSteelMat);
domeCollar.position.set(0, 0, -1.6);
subGroup.add(domeCollar);

// Illuminated cockpit console inside dome
const cockpitCore = new THREE.Mesh(
  new THREE.SphereGeometry(0.54, 18, 16),
  new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
);
cockpitCore.position.set(0, -0.1, -1.3);
subGroup.add(cockpitCore);

// Tapered tail cone + stabilizer fins
const tailCone = new THREE.Mesh(new THREE.ConeGeometry(1.08, 1.55, 32), hullMat);
tailCone.rotation.x = Math.PI / 2;
tailCone.position.set(0, 0, 2.38);
subGroup.add(tailCone);

const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.7, 0.9), darkSteelMat);
vFin.position.set(0, 0.25, 2.45);
subGroup.add(vFin);
const hFin = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.75), darkSteelMat);
hFin.position.set(0, 0, 2.4);
subGroup.add(hFin);

// Conning tower + periscope/sonar mast
const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.7, 1.0, 24), hullMat);
tower.position.set(0, 1.28, -0.1);
subGroup.add(tower);
const towerCap = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.16, 24), darkSteelMat);
towerCap.position.set(0, 1.8, -0.1);
subGroup.add(towerCap);
const sonarMast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.7, 12), trimSteelMat);
sonarMast.position.set(0, 2.18, -0.15);
subGroup.add(sonarMast);
const mastBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
mastBeacon.position.set(0, 2.55, -0.15);
subGroup.add(mastBeacon);

// Twin side thruster pods, floodlight housings & articulated sample claws
[-1.34, 1.34].forEach(sx => {
  const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 2.3, 20), darkSteelMat);
  pod.rotation.x = Math.PI / 2;
  pod.position.set(sx, -0.35, 0.15);
  subGroup.add(pod);
  const lampRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.04, 10, 20), trimSteelMat);
  lampRing.position.set(sx, -0.35, -1.0);
  subGroup.add(lampRing);
  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.21, 14, 14),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
  );
  lamp.position.set(sx, -0.35, -0.98);
  subGroup.add(lamp);
  // Robotic sample arm
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.05, 10), trimSteelMat);
  arm.rotation.x = Math.PI / 2.6;
  arm.rotation.z = sx > 0 ? 0.25 : -0.25;
  arm.position.set(sx * 0.55, -0.85, -1.65);
  subGroup.add(arm);
});

// Shrouded 5-blade brass propeller
const propShroud = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.08, 12, 28), darkSteelMat);
propShroud.position.set(0, 0, 3.12);
subGroup.add(propShroud);

const propGroup = new THREE.Group();
propGroup.position.set(0, 0, 3.12);
const bladeMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.22 });
const propHub = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), trimSteelMat);
propGroup.add(propHub);
for (let i = 0; i < 5; i++) {
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.12, 0.05), bladeMat);
  blade.rotation.z = (i / 5) * Math.PI * 2;
  blade.rotation.y = 0.28;
  propGroup.add(blade);
}
subGroup.add(propGroup);

// High-output floodlight + ambient sub glow
const subSpot = new THREE.SpotLight(0xdff6ff, 3.6, 120, Math.PI / 3.8, 0.55, 1.05);
subSpot.position.set(0, 0.1, -1.55);
const spotTarget = new THREE.Object3D();
spotTarget.position.set(0, -1.4, -36);
subGroup.add(spotTarget);
subSpot.target = spotTarget;
subGroup.add(subSpot);

const subGlowLight = new THREE.PointLight(0x38bdf8, 1.35, 36);
subGlowLight.position.set(0, 0.5, 0);
subGroup.add(subGlowLight);

const beamGeo = new THREE.ConeGeometry(9.5, 32, 28, 1, true);
beamGeo.translate(0, -16, 0);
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
beamMesh.position.set(0, -0.2, -1.65);
subGroup.add(beamMesh);

function rand(min, max) { return min + Math.random() * (max - min); }

let waterSurfaceMesh = null;
let skyDomeMesh = null;
let buoyBeaconMesh = null;
let dockRingMesh = null;
let planktonPoints = null;
let kelpInstanced = null;
let kelpBaseMatrices = [];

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
  state.rays = [];
  state.turtles = [];
  state.sharks = [];
  state.squids = [];
  state.serpents = [];
  state.leviathans = [];
  state.hazards = [];
  state.inkBlind = 0;
  state.disorient = 0;
  state.threatAlert = '';
  state.threatTimer = 0;
  state.kelp = [];
  state.bubbles = [];
  state.sonarWaves = [];
  state.floatingTexts = [];
  kelpInstanced = null;
  kelpBaseMatrices = [];
}

function generateWorld() {
  clearWorld();
  const worldSpan = BASIN_RADIUS * 2.4;

  // Sunlit Sky Dome for Surface Breaching
  const skyGeo = new THREE.SphereGeometry(1450, 32, 20);
  const skyMat = new THREE.MeshBasicMaterial({
    map: textures.skyTex,
    side: THREE.BackSide,
    fog: false
  });
  skyDomeMesh = new THREE.Mesh(skyGeo, skyMat);
  worldGroup.add(skyDomeMesh);

  // Massive High-Res Ocean Surface
  const waterGeo = new THREE.PlaneGeometry(worldSpan, worldSpan, 32, 32);
  waterGeo.rotateX(Math.PI / 2);
  const waterMat = new THREE.MeshBasicMaterial({
    map: textures.waterTex,
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.58,
    side: THREE.DoubleSide
  });
  waterSurfaceMesh = new THREE.Mesh(waterGeo, waterMat);
  waterSurfaceMesh.position.y = 0;
  worldGroup.add(waterSurfaceMesh);

  // Volumetric Sunlight God Rays across the wider basin
  const rayMat = new THREE.MeshBasicMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.06,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const rayGeo = new THREE.CylinderGeometry(5, 24, 180, 14, 1, true);
  for (let i = 0; i < 42; i++) {
    const ang = (i / 42) * Math.PI * 2 + rand(-0.08, 0.08);
    const dist = rand(28, BASIN_RADIUS * 0.78);
    const ray = new THREE.Mesh(rayGeo, rayMat);
    ray.position.set(Math.cos(ang) * dist, -88, Math.sin(ang) * dist);
    ray.rotation.z = rand(-0.14, 0.14);
    worldGroup.add(ray);
  }

  // Sculpted High-Res 96x96 Challenger Core Seabed
  const bedGeo = new THREE.PlaneGeometry(worldSpan, worldSpan, 96, 96);
  bedGeo.rotateX(-Math.PI / 2);
  const posAttr = bedGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const h =
      Math.sin(vx * 0.014) * 14 +
      Math.cos(vz * 0.014) * 14 +
      Math.sin((vx + vz) * 0.032) * 5.5 +
      Math.cos((vx - vz) * 0.055) * 2.5;
    posAttr.setY(i, h);
  }
  bedGeo.computeVertexNormals();
  const bedMat = new THREE.MeshStandardMaterial({
    map: textures.seabedTex,
    bumpMap: textures.rockBump,
    bumpScale: 2.2,
    roughness: 0.82,
    metalness: 0.18
  });
  const seabed = new THREE.Mesh(bedGeo, bedMat);
  seabed.position.y = -MAX_DEPTH_U;
  worldGroup.add(seabed);

  // Surface Research Buoy & Docking Ring
  const buoyGroup = new THREE.Group();
  const buoyMat = new THREE.MeshStandardMaterial({ map: textures.buoyTex, roughness: 0.32, metalness: 0.35 });
  const buoyRing = new THREE.Mesh(new THREE.TorusGeometry(5.2, 1.25, 20, 40), buoyMat);
  buoyRing.rotation.x = Math.PI / 2;
  buoyGroup.add(buoyRing);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 7.5, 16), darkSteelMat);
  mast.position.y = 3.7;
  buoyGroup.add(mast);
  buoyBeaconMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.75, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  buoyBeaconMesh.position.y = 7.6;
  buoyGroup.add(buoyBeaconMesh);
  dockRingMesh = new THREE.Mesh(
    new THREE.TorusGeometry(9.5, 0.32, 16, 48),
    new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.78 })
  );
  dockRingMesh.rotation.x = Math.PI / 2;
  dockRingMesh.position.y = -6;
  buoyGroup.add(dockRingMesh);
  worldGroup.add(buoyGroup);

  // High-Detail Instanced Rocks, Coral Spires & Sunken Atlantean Ruins (600+ formations, only 3 draw calls!)
  const rockMatShallow = new THREE.MeshStandardMaterial({
    map: textures.rockTex,
    bumpMap: textures.rockBump,
    bumpScale: 2.0,
    color: 0x8ad8d6,
    roughness: 0.74
  });
  const rockMatDeep = new THREE.MeshStandardMaterial({
    map: textures.rockTex,
    bumpMap: textures.rockBump,
    bumpScale: 2.4,
    color: 0x456384,
    roughness: 0.84
  });
  const ruinMat = new THREE.MeshStandardMaterial({
    map: textures.ruinTex,
    bumpMap: textures.rockBump,
    bumpScale: 1.4,
    roughness: 0.68
  });

  // High-poly organic rock base geometry (subdivision 2)
  const rockGeo = new THREE.DodecahedronGeometry(1, 2);
  const rp = rockGeo.attributes.position;
  for (let k = 0; k < rp.count; k++) {
    const vx = rp.getX(k), vy = rp.getY(k), vz = rp.getZ(k);
    const n = 0.84 + 0.22 * Math.sin(vx * 3.1 + vy * 2.7 + vz * 2.9) + 0.08 * Math.cos(vx * 7.2 - vz * 6.5);
    rp.setXYZ(k, vx * n, vy * n * 0.84, vz * n);
  }
  rockGeo.computeVertexNormals();

  const ruinGeo = new THREE.CylinderGeometry(0.42, 0.48, 2.5, 16);

  const shallowTransforms = [];
  const deepTransforms = [];
  const ruinTransforms = [];
  const dummy = new THREE.Object3D();

  for (let i = 0; i < 620; i++) {
    const ang = rand(0, Math.PI * 2);
    const dist = Math.sqrt(Math.random()) * (BASIN_RADIUS - 35);
    const rx = Math.cos(ang) * dist;
    const rz = Math.sin(ang) * dist;
    const ry = -rand(26, MAX_DEPTH_U - 24);
    const rad = rand(9, 28);
    if (Math.hypot(rx, rz) < 38 && ry > -60) continue;

    const isRuin = i % 7 === 0 && ry < -160 && ry > -680;
    dummy.position.set(rx, ry, rz);
    if (isRuin) {
      dummy.rotation.set(rand(-0.22, 0.22), rand(0, Math.PI), rand(-0.22, 0.22));
      dummy.scale.set(rad, rad, rad);
      dummy.updateMatrix();
      ruinTransforms.push(dummy.matrix.clone());
      state.rocks.push({ pos: new THREE.Vector3(rx, ry, rz), r: rad * 0.56 });
    } else {
      dummy.rotation.set(rand(0, Math.PI), rand(0, Math.PI), rand(0, Math.PI));
      const sy = rand(0.75, 1.55);
      dummy.scale.set(rad, rad * sy, rad);
      dummy.updateMatrix();
      if (ry > -260) shallowTransforms.push(dummy.matrix.clone());
      else deepTransforms.push(dummy.matrix.clone());
      state.rocks.push({ pos: new THREE.Vector3(rx, ry, rz), r: rad * 0.86 });
    }
  }

  const addInstanced = (geo, mat, mats) => {
    if (!mats.length) return;
    const im = new THREE.InstancedMesh(geo, mat, mats.length);
    mats.forEach((m, idx) => im.setMatrixAt(idx, m));
    im.instanceMatrix.needsUpdate = true;
    worldGroup.add(im);
  };
  addInstanced(rockGeo, rockMatShallow, shallowTransforms);
  addInstanced(rockGeo, rockMatDeep, deepTransforms);
  addInstanced(ruinGeo, ruinMat, ruinTransforms);

  const isClearOfRocks = (x, y, z, pad = 8) => {
    for (const rk of state.rocks) {
      const dx = x - rk.pos.x;
      const dy = y - rk.pos.y;
      const dz = z - rk.pos.z;
      const lim = rk.r + pad;
      if (dx * dx + dy * dy + dz * dz < lim * lim) return false;
    }
    return true;
  };

  // Instanced Kelp Forests in the Sunlit Shallows (180 stalks, 1 draw call)
  const kelpGeo = new THREE.PlaneGeometry(2.2, 28, 2, 8);
  const kelpMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.65, side: THREE.DoubleSide });
  const kelpCount = 180;
  kelpInstanced = new THREE.InstancedMesh(kelpGeo, kelpMat, kelpCount);
  for (let i = 0; i < kelpCount; i++) {
    const ang = rand(0, Math.PI * 2);
    const dist = Math.sqrt(Math.random()) * (BASIN_RADIUS * 0.82);
    const kx = Math.cos(ang) * dist;
    const kz = Math.sin(ang) * dist;
    const ky = -rand(32, 165);
    const sc = rand(0.7, 1.5);
    const ry = rand(0, Math.PI);
    kelpBaseMatrices.push({ x: kx, y: ky, z: kz, ry, sc, phase: rand(0, Math.PI * 2) });
    dummy.position.set(kx, ky, kz);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    kelpInstanced.setMatrixAt(i, dummy.matrix);
  }
  kelpInstanced.instanceMatrix.needsUpdate = true;
  worldGroup.add(kelpInstanced);

  // 65 Hydrothermal Oxygen Vents across all 5 depth biomes
  const ventChimneyGeo = new THREE.ConeGeometry(4.2, 7.5, 14);
  const ventChimneyMat = new THREE.MeshStandardMaterial({ map: textures.rockTex, bumpMap: textures.rockBump, bumpScale: 1.5, color: 0x334155, roughness: 0.9 });
  const ventGlowGeo = new THREE.SphereGeometry(1.6, 14, 14);
  const ventDepths = [75, 150, 240, 340, 450, 560, 680, 790, 910, 1030];
  ventDepths.forEach(d => {
    const perLayer = d > 600 ? 7 : 6;
    for (let k = 0; k < perLayer; k++) {
      let vx, vy, vz, tries = 0;
      do {
        const a = (k / perLayer) * Math.PI * 2 + rand(-0.4, 0.4);
        const r = rand(40, BASIN_RADIUS * 0.78);
        vx = Math.cos(a) * r;
        vz = Math.sin(a) * r;
        vy = -(d + rand(-22, 22));
        tries++;
      } while (!isClearOfRocks(vx, vy, vz, 10) && tries < 20);
      const chimney = new THREE.Mesh(ventChimneyGeo, ventChimneyMat);
      chimney.position.set(vx, vy, vz);
      worldGroup.add(chimney);
      const ventColor = d > 420 ? 0xf97316 : 0x38bdf8;
      const glow = new THREE.Mesh(ventGlowGeo, new THREE.MeshBasicMaterial({ color: ventColor }));
      glow.position.set(vx, vy + 3.4, vz);
      worldGroup.add(glow);
      state.vents.push({ pos: new THREE.Vector3(vx, vy, vz), timer: rand(0, 0.4), color: ventColor });
    }
  });

  // 12 High-Detail Ancient 3D Relics (no heavy per-relic PointLights for silky mobile FPS; dual glowing halo rings instead)
  RELIC_CATALOG.forEach((rel, idx) => {
    let tx, ty, tz, tries = 0;
    do {
      const a = (idx * 2.15) + rand(-0.45, 0.45);
      const r = idx === 11 ? rand(25, 140) : rand(80, BASIN_RADIUS * 0.76);
      tx = Math.cos(a) * r;
      tz = Math.sin(a) * r;
      ty = -rand(rel.depthRange[0], rel.depthRange[1]) / DEPTH_SCALE;
      tries++;
    } while (!isClearOfRocks(tx, ty, tz, 9) && tries < 30);

    const group = new THREE.Group();
    group.position.set(tx, ty, tz);
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(2.8, 1),
      new THREE.MeshStandardMaterial({
        color: rel.color,
        emissive: rel.color,
        emissiveIntensity: 0.9,
        roughness: 0.12,
        metalness: 0.65
      })
    );
    group.add(core);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(4.4, 0.18, 14, 36),
      new THREE.MeshBasicMaterial({ color: rel.color, transparent: true, opacity: 0.85 })
    );
    group.add(ring);
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(5.2, 16, 16),
      new THREE.MeshBasicMaterial({ color: rel.color, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    group.add(halo);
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

  // 220 Collectible Salvage Crystals spread across all 5 Biomes
  const salvageTypes = [
    { name: 'Reef Pearl', minD: 20, maxD: 185, value: 40, color: 0x7dd3fc, css: '#7dd3fc' },
    { name: 'Amber Coral', minD: 50, maxD: 260, value: 55, color: 0xfbbf24, css: '#fbbf24' },
    { name: 'Cobalt Ore', minD: 180, maxD: 430, value: 90, color: 0x60a5fa, css: '#60a5fa' },
    { name: 'Sunken Doubloons', minD: 240, maxD: 520, value: 115, color: 0xfacc15, css: '#facc15' },
    { name: 'Trench Quartz', minD: 420, maxD: 740, value: 175, color: 0x22d3ee, css: '#22d3ee' },
    { name: 'Abyssal Prism', minD: 700, maxD: 960, value: 250, color: 0xe879f9, css: '#e879f9' },
    { name: 'Core Diamond', minD: 920, maxD: 1085, value: 340, color: 0xfb7185, css: '#fb7185' }
  ];
  const crystalGeo = new THREE.OctahedronGeometry(1.45, 0);
  const salvageMats = salvageTypes.map(st => new THREE.MeshStandardMaterial({
    color: st.color,
    emissive: st.color,
    emissiveIntensity: 0.65,
    roughness: 0.16,
    metalness: 0.5
  }));
  for (let i = 0; i < 220; i++) {
    const sIdx = Math.floor(Math.random() * salvageTypes.length);
    const st = salvageTypes[sIdx];
    let tx, ty, tz, tries = 0;
    do {
      const a = rand(0, Math.PI * 2);
      const r = Math.sqrt(Math.random()) * (BASIN_RADIUS * 0.85);
      tx = Math.cos(a) * r;
      tz = Math.sin(a) * r;
      ty = -rand(st.minD, st.maxD);
      tries++;
    } while (!isClearOfRocks(tx, ty, tz, 7) && tries < 20);
    const mesh = new THREE.Mesh(crystalGeo, salvageMats[sIdx]);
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

  // =========================================================================
  // LIVING OCEAN ECOSYSTEM — Diverse Fish, Rays, Turtles, Sharks & Deep Creatures
  // =========================================================================

  // 1) 220 Diverse Schooling Fish across 5 Species (Clownfish, Yellow Tang, Royal Tang, Parrotfish, Deep Lanternfish)
  const fishSpecies = [
    { name: 'Clownfish', minD: 4, maxD: 120, color: 0xf97316, accent: 0xffffff, scale: [0.95, 1.05, 1.0], speed: 9.5 },
    { name: 'Yellow Tang', minD: 6, maxD: 170, color: 0xfacc15, accent: 0xfef08a, scale: [0.55, 1.45, 1.0], speed: 10.5 },
    { name: 'Royal Blue Tang', minD: 10, maxD: 210, color: 0x2563eb, accent: 0xfde047, scale: [0.6, 1.3, 1.05], speed: 11.5 },
    { name: 'Emerald Parrotfish', minD: 18, maxD: 290, color: 0x10b981, accent: 0x38bdf8, scale: [0.9, 1.15, 1.35], speed: 9.0 },
    { name: 'Lanternfish', minD: 220, maxD: 620, color: 0x38bdf8, accent: 0x67e8f9, scale: [0.7, 0.85, 1.1], speed: 12.0, glow: true }
  ];
  const fishBodyGeo = new THREE.ConeGeometry(0.48, 2.0, 10);
  fishBodyGeo.rotateX(Math.PI / 2);
  const fishTailGeo = new THREE.ConeGeometry(0.46, 0.9, 4);
  fishTailGeo.rotateX(-Math.PI / 2);
  const fishDorsalGeo = new THREE.BoxGeometry(0.08, 0.55, 0.8);
  const fishMats = fishSpecies.map(sp => ({
    body: new THREE.MeshStandardMaterial({
      color: sp.color,
      emissive: sp.glow ? sp.color : sp.color,
      emissiveIntensity: sp.glow ? 0.7 : 0.22,
      roughness: 0.28
    }),
    accent: new THREE.MeshStandardMaterial({
      color: sp.accent,
      emissive: sp.glow ? sp.accent : 0x000000,
      emissiveIntensity: sp.glow ? 0.9 : 0,
      roughness: 0.35
    })
  }));

  // Create 22 coordinated fish schools (10 fish per school = 220 lively fish)
  for (let sc = 0; sc < 22; sc++) {
    const spIdx = sc < 4 ? 0 : sc < 8 ? 1 : sc < 12 ? 2 : sc < 16 ? 3 : 4;
    const sp = fishSpecies[spIdx];
    const sa = rand(0, Math.PI * 2);
    const sr = Math.sqrt(Math.random()) * (BASIN_RADIUS * 0.78);
    const center = new THREE.Vector3(Math.cos(sa) * sr, -rand(sp.minD, sp.maxD), Math.sin(sa) * sr);
    const yaw = rand(0, Math.PI * 2);
    for (let k = 0; k < 10; k++) {
      const group = new THREE.Group();
      const body = new THREE.Mesh(fishBodyGeo, fishMats[spIdx].body);
      body.scale.set(sp.scale[0], sp.scale[1], sp.scale[2]);
      group.add(body);
      const tail = new THREE.Mesh(fishTailGeo, fishMats[spIdx].accent);
      tail.position.z = -1.15 * sp.scale[2];
      group.add(tail);
      const dorsal = new THREE.Mesh(fishDorsalGeo, fishMats[spIdx].accent);
      dorsal.position.set(0, 0.42 * sp.scale[1], -0.1);
      group.add(dorsal);
      group.position.set(
        center.x + rand(-14, 14),
        Math.min(-3, center.y + rand(-6, 6)),
        center.z + rand(-14, 14)
      );
      worldGroup.add(group);
      state.fish.push({
        mesh: group,
        tail,
        species: sp.name,
        home: center.clone(),
        vel: new THREE.Vector3(Math.sin(yaw) * sp.speed, rand(-0.4, 0.4), Math.cos(yaw) * sp.speed),
        maxSpeed: sp.speed,
        minY: -sp.maxD,
        maxY: -Math.max(2.5, sp.minD),
        phase: rand(0, Math.PI * 2)
      });
    }
  }

  // 2) 24 Graceful Manta Rays (Sunlit Shallows & Twilight Shelf — Curious / Peaceful Gliders)
  const rayBodyGeo = new THREE.CylinderGeometry(0.1, 1.3, 4.2, 8);
  rayBodyGeo.rotateX(Math.PI / 2);
  const rayWingGeo = new THREE.ConeGeometry(2.6, 4.8, 4);
  rayWingGeo.scale(1.0, 1.0, 0.14);
  const rayTailGeo = new THREE.CylinderGeometry(0.06, 0.02, 5.2, 6);
  rayTailGeo.rotateX(Math.PI / 2);
  const rayTopMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.35, metalness: 0.15 });
  const rayBellyMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, emissive: 0x0284c7, emissiveIntensity: 0.15, roughness: 0.4 });
  for (let i = 0; i < 24; i++) {
    const group = new THREE.Group();
    const core = new THREE.Mesh(rayBodyGeo, rayTopMat);
    core.scale.set(1.2, 0.38, 1.0);
    group.add(core);
    const wingL = new THREE.Mesh(rayWingGeo, rayTopMat);
    wingL.rotation.z = Math.PI / 2;
    wingL.position.set(-2.3, 0, 0.2);
    group.add(wingL);
    const wingR = new THREE.Mesh(rayWingGeo, rayTopMat);
    wingR.rotation.z = -Math.PI / 2;
    wingR.position.set(2.3, 0, 0.2);
    group.add(wingR);
    const tail = new THREE.Mesh(rayTailGeo, rayBellyMat);
    tail.position.set(0, -0.05, -4.1);
    group.add(tail);
    const a = rand(0, Math.PI * 2);
    const r = rand(35, BASIN_RADIUS * 0.78);
    const ry = -rand(12, 310);
    group.position.set(Math.cos(a) * r, ry, Math.sin(a) * r);
    const sc = rand(0.95, 1.65);
    group.scale.setScalar(sc);
    worldGroup.add(group);
    state.rays.push({
      mesh: group,
      wingL,
      wingR,
      home: group.position.clone(),
      angle: rand(0, Math.PI * 2),
      orbitR: rand(35, 85),
      speed: rand(0.22, 0.38),
      phase: rand(0, Math.PI * 2),
      pinged: 0
    });
  }

  // 3) 22 Calm Sea Turtles (Sunlit Shallows — Leisurely Swimmers that visit the surface!)
  const turtleShellGeo = new THREE.SphereGeometry(1.4, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6);
  const turtleShellMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.55 });
  const turtleSkinMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.45 });
  const turtleHeadGeo = new THREE.SphereGeometry(0.45, 10, 8);
  const turtleFlipperGeo = new THREE.BoxGeometry(1.5, 0.14, 0.55);
  for (let i = 0; i < 22; i++) {
    const group = new THREE.Group();
    const shell = new THREE.Mesh(turtleShellGeo, turtleShellMat);
    shell.scale.set(0.92, 0.55, 1.25);
    group.add(shell);
    const head = new THREE.Mesh(turtleHeadGeo, turtleSkinMat);
    head.position.set(0, 0.1, 1.8);
    group.add(head);
    const flipL = new THREE.Mesh(turtleFlipperGeo, turtleSkinMat);
    flipL.position.set(-1.35, 0, 0.65);
    group.add(flipL);
    const flipR = new THREE.Mesh(turtleFlipperGeo, turtleSkinMat);
    flipR.position.set(1.35, 0, 0.65);
    group.add(flipR);
    const a = rand(0, Math.PI * 2);
    const r = rand(25, BASIN_RADIUS * 0.72);
    const ty = -rand(3, 135);
    group.position.set(Math.cos(a) * r, ty, Math.sin(a) * r);
    worldGroup.add(group);
    state.turtles.push({
      mesh: group,
      flipL,
      flipR,
      home: group.position.clone(),
      vel: new THREE.Vector3(rand(-3, 3), rand(-0.3, 0.3), rand(-3, 3)),
      phase: rand(0, Math.PI * 2),
      pinged: 0
    });
  }

  // 4) 28 Sculpted Sharks (Reef Shark, Hammerhead, Great White — Circling Stalker + Lunge Bite!)
  const sharkBodyGeo = new THREE.CylinderGeometry(0.42, 1.15, 5.2, 14);
  sharkBodyGeo.rotateX(Math.PI / 2);
  const sharkSnoutGeo = new THREE.ConeGeometry(1.12, 2.5, 14);
  sharkSnoutGeo.rotateX(Math.PI / 2);
  const sharkTailBaseGeo = new THREE.ConeGeometry(0.48, 2.6, 10);
  sharkTailBaseGeo.rotateX(-Math.PI / 2);
  const sharkDorsalGeo = new THREE.ConeGeometry(0.65, 1.85, 4);
  const sharkPecGeo = new THREE.BoxGeometry(2.8, 0.14, 0.95);
  const sharkTailFinGeo = new THREE.ConeGeometry(0.85, 2.2, 4);
  const sharkEyeGeo = new THREE.SphereGeometry(0.14, 8, 8);
  const sharkEyeMat = new THREE.MeshBasicMaterial({ color: 0x020617 });
  const sharkTypes = [
    { name: 'Reef Shark', color: 0x64748b, minD: 28, maxD: 210, scale: 1.0, speed: 19, dmg: 18 },
    { name: 'Hammerhead Shark', color: 0x475569, minD: 110, maxD: 360, scale: 1.25, speed: 22, dmg: 22, hammer: true },
    { name: 'Great White Shark', color: 0x334155, minD: 180, maxD: 470, scale: 1.55, speed: 25, dmg: 28 }
  ];
  for (let i = 0; i < 28; i++) {
    const st = sharkTypes[i < 11 ? 0 : i < 20 ? 1 : 2];
    const sMat = new THREE.MeshStandardMaterial({ color: st.color, roughness: 0.32, metalness: 0.2 });
    const bellyMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 });
    const group = new THREE.Group();
    const body = new THREE.Mesh(sharkBodyGeo, sMat);
    group.add(body);
    const belly = new THREE.Mesh(sharkBodyGeo, bellyMat);
    belly.scale.set(0.88, 0.55, 0.96);
    belly.position.y = -0.35;
    group.add(belly);
    const snout = new THREE.Mesh(sharkSnoutGeo, sMat);
    snout.position.z = 3.6;
    group.add(snout);
    if (st.hammer) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.32, 0.55), sMat);
      bar.position.set(0, 0.1, 3.85);
      group.add(bar);
    }
    const dorsal = new THREE.Mesh(sharkDorsalGeo, sMat);
    dorsal.position.set(0, 1.35, 0.4);
    dorsal.rotation.x = -0.32;
    group.add(dorsal);
    const pec = new THREE.Mesh(sharkPecGeo, sMat);
    pec.position.set(0, -0.35, 1.2);
    group.add(pec);
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0, -2.5);
    const tailBase = new THREE.Mesh(sharkTailBaseGeo, sMat);
    tailBase.position.z = -1.2;
    tailPivot.add(tailBase);
    const tailFin = new THREE.Mesh(sharkTailFinGeo, sMat);
    tailFin.scale.set(0.25, 1.2, 0.85);
    tailFin.position.set(0, 0.35, -2.4);
    tailFin.rotation.x = 0.25;
    tailPivot.add(tailFin);
    group.add(tailPivot);
    [-0.7, 0.7].forEach(ex => {
      const eye = new THREE.Mesh(sharkEyeGeo, sharkEyeMat);
      eye.position.set(st.hammer ? ex * 2.1 : ex, 0.28, st.hammer ? 3.9 : 3.2);
      group.add(eye);
    });
    const a = rand(0, Math.PI * 2);
    const r = rand(65, BASIN_RADIUS * 0.82);
    const sy = -rand(st.minD, st.maxD);
    group.position.set(Math.cos(a) * r, sy, Math.sin(a) * r);
    group.scale.setScalar(st.scale);
    worldGroup.add(group);
    state.sharks.push({
      mesh: group,
      tailPivot,
      species: st.name,
      home: group.position.clone(),
      vel: new THREE.Vector3(),
      maxSpeed: st.speed,
      dmg: st.dmg,
      scale: st.scale,
      aiState: 'patrol', // patrol -> circle -> lunge -> recover
      timer: rand(0, 4),
      circleDir: Math.random() < 0.5 ? 1 : -1,
      phase: rand(0, Math.PI * 2),
      pinged: 0
    });
  }

  // 5) 75 High-Detail Bioluminescent Volt Jellies (Passive Drifter -> EMP Shockwave Pulse!)
  const jellyBellGeo = new THREE.SphereGeometry(2.8, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.62);
  const jellyCoreGeo = new THREE.SphereGeometry(1.1, 14, 12);
  const jellyMat = new THREE.MeshPhysicalMaterial({
    color: 0xe879f9,
    emissive: 0xc026d3,
    emissiveIntensity: 0.7,
    transparent: true,
    opacity: 0.78,
    roughness: 0.12
  });
  const jellyCoreMat = new THREE.MeshBasicMaterial({ color: 0xfdf4ff });
  const tentGeo = new THREE.CylinderGeometry(0.09, 0.03, 5.2, 8);
  const tentMat = new THREE.MeshBasicMaterial({ color: 0xf0abfc });
  for (let i = 0; i < 75; i++) {
    const a = rand(0, Math.PI * 2);
    const r = Math.sqrt(Math.random()) * (BASIN_RADIUS * 0.82);
    const jx = Math.cos(a) * r;
    const jz = Math.sin(a) * r;
    const jy = -rand(150, 820);
    const group = new THREE.Group();
    group.position.set(jx, jy, jz);
    group.add(new THREE.Mesh(jellyBellGeo, jellyMat));
    const inner = new THREE.Mesh(jellyCoreGeo, jellyCoreMat);
    inner.position.y = 0.5;
    group.add(inner);
    for (let t = 0; t < 6; t++) {
      const ta = (t / 6) * Math.PI * 2;
      const tent = new THREE.Mesh(tentGeo, tentMat);
      tent.position.set(Math.cos(ta) * 1.25, -2.4, Math.sin(ta) * 1.25);
      group.add(tent);
    }
    worldGroup.add(group);
    state.jellies.push({
      mesh: group,
      basePos: new THREE.Vector3(jx, jy, jz),
      phase: rand(0, Math.PI * 2),
      empCharge: 0,
      empCooldown: rand(0, 2),
      pinged: 0
    });
  }

  // 6) 18 Phantom Giant Squids (Twilight Shelf & Midnight Trench — Shy Jetter + Ink Cloud Ambush!)
  const squidMantleGeo = new THREE.ConeGeometry(1.5, 6.4, 14);
  const squidFinGeo = new THREE.ConeGeometry(2.1, 2.2, 4);
  const squidEyeGeo = new THREE.SphereGeometry(0.42, 12, 10);
  const squidTentGeo = new THREE.CylinderGeometry(0.16, 0.04, 6.2, 8);
  const squidMat = new THREE.MeshStandardMaterial({
    color: 0x9f1239,
    emissive: 0x4c0519,
    emissiveIntensity: 0.45,
    roughness: 0.35
  });
  const squidEyeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  for (let i = 0; i < 18; i++) {
    const group = new THREE.Group();
    const mantle = new THREE.Mesh(squidMantleGeo, squidMat);
    mantle.position.y = 2.6;
    group.add(mantle);
    const fin = new THREE.Mesh(squidFinGeo, squidMat);
    fin.position.y = 4.6;
    fin.scale.set(1.2, 1.0, 0.25);
    group.add(fin);
    [-0.95, 0.95].forEach(ex => {
      const eye = new THREE.Mesh(squidEyeGeo, squidEyeMat);
      eye.position.set(ex, 0.1, 0.85);
      group.add(eye);
    });
    const tentacles = [];
    for (let t = 0; t < 8; t++) {
      const ta = (t / 8) * Math.PI * 2;
      const tent = new THREE.Mesh(squidTentGeo, squidMat);
      tent.position.set(Math.cos(ta) * 0.85, -3.2, Math.sin(ta) * 0.85);
      group.add(tent);
      tentacles.push(tent);
    }
    const a = rand(0, Math.PI * 2);
    const r = rand(80, BASIN_RADIUS * 0.78);
    const qy = -rand(210, 610);
    group.position.set(Math.cos(a) * r, qy, Math.sin(a) * r);
    worldGroup.add(group);
    state.squids.push({
      mesh: group,
      tentacles,
      home: group.position.clone(),
      vel: new THREE.Vector3(),
      inkCooldown: 0,
      jetTimer: 0,
      phase: rand(0, Math.PI * 2),
      pinged: 0
    });
  }

  // 7) 35 High-Detail Abyssal Angler Stalkers (Lure Ambush Predator — Deceptive Cyan Lure -> Crimson Chase!)
  const anglerBodyMat = new THREE.MeshStandardMaterial({
    map: textures.rockTex,
    color: 0x1e1b4b,
    roughness: 0.55,
    metalness: 0.3
  });
  const anglerBodyGeo = new THREE.SphereGeometry(3.1, 20, 16);
  const anglerLureGeo = new THREE.SphereGeometry(0.68, 12, 12);
  const anglerHaloGeo = new THREE.SphereGeometry(1.7, 12, 12);
  const anglerEyeGeo = new THREE.SphereGeometry(0.36, 10, 10);
  const anglerEyeMat = new THREE.MeshBasicMaterial({ color: 0xfb7185 });
  const fangGeo = new THREE.ConeGeometry(0.18, 0.9, 6);
  const fangMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.25 });

  for (let i = 0; i < 35; i++) {
    const a = rand(0, Math.PI * 2);
    const r = Math.sqrt(Math.random()) * (BASIN_RADIUS * 0.8);
    const sx = Math.cos(a) * r;
    const sz = Math.sin(a) * r;
    const sy = -rand(410, MAX_DEPTH_U - 45);
    const group = new THREE.Group();
    group.position.set(sx, sy, sz);
    const body = new THREE.Mesh(anglerBodyGeo, anglerBodyMat);
    body.scale.set(0.85, 0.82, 1.38);
    group.add(body);
    const lureMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const lure = new THREE.Mesh(anglerLureGeo, lureMat);
    lure.position.set(0, 2.5, -4.2);
    group.add(lure);
    const lureHaloMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.24, depthWrite: false, blending: THREE.AdditiveBlending });
    const lureHalo = new THREE.Mesh(anglerHaloGeo, lureHaloMat);
    lureHalo.position.copy(lure.position);
    group.add(lureHalo);
    [-1.1, 1.1].forEach(ex => {
      const eye = new THREE.Mesh(anglerEyeGeo, anglerEyeMat);
      eye.position.set(ex, 0.65, -2.9);
      group.add(eye);
    });
    for (let f = -2; f <= 2; f++) {
      const fang = new THREE.Mesh(fangGeo, fangMat);
      fang.position.set(f * 0.45, -0.75, -3.5 + Math.abs(f) * 0.18);
      group.add(fang);
    }
    worldGroup.add(group);
    state.stalkers.push({
      mesh: group,
      lure,
      lureHalo,
      home: new THREE.Vector3(sx, sy, sz),
      vel: new THREE.Vector3(),
      phase: rand(0, Math.PI * 2),
      alert: 0,
      pinged: 0
    });
  }

  // 8) 10 Spectral Void Serpents (Hadal Abyss, 6,200m–9,800m — 10-Segment Articulated Coiler + Sonic Screech!)
  const serpSegGeo = new THREE.SphereGeometry(1.65, 14, 12);
  const serpFinGeo = new THREE.ConeGeometry(0.55, 2.4, 5);
  const serpHeadMat = new THREE.MeshStandardMaterial({
    color: 0x4c1d95,
    emissive: 0x7c3aed,
    emissiveIntensity: 0.55,
    roughness: 0.22,
    metalness: 0.5
  });
  const serpFinMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.85 });
  for (let i = 0; i < 10; i++) {
    const a = rand(0, Math.PI * 2);
    const r = rand(90, BASIN_RADIUS * 0.72);
    const sy = -rand(620, 960);
    const home = new THREE.Vector3(Math.cos(a) * r, sy, Math.sin(a) * r);
    const head = new THREE.Group();
    head.position.copy(home);
    const skull = new THREE.Mesh(serpSegGeo, serpHeadMat);
    skull.scale.set(1.15, 0.9, 1.65);
    head.add(skull);
    [-0.75, 0.75].forEach(ex => {
      const horn = new THREE.Mesh(serpFinGeo, serpFinMat);
      horn.position.set(ex, 1.4, -0.4);
      horn.rotation.z = ex > 0 ? -0.4 : 0.4;
      head.add(horn);
    });
    worldGroup.add(head);
    const segments = [];
    for (let s = 1; s <= 9; s++) {
      const seg = new THREE.Mesh(serpSegGeo, serpHeadMat);
      const t = 1 - s * 0.085;
      seg.scale.set(t, t * 0.85, t * 1.25);
      seg.position.set(home.x, home.y, home.z + s * 3.1);
      const crest = new THREE.Mesh(serpFinGeo, serpFinMat);
      crest.scale.set(0.65, 0.75, 0.65);
      crest.position.y = 1.3;
      seg.add(crest);
      worldGroup.add(seg);
      segments.push(seg);
    }
    state.serpents.push({
      mesh: head,
      segments,
      home,
      vel: new THREE.Vector3(),
      screechCooldown: rand(1, 4),
      phase: rand(0, Math.PI * 2),
      pinged: 0
    });
  }

  // 9) 4 Colossal Challenger Core Void Leviathans (9,100m–10,900m — Ancient Guardian: Gravity Vortex Pull + Homing Orbs!)
  const levCoreGeo = new THREE.IcosahedronGeometry(5.5, 1);
  const levRingGeo = new THREE.TorusGeometry(8.2, 0.42, 12, 36);
  const levTendrilGeo = new THREE.CylinderGeometry(0.45, 0.08, 12, 8);
  const levMat = new THREE.MeshStandardMaterial({
    color: 0x1e1b4b,
    emissive: 0xdb2777,
    emissiveIntensity: 0.65,
    roughness: 0.18,
    metalness: 0.75
  });
  const levHaloMat = new THREE.MeshBasicMaterial({
    color: 0xf472b6,
    transparent: true,
    opacity: 0.75
  });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + rand(-0.3, 0.3);
    const r = rand(60, 260);
    const ly = -rand(920, 1065);
    const group = new THREE.Group();
    group.position.set(Math.cos(a) * r, ly, Math.sin(a) * r);
    const core = new THREE.Mesh(levCoreGeo, levMat);
    group.add(core);
    const ringA = new THREE.Mesh(levRingGeo, levHaloMat);
    group.add(ringA);
    const ringB = new THREE.Mesh(levRingGeo, new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.6 }));
    ringB.rotation.x = Math.PI / 2;
    group.add(ringB);
    const tendrils = [];
    for (let t = 0; t < 6; t++) {
      const ta = (t / 6) * Math.PI * 2;
      const td = new THREE.Mesh(levTendrilGeo, levMat);
      td.position.set(Math.cos(ta) * 4.2, -7.2, Math.sin(ta) * 4.2);
      group.add(td);
      tendrils.push(td);
    }
    worldGroup.add(group);
    state.leviathans.push({
      mesh: group,
      ringA,
      ringB,
      tendrils,
      home: group.position.clone(),
      orbCooldown: rand(2, 4),
      vortexActive: false,
      phase: rand(0, Math.PI * 2),
      pinged: 0
    });
  }

  // 3,200 Wrapping Marine Snow / Bioluminescent Plankton Particles (always dense around the sub!)
  const pCount = 3200;
  const pPos = new Float32Array(pCount * 3);
  const pSpan = 260;
  for (let i = 0; i < pCount; i++) {
    pPos[i * 3] = rand(-pSpan, pSpan);
    pPos[i * 3 + 1] = rand(-pSpan, pSpan);
    pPos[i * 3 + 2] = rand(-pSpan, pSpan);
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({ color: 0xbae6fd, size: 0.72, transparent: true, opacity: 0.55 });
  planktonPoints = new THREE.Points(pGeo, pMat);
  worldGroup.add(planktonPoints);
}

const bubbleGeo = new THREE.SphereGeometry(0.38, 10, 10);
const bubbleMat = new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.65 });
function spawnBubble(x, y, z, scale = 1, vy = 6) {
  if (state.bubbles.length > 90) return;
  const m = new THREE.Mesh(bubbleGeo, bubbleMat);
  m.position.set(x, y, z);
  m.scale.setScalar(scale);
  worldGroup.add(m);
  state.bubbles.push({ mesh: m, vy, life: 2.2 });
}