const BASIN_RADIUS = 880;
const MAX_DEPTH_U = 1100; // 11,000m (Challenger Deep scale, 20x+ larger map area)
const DEPTH_SCALE = 10;
const BIOMES = [
  { name: 'Sunlit Shallows', minD: 0, maxD: 1800, fogHex: 0x0d7a9c, fogDensity: 0.0024, ambHex: 0xa5f3fc, ambInt: 1.15, sunInt: 1.45 },
  { name: 'Twilight Shelf', minD: 1800, maxD: 4200, fogHex: 0x083b6b, fogDensity: 0.0036, ambHex: 0x4b93d6, ambInt: 0.68, sunInt: 0.58 },
  { name: 'Midnight Trench', minD: 4200, maxD: 7000, fogHex: 0x041530, fogDensity: 0.0052, ambHex: 0x1e3a6e, ambInt: 0.38, sunInt: 0.16 },
  { name: 'Hadal Abyss', minD: 7000, maxD: 9400, fogHex: 0x05081a, fogDensity: 0.0064, ambHex: 0x26184a, ambInt: 0.28, sunInt: 0.06 },
  { name: 'Challenger Core', minD: 9400, maxD: 11500, fogHex: 0x090412, fogDensity: 0.0072, ambHex: 0x3b1236, ambInt: 0.26, sunInt: 0.03 }
];
const RELIC_CATALOG = [
  { id: 'r1', name: 'Sunlit Coral Amphora', biome: 'Sunlit Shallows', depthRange: [350, 1100], value: 90, color: 0xfbbf24, css: '#fbbf24', icon: '🏺', desc: 'A salt-encrusted ceramic vessel cradled inside a towering coral spire.' },
  { id: 'r2', name: 'Luminous Nautilus Shell', biome: 'Sunlit Shallows', depthRange: [700, 1450], value: 110, color: 0x38bdf8, css: '#38bdf8', icon: '🐚', desc: 'Iridescent chambers that hum faintly with deep ocean resonance.' },
  { id: 'r3', name: 'Brass Compass Rose', biome: 'Sunlit Shallows', depthRange: [1100, 1750], value: 130, color: 0xf59e0b, css: '#f59e0b', icon: '🧭', desc: 'Recovered from a reef-edge wreck; its needle points straight into the abyss.' },
  { id: 'r4', name: 'Sunken Astrolabe', biome: 'Twilight Shelf', depthRange: [1950, 2900], value: 185, color: 0xfde047, css: '#fde047', icon: '⚙️', desc: 'Intricate celestial rings etched with forgotten Atlantean star charts.' },
  { id: 'r5', name: 'Ghost Jelly Specimen', biome: 'Twilight Shelf', depthRange: [2600, 3550], value: 220, color: 0xc084fc, css: '#c084fc', icon: '🪼', desc: 'A harmless bioluminescent medusa pulsing in harmonic waves.' },
  { id: 'r6', name: 'Twilight Pearl Cluster', biome: 'Twilight Shelf', depthRange: [3300, 4150], value: 260, color: 0x67e8f9, css: '#67e8f9', icon: '🫧', desc: 'Deep-shelf oysters form these cobalt-tinted spheres over centuries.' },
  { id: 'r7', name: 'Trench Crystal Geode', biome: 'Midnight Trench', depthRange: [4400, 5400], value: 340, color: 0x22d3ee, css: '#22d3ee', icon: '💎', desc: 'Formed near volcanic chimneys; glows brightly under long-range sonar.' },
  { id: 'r8', name: 'Black-Box Flight Core', biome: 'Midnight Trench', depthRange: [5200, 6200], value: 390, color: 0xfb7185, css: '#fb7185', icon: '📡', desc: 'An old deep-probe core still transmitting faint encrypted pings.' },
  { id: 'r9', name: 'Leviathan Ivory Fang', biome: 'Midnight Trench', depthRange: [6000, 6900], value: 450, color: 0xe2e8f0, css: '#e2e8f0', icon: '🦷', desc: 'A massive fossilized tooth resting along a basalt canyon wall.' },
  { id: 'r10', name: 'Obsidian Monolith Shard', biome: 'Hadal Abyss', depthRange: [7200, 8400], value: 560, color: 0xa855f7, css: '#a855f7', icon: '🪨', desc: 'Carved volcanic glass etched with geometric bioluminescent ripples.' },
  { id: 'r11', name: 'Starlight Vent Coral', biome: 'Hadal Abyss', depthRange: [8200, 9350], value: 650, color: 0x34d399, css: '#34d399', icon: '🌿', desc: 'A rare chemosynthetic bloom thriving under crushing hadal pressure.' },
  { id: 'r12', name: 'The Abyssal Heart', biome: 'Challenger Core', depthRange: [9900, 10850], value: 1200, color: 0xf472b6, css: '#f472b6', icon: '💠', desc: 'A pulsing crystalline core at the 11,000m bottom of the Challenger Core.' }
];
const UPGRADE_DEFS = [
  { key: 'o2', name: 'Oxygen Tanks', icon: '🫧', desc: 'Increases dive time for deep-basin expeditions.', costs: [120, 260, 480, 820], maxLvl: 5, statLabel: lvl => `${140 + (lvl - 1) * 60}s O₂` },
  { key: 'hull', name: 'Titanium Hull', icon: '🛡️', desc: 'Boosts armor & safe crush depth rating.', costs: [150, 320, 560, 920], maxLvl: 5, statLabel: lvl => `Safe to ${[2400, 4800, 7400, 9600, 11500][lvl - 1].toLocaleString()}m` },
  { key: 'sonar', name: 'Optics & Sonar', icon: '📡', desc: 'Stronger 3D floodlights & ultra-long sonar sweep.', costs: [110, 240, 440, 760], maxLvl: 5, statLabel: lvl => `${(1600 + (lvl - 1) * 650).toLocaleString()}m Ping` },
  { key: 'thruster', name: 'Hydro-Thrusters', icon: '⚡', desc: 'High-speed cruising & rapid boost across the 20x basin.', costs: [130, 280, 500, 850], maxLvl: 5, statLabel: lvl => `${Math.round((1 + (lvl - 1) * 0.25) * 100)}% Speed` },
  { key: 'cargo', name: 'Cargo Bay', icon: '📦', desc: 'Carry more specimens & salvage per dive.', costs: [100, 220, 400, 700], maxLvl: 5, statLabel: lvl => `${6 + (lvl - 1) * 4} Slots` }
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
  playSplash() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const bufSize = Math.floor(this.ctx.sampleRate * 0.32);
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.38));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(680, now);
    filter.frequency.exponentialRampToValueAtTime(240, now + 0.3);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start(now);
  }
  playThreatWarning(kind = 'shark') {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    if (kind === 'emp') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.28);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    } else if (kind === 'screech') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(860, now);
      osc.frequency.exponentialRampToValueAtTime(290, now + 0.45);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    } else if (kind === 'leviathan') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(76, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.65);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(130, now);
      osc.frequency.exponentialRampToValueAtTime(68, now + 0.26);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    }
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.7);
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

function makeTexture(size, drawFn, repeatX = 1, repeatY = 1, maxAniso = 16) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  drawFn(g, size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function createTextures(maxAniso = 16) {
  // 1024x1024 High-Resolution Submarine Titanium Hull
  const subHullTex = makeTexture(1024, (g, s) => {
    const grad = g.createLinearGradient(0, 0, 0, s);
    grad.addColorStop(0, '#fde047');
    grad.addColorStop(0.28, '#fbbf24');
    grad.addColorStop(0.6, '#d97706');
    grad.addColorStop(1, '#78350f');
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
    // Fine brushed metal micro-grain
    for (let y = 0; y < s; y += 2) {
      g.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.065)' : 'rgba(0,0,0,0.055)';
      g.fillRect(0, y, s, 1);
    }
    for (let i = 0; i < 650; i++) {
      const sx = (i * 197) % s;
      const sy = (i * 113) % s;
      const sw = 18 + (i % 54);
      g.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.06)';
      g.fillRect(sx, sy, sw, 1.5);
    }
    // Welded armor plates with beveled edges
    const step = 128;
    for (let x = 0; x < s; x += step) {
      g.strokeStyle = 'rgba(15, 23, 42, 0.65)';
      g.lineWidth = 4;
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, s); g.stroke();
      g.strokeStyle = 'rgba(254, 243, 199, 0.35)';
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(x + 3, 0); g.lineTo(x + 3, s); g.stroke();
    }
    for (let y = 0; y < s; y += step) {
      g.strokeStyle = 'rgba(15, 23, 42, 0.65)';
      g.lineWidth = 4;
      g.beginPath(); g.moveTo(0, y); g.lineTo(s, y); g.stroke();
      g.strokeStyle = 'rgba(254, 243, 199, 0.3)';
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(0, y + 3); g.lineTo(s, y + 3); g.stroke();
    }
    // Countersunk titanium rivets along every seam
    for (let x = 0; x < s; x += step) {
      for (let y = 16; y < s; y += 22) {
        g.fillStyle = '#fef3c7';
        g.beginPath(); g.arc(x + 11, y, 3.2, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#451a03';
        g.beginPath(); g.arc(x + 12, y + 1, 2.2, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#fef3c7';
        g.beginPath(); g.arc(x + step - 11, y, 3.2, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#451a03';
        g.beginPath(); g.arc(x + step - 10, y + 1, 2.2, 0, Math.PI * 2); g.fill();
      }
    }
    // Inspection vents / cooling louvers
    for (let vx = 156; vx < s; vx += 256) {
      g.fillStyle = '#1e293b';
      g.fillRect(vx, s * 0.66, 72, 54);
      g.strokeStyle = '#92400e';
      g.lineWidth = 3;
      g.strokeRect(vx, s * 0.66, 72, 54);
      for (let ly = 8; ly < 50; ly += 9) {
        g.fillStyle = '#020617';
        g.fillRect(vx + 6, s * 0.66 + ly, 60, 4);
      }
    }
    // High-contrast hazard stripe band
    g.fillStyle = '#0f172a';
    g.fillRect(0, s * 0.43, s, 64);
    g.fillStyle = '#fbbf24';
    for (let x = -80; x < s + 80; x += 56) {
      g.beginPath();
      g.moveTo(x, s * 0.43);
      g.lineTo(x + 28, s * 0.43);
      g.lineTo(x + 4, s * 0.43 + 64);
      g.lineTo(x - 24, s * 0.43 + 64);
      g.closePath();
      g.fill();
    }
    // Crisp technical stencils
    g.fillStyle = '#0f172a';
    g.font = 'bold 54px monospace';
    g.fillText('AD-01', 36, s * 0.34);
    g.fillText('HADAL-XI', 548, s * 0.34);
    g.font = 'bold 22px monospace';
    g.fillStyle = 'rgba(15, 23, 42, 0.78)';
    g.fillText('MAX DEPTH 11,000M // TITANIUM CLASS', 38, s * 0.39);
    g.fillText('PRESSURE HULL // DO NOT OBSTRUCT', 550, s * 0.39);
  }, 1, 1, maxAniso);

  const subHullBump = makeTexture(1024, (g, s) => {
    g.fillStyle = '#808080';
    g.fillRect(0, 0, s, s);
    const step = 128;
    g.strokeStyle = '#202020';
    g.lineWidth = 5;
    for (let x = 0; x < s; x += step) {
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, s); g.stroke();
    }
    for (let y = 0; y < s; y += step) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(s, y); g.stroke();
    }
    g.fillStyle = '#f0f0f0';
    for (let x = 0; x < s; x += step) {
      for (let y = 16; y < s; y += 22) {
        g.beginPath(); g.arc(x + 11, y, 3.2, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(x + step - 11, y, 3.2, 0, Math.PI * 2); g.fill();
      }
    }
  }, 1, 1, maxAniso);

  // 1024x1024 Detailed Sedimentary & Coral-Encrusted Reef Rock
  const rockTex = makeTexture(1024, (g, s) => {
    g.fillStyle = '#244557';
    g.fillRect(0, 0, s, s);
    // Layered geological strata
    for (let i = 0; i < 84; i++) {
      const y = (i / 84) * s;
      const h = 6 + (i % 7) * 4;
      g.fillStyle = i % 3 === 0 ? 'rgba(12, 32, 46, 0.58)' : i % 3 === 1 ? 'rgba(66, 122, 140, 0.36)' : 'rgba(34, 72, 92, 0.45)';
      g.beginPath();
      g.moveTo(0, y);
      for (let x = 0; x <= s; x += 64) {
        g.lineTo(x, y + Math.sin(x * 0.015 + i * 0.8) * 9);
      }
      g.lineTo(s, y + h);
      g.lineTo(0, y + h);
      g.closePath();
      g.fill();
    }
    // Fractured rock facets & crevices
    for (let i = 0; i < 1400; i++) {
      const x = (i * 173 + (i % 13) * 31) % s;
      const y = (i * 97 + (i % 11) * 47) % s;
      const r = 4 + (i % 20);
      g.fillStyle = i % 4 === 0 ? 'rgba(165, 228, 240, 0.2)' : i % 4 === 1 ? 'rgba(6, 18, 30, 0.48)' : 'rgba(42, 88, 108, 0.28)';
      g.beginPath();
      g.moveTo(x, y - r);
      g.lineTo(x + r * 1.25, y - r * 0.2);
      g.lineTo(x + r * 0.6, y + r * 0.9);
      g.lineTo(x - r * 0.95, y + r * 0.35);
      g.closePath();
      g.fill();
    }
    // Fine dark fissure cracks
    g.strokeStyle = 'rgba(4, 12, 22, 0.55)';
    g.lineWidth = 2;
    for (let i = 0; i < 45; i++) {
      let cx = (i * 151) % s;
      let cy = (i * 223) % s;
      g.beginPath();
      g.moveTo(cx, cy);
      for (let k = 0; k < 5; k++) {
        cx += ((i * 37 + k * 53) % 54) - 27;
        cy += ((i * 29 + k * 41) % 44) - 10;
        g.lineTo(cx, cy);
      }
      g.stroke();
    }
    // Barnacles & bioluminescent coral polyps
    for (let i = 0; i < 240; i++) {
      const x = (i * 211) % s;
      const y = (i * 139) % s;
      const rad = 2.5 + (i % 6);
      g.fillStyle = i % 3 === 0 ? 'rgba(45, 212, 191, 0.42)' : i % 3 === 1 ? 'rgba(251, 146, 60, 0.36)' : 'rgba(226, 232, 240, 0.3)';
      g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(8, 22, 34, 0.45)';
      g.beginPath(); g.arc(x, y, rad * 0.4, 0, Math.PI * 2); g.fill();
    }
  }, 3, 3, maxAniso);

  const rockBump = makeTexture(1024, (g, s) => {
    g.fillStyle = '#808080';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 1600; i++) {
      const x = (i * 173 + (i % 13) * 31) % s;
      const y = (i * 97 + (i % 11) * 47) % s;
      const r = 4 + (i % 22);
      g.fillStyle = i % 2 === 0 ? '#dadada' : '#242424';
      g.fillRect(x, y, r, r * 0.65);
    }
    g.strokeStyle = '#0c0c0c';
    g.lineWidth = 3;
    for (let i = 0; i < 45; i++) {
      let cx = (i * 151) % s;
      let cy = (i * 223) % s;
      g.beginPath();
      g.moveTo(cx, cy);
      for (let k = 0; k < 5; k++) {
        cx += ((i * 37 + k * 53) % 54) - 27;
        cy += ((i * 29 + k * 41) % 44) - 10;
        g.lineTo(cx, cy);
      }
      g.stroke();
    }
  }, 3, 3, maxAniso);

  // 1024x1024 Carved Atlantean Ruin Masonry + Glowing Runes
  const ruinTex = makeTexture(1024, (g, s) => {
    g.fillStyle = '#335263';
    g.fillRect(0, 0, s, s);
    const rows = 10;
    const rh = s / rows;
    for (let r = 0; r < rows; r++) {
      const cols = 5;
      const cw = s / cols;
      const offset = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const x = c * cw + offset;
        const y = r * rh;
        const shade = 48 + ((r * 11 + c * 17) % 28);
        g.fillStyle = `rgb(${shade}, ${shade + 32}, ${shade + 46})`;
        g.fillRect(x + 4, y + 4, cw - 8, rh - 8);
        // Stone grain speckle
        g.fillStyle = 'rgba(255,255,255,0.06)';
        g.fillRect(x + 8, y + 8, cw - 16, 4);
        // Mortar groove
        g.strokeStyle = '#0f202b';
        g.lineWidth = 6;
        g.strokeRect(x + 3, y + 3, cw - 6, rh - 6);
        // Carved geometric border & rune glyphs
        g.strokeStyle = 'rgba(56, 189, 248, 0.34)';
        g.lineWidth = 2.5;
        g.strokeRect(x + 18, y + 18, cw - 36, rh - 36);
        if ((r + c) % 3 === 0) {
          const cx = x + cw * 0.5;
          const cy = y + rh * 0.5;
          g.strokeStyle = 'rgba(103, 232, 249, 0.55)';
          g.lineWidth = 3;
          g.beginPath();
          g.arc(cx, cy, 16, 0, Math.PI * 2);
          g.moveTo(cx - 24, cy); g.lineTo(cx + 24, cy);
          g.moveTo(cx, cy - 22); g.lineTo(cx, cy + 22);
          g.stroke();
        }
      }
    }
  }, 1, 3, maxAniso);

  // 1024x1024 Abyssal Challenger Core Seabed with Sand Ripples & Magma/Bio Fissures
  const seabedTex = makeTexture(1024, (g, s) => {
    g.fillStyle = '#0a1220';
    g.fillRect(0, 0, s, s);
    // Fine basalt sand ripples
    for (let y = 0; y < s; y += 14) {
      g.strokeStyle = 'rgba(56, 189, 248, 0.14)';
      g.lineWidth = 3;
      g.beginPath();
      for (let x = 0; x <= s; x += 16) {
        const wy = y + Math.sin(x * 0.03 + y * 0.06) * 6;
        if (x === 0) g.moveTo(x, wy); else g.lineTo(x, wy);
      }
      g.stroke();
    }
    // Basalt gravel micro-detail
    for (let i = 0; i < 1800; i++) {
      const px = (i * 257) % s;
      const py = (i * 149) % s;
      g.fillStyle = i % 3 === 0 ? 'rgba(148, 163, 184, 0.12)' : 'rgba(2, 6, 23, 0.45)';
      g.fillRect(px, py, 3 + (i % 5), 3 + (i % 4));
    }
    // Glowing hydrothermal & violet abyssal fissures
    const drawVein = (pts, color, glowColor, width) => {
      g.save();
      g.shadowBlur = 16;
      g.shadowColor = glowColor,
      g.strokeStyle = color;
      g.lineWidth = width;
      g.beginPath();
      pts.forEach((p, idx) => idx === 0 ? g.moveTo(p[0], p[1]) : g.lineTo(p[0], p[1]));
      g.stroke();
      g.restore();
    };
    drawVein([[0, 210], [220, 310], [490, 240], [740, 410], [1024, 340]], 'rgba(192, 132, 252, 0.7)', '#a855f7', 5);
    drawVein([[140, 0], [310, 320], [250, 680], [480, 1024]], 'rgba(34, 211, 238, 0.55)', '#06b6d4', 3.5);
    drawVein([[620, 0], [780, 290], [690, 640], [880, 1024]], 'rgba(251, 146, 60, 0.5)', '#f97316', 3.5);
  }, 24, 24, maxAniso);

  // 1024x1024 High-Resolution Sunlit Water Caustics
  const waterTex = makeTexture(1024, (g, s) => {
    const grad = g.createLinearGradient(0, 0, s, s);
    grad.addColorStop(0, '#0284c7');
    grad.addColorStop(0.5, '#0ea5e9');
    grad.addColorStop(1, '#0369a1');
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 90; i++) {
      const cx = (i * 137) % s;
      const cy = (i * 193) % s;
      const rad = 28 + (i % 7) * 18;
      g.strokeStyle = i % 2 === 0 ? 'rgba(224, 242, 254, 0.62)' : 'rgba(125, 211, 252, 0.35)';
      g.lineWidth = i % 2 === 0 ? 3.5 : 2;
      g.beginPath();
      g.arc(cx, cy, rad, 0, Math.PI * 2);
      g.stroke();
    }
  }, 22, 22, maxAniso);

  // 512x512 High-Res Surface Research Buoy Texture
  const buoyTex = makeTexture(512, (g, s) => {
    g.fillStyle = '#ea580c';
    g.fillRect(0, 0, s, s);
    g.fillStyle = '#f8fafc';
    g.fillRect(0, s * 0.34, s, s * 0.28);
    g.fillStyle = '#0f172a';
    g.fillRect(0, s * 0.62, s, 16);
    g.fillRect(0, s * 0.34 - 16, s, 16);
    g.fillStyle = '#0f172a';
    g.font = 'bold 40px monospace';
    g.fillText('BASE-01', 42, s * 0.51);
    g.fillText('DOCK', 310, s * 0.51);
  }, 1, 1, maxAniso);

  // 1024x512 Sunlit Ocean Sky Dome Texture (visible when breaching the water surface)
  const skyTex = makeTexture(1024, (g, s) => {
    const grad = g.createLinearGradient(0, 0, 0, s);
    grad.addColorStop(0.0, '#0c4a6e');
    grad.addColorStop(0.24, '#0284c7');
    grad.addColorStop(0.46, '#7dd3fc');
    grad.addColorStop(0.51, '#e0f2fe');
    grad.addColorStop(0.56, '#0d7a9c');
    grad.addColorStop(1.0, '#042f4b');
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
    // Soft sunlit cloud wisps in upper hemisphere
    for (let i = 0; i < 65; i++) {
      const cx = (i * 179 + (i % 7) * 41) % s;
      const cy = s * (0.14 + ((i * 53) % 30) * 0.011);
      const rx = 42 + (i % 6) * 26;
      const ry = 10 + (i % 4) * 7;
      const cg = g.createRadialGradient(cx, cy, 4, cx, cy, rx);
      cg.addColorStyle: cg.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
      cg.addColorStop(0.6, 'rgba(224, 242, 254, 0.14)');
      cg.addColorStop(1, 'rgba(224, 242, 254, 0)');
      g.fillStyle = cg;
      g.beginPath();
      g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      g.fill();
    }
    // Warm sun glow near horizon
    const sunGrad = g.createRadialGradient(s * 0.28, s * 0.34, 8, s * 0.28, s * 0.34, 150);
    sunGrad.addColorStop(0, 'rgba(255, 253, 235, 0.95)');
    sunGrad.addColorStop(0.25, 'rgba(254, 240, 138, 0.45)');
    sunGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
    g.fillStyle = sunGrad;
    g.fillRect(0, 0, s, s * 0.55);
  }, 1, 1, maxAniso);

  return { subHullTex, subHullBump, rockTex, rockBump, ruinTex, seabedTex, waterTex, buoyTex, skyTex };
}