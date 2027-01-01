const BASIN_RADIUS = 195;
const MAX_DEPTH_U = 400; // 4,000m
const DEPTH_SCALE = 10;
const BIOMES = [
{ name: 'Sunlit Shallows', minD: 0, maxD: 850, fogHex: 0x0d7a9c, fogDensity: 0.0052, ambHex: 0x99e9ff, ambInt: 1.05, sunInt: 1.35 },
{ name: 'Twilight Shelf', minD: 850, maxD: 1850, fogHex: 0x083b6b, fogDensity: 0.0078, ambHex: 0x4b93d6, ambInt: 0.62, sunInt: 0.55 },
{ name: 'Midnight Trench', minD: 1850, maxD: 3000, fogHex: 0x041530, fogDensity: 0.0115, ambHex: 0x1e3a6e, ambInt: 0.34, sunInt: 0.14 },
{ name: 'Hadal Abyss', minD: 3000, maxD: 4300, fogHex: 0x030714, fogDensity: 0.0135, ambHex: 0x1c1438, ambInt: 0.24, sunInt: 0.05 }
];
const RELIC_CATALOG = [
{ id: 'r1', name: 'Sunlit Coral Amphora', biome: 'Sunlit Shallows', depthRange: [180, 560], value: 80, color: 0xfbbf24, css: '#fbbf24', icon: '🏺', desc: 'A salt-encrusted ceramic vessel cradled inside a sunlit coral ridge.' },
{ id: 'r2', name: 'Luminous Nautilus Shell', biome: 'Sunlit Shallows', depthRange: [300, 680], value: 95, color: 0x38bdf8, css: '#38bdf8', icon: '🐚', desc: 'Iridescent chambers that still hum faintly with ocean resonance.' },
{ id: 'r3', name: 'Brass Compass Rose', biome: 'Sunlit Shallows', depthRange: [480, 810], value: 110, color: 0xf59e0b, css: '#f59e0b', icon: '🧭', desc: 'Recovered from a shallow-water wreck; its needle points straight down.' },
{ id: 'r4', name: 'Sunken Astrolabe', biome: 'Twilight Shelf', depthRange: [940, 1340], value: 165, color: 0xfde047, css: '#fde047', icon: '⚙️', desc: 'Intricate celestial rings etched with forgotten star charts.' },
{ id: 'r5', name: 'Ghost Jelly Specimen', biome: 'Twilight Shelf', depthRange: [1150, 1580], value: 190, color: 0xc084fc, css: '#c084fc', icon: '🪼', desc: 'A harmless bioluminescent medusa pulsing in harmonic waves.' },
{ id: 'r6', name: 'Twilight Pearl Cluster', biome: 'Twilight Shelf', depthRange: [1420, 1800], value: 220, color: 0x67e8f9, css: '#67e8f9', icon: '🫧', desc: 'Deep-shelf oysters form these cobalt-tinted spheres over centuries.' },
{ id: 'r7', name: 'Trench Crystal Geode', biome: 'Midnight Trench', depthRange: [1950, 2380], value: 300, color: 0x22d3ee, css: '#22d3ee', icon: '💎', desc: 'Formed near hydrothermal vents; glows brightly under sonar sweeps.' },
{ id: 'r8', name: 'Black-Box Flight Core', biome: 'Midnight Trench', depthRange: [2160, 2650], value: 330, color: 0xfb7185, css: '#fb7185', icon: '📡', desc: 'An old research drone core still transmitting faint encrypted pings.' },
{ id: 'r9', name: 'Leviathan Ivory Fang', biome: 'Midnight Trench', depthRange: [2480, 2940], value: 380, color: 0xe2e8f0, css: '#e2e8f0', icon: '🦷', desc: 'A massive fossilized tooth resting on a basalt ledge.' },
{ id: 'r10', name: 'Obsidian Monolith Shard', biome: 'Hadal Abyss', depthRange: [3120, 3550], value: 480, color: 0xa855f7, css: '#a855f7', icon: '🪨', desc: 'Carved volcanic glass etched with geometric ripples.' },
{ id: 'r11', name: 'Starlight Vent Coral', biome: 'Hadal Abyss', depthRange: [3380, 3820], value: 540, color: 0x34d399, css: '#34d399', icon: '🌿', desc: 'A rare chemosynthetic bloom thriving in crushing abyssal pressure.' },
{ id: 'r12', name: 'The Abyssal Heart', biome: 'Hadal Abyss', depthRange: [3760, 3940], value: 900, color: 0xf472b6, css: '#f472b6', icon: '💠', desc: 'A pulsing crystalline core at the bottom of the world. The ultimate prize.' }
];
const UPGRADE_DEFS = [
{ key: 'o2', name: 'Oxygen Tanks', icon: '🫧', desc: 'Increases dive time before needing air.', costs: [120, 260, 480, 820], maxLvl: 5, statLabel: lvl => `${100 + (lvl - 1) * 45}s O₂` },
{ key: 'hull', name: 'Titanium Hull', icon: '🛡️', desc: 'Boosts armor & safe crush depth rating.', costs: [150, 320, 560, 920], maxLvl: 5, statLabel: lvl => `Safe to ${[1200, 2100, 3100, 3800, 4500][lvl - 1]}m` },
{ key: 'sonar', name: 'Optics & Sonar', icon: '📡', desc: 'Brighter 3D floodlights & longer sonar sweep.', costs: [110, 240, 440, 760], maxLvl: 5, statLabel: lvl => `${700 + (lvl - 1) * 260}m Ping` },
{ key: 'thruster', name: 'Hydro-Thrusters', icon: '⚡', desc: 'Faster cruising speed & quicker boost.', costs: [130, 280, 500, 850], maxLvl: 5, statLabel: lvl => `${Math.round((1 + (lvl - 1) * 0.16) * 100)}% Speed` },
{ key: 'cargo', name: 'Cargo Bay', icon: '📦', desc: 'Carry more specimens & salvage per dive.', costs: [100, 220, 400, 700], maxLvl: 5, statLabel: lvl => `${5 + (lvl - 1) * 3} Slots` }
];
class SoundEngine {
constructor() {
this.ctx = null;
this.muted = false;
this.ambientGain = null;
this.started = false;
}
init() {
if (this.started) {
if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
return;
}
try {
const AudioCtx = window.AudioContext || window.webkitAudioContext;
if (!AudioCtx) return;
this.ctx = new AudioCtx();
this.started = true;
const osc = this.ctx.createOscillator();
const filter = this.ctx.createBiquadFilter();
this.ambientGain = this.ctx.createGain();
osc.type = 'sine';
osc.frequency.value = 52;
filter.type = 'lowpass';
filter.frequency.value = 135;
this.ambientGain.gain.value = this.muted ? 0 : 0.035;
osc.connect(filter);
filter.connect(this.ambientGain);
this.ambientGain.connect(this.ctx.destination);
osc.start();
} catch (_) {}
}
setMuted(m) {
this.muted = m;
if (this.ambientGain && this.ctx) {
this.ambientGain.gain.setTargetAtTime(m ? 0 : 0.035, this.ctx.currentTime, 0.1);
}
}
playSonar() {
if (this.muted || !this.ctx) return;
const now = this.ctx.currentTime;
[0, 0.32].forEach((delay, idx) => {
const osc = this.ctx.createOscillator();
const gain = this.ctx.createGain();
osc.type = 'sine';
osc.frequency.setValueAtTime(idx === 0 ? 1180 : 1140, now + delay);
osc.frequency.exponentialRampToValueAtTime(840, now + delay + 0.55);
gain.gain.setValueAtTime(0.001, now + delay);
gain.gain.linearRampToValueAtTime(idx === 0 ? 0.13 : 0.045, now + delay + 0.02);
gain.gain.exponentialRampToValueAtTime(0.0008, now + delay + 0.75);
osc.connect(gain);
gain.connect(this.ctx.destination);
osc.start(now + delay);
osc.stop(now + delay + 0.8);
});
}
playCollect(isRelic = false) {
if (this.muted || !this.ctx) return;
const now = this.ctx.currentTime;
const notes = isRelic ? [523.25, 659.25, 783.99, 1046.5] : [587.33, 880];
notes.forEach((freq, i) => {
const osc = this.ctx.createOscillator();
const gain = this.ctx.createGain();
osc.type = isRelic ? 'triangle' : 'sine';
osc.frequency.setValueAtTime(freq, now + i * 0.07);
gain.gain.setValueAtTime(0.001, now + i * 0.07);
gain.gain.linearRampToValueAtTime(isRelic ? 0.12 : 0.09, now + i * 0.07 + 0.015);
gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.35);
osc.connect(gain);
gain.connect(this.ctx.destination);
osc.start(now + i * 0.07);
osc.stop(now + i * 0.07 + 0.4);
});
}
playBubble() {
if (this.muted || !this.ctx) return;
const now = this.ctx.currentTime;
const osc = this.ctx.createOscillator();
const gain = this.ctx.createGain();
osc.type = 'sine';
osc.frequency.setValueAtTime(280 + Math.random() * 140, now);
osc.frequency.exponentialRampToValueAtTime(640 + Math.random() * 180, now + 0.09);
gain.gain.setValueAtTime(0.045, now);
gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
osc.connect(gain);
gain.connect(this.ctx.destination);
osc.start(now);
osc.stop(now + 0.11);
}
playHit() {
if (this.muted || !this.ctx) return;
const now = this.ctx.currentTime;
const osc = this.ctx.createOscillator();
const gain = this.ctx.createGain();
osc.type = 'sawtooth';
osc.frequency.setValueAtTime(140, now);
osc.frequency.exponentialRampToValueAtTime(42, now + 0.22);
gain.gain.setValueAtTime(0.13, now);
gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
osc.connect(gain);
gain.connect(this.ctx.destination);
osc.start(now);
osc.stop(now + 0.25);
}
playUpgrade() {
if (this.muted || !this.ctx) return;
const now = this.ctx.currentTime;
[440, 554.37, 659.25].forEach((f, i) => {
const osc = this.ctx.createOscillator();
const gain = this.ctx.createGain();
osc.type = 'sine';
osc.frequency.value = f;
gain.gain.setValueAtTime(0.09, now + i * 0.06);
gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.24);
osc.connect(gain);
gain.connect(this.ctx.destination);
osc.start(now + i * 0.06);
osc.stop(now + i * 0.06 + 0.25);
});
}
}
const sound = new SoundEngine();
function makeTexture(size, drawFn, repeatX = 1, repeatY = 1) {
const c = document.createElement('canvas');
c.width = size;
c.height = size;
const g = c.getContext('2d');
drawFn(g, size);
const tex = new THREE.CanvasTexture(c);
tex.wrapS = THREE.RepeatWrapping;
tex.wrapT = THREE.RepeatWrapping;
tex.repeat.set(repeatX, repeatY);
tex.anisotropy = 8;
tex.needsUpdate = true;
return tex;
}
function createTextures() {
const subHullTex = makeTexture(512, (g, s) => {
const grad = g.createLinearGradient(0, 0, 0, s);
grad.addColorStop(0, '#fcd34d');
grad.addColorStop(0.45, '#f59e0b');
grad.addColorStop(1, '#b45309');
g.fillStyle = grad;
g.fillRect(0, 0, s, s);
for (let y = 0; y < s; y += 2) {
g.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)';
g.fillRect(0, y, s, 1);
}
g.strokeStyle = 'rgba(30, 20, 10, 0.55)';
g.lineWidth = 3;
for (let x = 0; x < s; x += 128) {
g.beginPath(); g.moveTo(x, 0); g.lineTo(x, s); g.stroke();
}
for (let y = 0; y < s; y += 128) {
g.beginPath(); g.moveTo(0, y); g.lineTo(s, y); g.stroke();
}
for (let x = 0; x < s; x += 128) {
for (let y = 16; y < s; y += 24) {
g.fillStyle = '#fef3c7';
g.beginPath(); g.arc(x + 9, y, 2.5, 0, Math.PI * 2); g.fill();
g.fillStyle = '#451a03';
g.beginPath(); g.arc(x + 10, y + 1, 1.8, 0, Math.PI * 2); g.fill();
}
}
g.fillStyle = '#0f172a';
g.fillRect(0, s * 0.44, s, 34);
g.fillStyle = '#fbbf24';
for (let x = -40; x < s + 40; x += 36) {
g.beginPath();
g.moveTo(x, s * 0.44);
g.lineTo(x + 18, s * 0.44);
g.lineTo(x + 4, s * 0.44 + 34);
g.lineTo(x - 14, s * 0.44 + 34);
g.closePath();
g.fill();
}
g.fillStyle = '#0f172a';
g.font = 'bold 34px monospace';
g.fillText('AD-01', 24, s * 0.36);
g.fillText('DEEP', 278, s * 0.36);
});
const rockTex = makeTexture(512, (g, s) => {
g.fillStyle = '#2b4c5e';
g.fillRect(0, 0, s, s);
for (let i = 0; i < 42; i++) {
const y = (i / 42) * s;
const h = 8 + (i % 5) * 4;
g.fillStyle = i % 2 === 0 ? 'rgba(18, 42, 58, 0.55)' : 'rgba(65, 115, 130, 0.35)';
g.fillRect(0, y, s, h);
}
for (let i = 0; i < 450; i++) {
const x = (i * 97) % s;
const y = (i * 53 + (i % 7) * 19) % s;
const r = 3 + (i % 12);
g.fillStyle = i % 3 === 0 ? 'rgba(165, 225, 235, 0.22)' : 'rgba(8, 22, 34, 0.42)';
g.beginPath();
g.moveTo(x, y - r);
g.lineTo(x + r * 1.2, y);
g.lineTo(x, y + r * 0.8);
g.lineTo(x - r, y + r * 0.2);
g.closePath();
g.fill();
}
for (let i = 0; i < 90; i++) {
const x = (i * 131) % s;
const y = (i * 89) % s;
g.fillStyle = i % 2 === 0 ? 'rgba(45, 212, 191, 0.35)' : 'rgba(251, 146, 60, 0.32)';
g.beginPath(); g.arc(x, y, 2.5 + (i % 4), 0, Math.PI * 2); g.fill();
}
}, 2, 2);
const rockBump = makeTexture(512, (g, s) => {
g.fillStyle = '#808080';
g.fillRect(0, 0, s, s);
for (let i = 0; i < 500; i++) {
const x = (i * 97) % s;
const y = (i * 53 + (i % 7) * 19) % s;
const r = 4 + (i % 14);
g.fillStyle = i % 2 === 0 ? '#d4d4d4' : '#262626';
g.fillRect(x, y, r, r * 0.6);
}
}, 2, 2);
const ruinTex = makeTexture(512, (g, s) => {
g.fillStyle = '#3b5b6b';
g.fillRect(0, 0, s, s);
const rows = 8;
const rh = s / rows;
for (let r = 0; r < rows; r++) {
const cols = 4;
const cw = s / cols;
const offset = (r % 2) * (cw * 0.5);
for (let c = -1; c <= cols; c++) {
const x = c * cw + offset;
const y = r * rh;
const shade = 52 + ((r * 7 + c * 13) % 24);
g.fillStyle = `rgb(${shade}, ${shade + 32}, ${shade + 44})`;
g.fillRect(x + 3, y + 3, cw - 6, rh - 6);
g.strokeStyle = '#142630';
g.lineWidth = 4;
g.strokeRect(x + 2, y + 2, cw - 4, rh - 4);
g.strokeStyle = 'rgba(125, 211, 252, 0.25)';
g.lineWidth = 2;
g.strokeRect(x + 14, y + 14, cw - 28, rh - 28);
}
}
}, 1, 2);
const seabedTex = makeTexture(512, (g, s) => {
g.fillStyle = '#0c1626';
g.fillRect(0, 0, s, s);
for (let y = 0; y < s; y += 16) {
g.strokeStyle = 'rgba(56, 189, 248, 0.14)';
g.lineWidth = 3;
g.beginPath();
for (let x = 0; x <= s; x += 16) {
const wy = y + Math.sin(x * 0.05 + y * 0.1) * 5;
if (x === 0) g.moveTo(x, wy); else g.lineTo(x, wy);
}
g.stroke();
}
g.strokeStyle = 'rgba(168, 85, 247, 0.55)';
g.lineWidth = 4;
g.beginPath();
g.moveTo(0, 120); g.lineTo(140, 190); g.lineTo(290, 145); g.lineTo(420, 240); g.lineTo(512, 210);
g.stroke();
g.strokeStyle = 'rgba(34, 211, 238, 0.45)';
g.lineWidth = 2;
g.beginPath();
g.moveTo(80, 0); g.lineTo(160, 200); g.lineTo(120, 380); g.lineTo(240, 512);
g.stroke();
}, 8, 8);
const waterTex = makeTexture(512, (g, s) => {
g.fillStyle = '#0ea5e9';
g.fillRect(0, 0, s, s);
g.strokeStyle = 'rgba(224, 242, 254, 0.65)';
g.lineWidth = 3;
for (let i = 0; i < 36; i++) {
const cx = (i * 83) % s;
const cy = (i * 127) % s;
const rad = 24 + (i % 5) * 14;
g.beginPath();
g.arc(cx, cy, rad, 0, Math.PI * 2);
g.stroke();
}
}, 6, 6);
const buoyTex = makeTexture(256, (g, s) => {
g.fillStyle = '#f97316';
g.fillRect(0, 0, s, s);
g.fillStyle = '#f8fafc';
g.fillRect(0, s * 0.35, s, s * 0.25);
g.fillStyle = '#0f172a';
g.fillRect(0, s * 0.6, s, 10);
g.fillRect(0, s * 0.35 - 10, s, 10);
});
return { subHullTex, rockTex, rockBump, ruinTex, seabedTex, waterTex, buoyTex };
}