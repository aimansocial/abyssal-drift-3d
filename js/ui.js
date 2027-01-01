function showToast(msg, accent = 'cyan') {
const colors = {
cyan: 'border-cyan-400/50 text-cyan-100',
amber: 'border-amber-400/50 text-amber-100',
fuchsia: 'border-fuchsia-400/60 text-fuchsia-100',
rose: 'border-rose-400/60 text-rose-100',
emerald: 'border-emerald-400/50 text-emerald-100'
};
const el = document.createElement('div');
el.className = `glass rounded-2xl px-4 py-2 text-xs font-semibold text-center shadow-lg transition-all duration-300 ${colors[accent] || colors.cyan}`;
el.textContent = msg;
toastContainer.appendChild(el);
setTimeout(() => {
el.style.opacity = '0';
el.style.transform = 'translateY(-8px)';
setTimeout(() => el.remove(), 300);
}, 2600);
}
function addFloatingText(worldPos, text, color = '#67e8f9') {
state.floatingTexts.push({ pos: worldPos.clone(), text, color, life: 1.6, maxLife: 1.6 });
}
function triggerSonar() {
if (state.mode !== 'playing') return;
if (state.sub.sonarCooldown > 0) return;
sound.init();
sound.playSonar();
state.sub.sonarCooldown = 1.6;
const waveMesh = new THREE.Mesh(
new THREE.SphereGeometry(1, 24, 18),
new THREE.MeshBasicMaterial({
color: 0x22d3ee,
wireframe: true,
transparent: true,
opacity: 0.55
})
);
waveMesh.position.copy(state.sub.pos);
worldGroup.add(waveMesh);
state.sonarWaves.push({
origin: state.sub.pos.clone(),
mesh: waveMesh,
r: 2,
maxR: getSonarRangeU()
});
}
function updateHUD() {
const maxO2 = getMaxO2();
const maxHull = getMaxHull();
const o2Pct = Math.max(0, Math.min(100, (state.sub.o2 / maxO2) * 100));
const hullPct = Math.max(0, Math.min(100, (state.sub.hull / maxHull) * 100));
const depth = Math.max(0, Math.round(-state.sub.pos.y * DEPTH_SCALE));
const biome = getBiomeAt(depth);
const overPressure = depth > getSafeDepth();
hudO2Text.textContent = `${Math.round(o2Pct)}%`;
hudO2Bar.style.width = `${o2Pct}%`;
hudO2Bar.className = `h-full rounded-full transition-all duration-150 ${
o2Pct < 25 ? 'bg-gradient-to-r from-rose-500 to-amber-400' : 'bg-gradient-to-r from-cyan-400 to-sky-300'
}`;
hudHullText.textContent = `${Math.round(hullPct)}%`;
hudHullBar.style.width = `${hullPct}%`;
hudHullBar.className = `h-full rounded-full transition-all duration-150 ${
hullPct < 30 ? 'bg-gradient-to-r from-rose-500 to-orange-400' : 'bg-gradient-to-r from-emerald-400 to-teal-300'
}`;
hudBoostBar.style.width = `${Math.max(0, Math.min(100, state.sub.boost))}%`;
hudDepth.textContent = state.sub.surfaced ? '0m · Surface' : `${depth.toLocaleString()}m`;
hudBiome.textContent = state.sub.surfaced ? 'Open Ocean Surface' : biome.name;
hudDepthMobile.textContent = state.sub.surfaced ? 'Surface' : `${depth.toLocaleString()}m`;
hudBiomeMobile.textContent = state.sub.surfaced ? 'Fresh Air' : biome.name;
hudPressureWarn.classList.toggle('hidden', !overPressure);
if (hudSurfaceBadge) hudSurfaceBadge.classList.toggle('hidden', !state.sub.surfaced);
if (hudThreatWarn) {
  hudThreatWarn.textContent = state.threatAlert;
  hudThreatWarn.classList.toggle('hidden', !state.threatAlert);
}
if (hudThreatMobile) {
  hudThreatMobile.textContent = state.threatAlert;
  hudThreatMobile.classList.toggle('hidden', !state.threatAlert);
}
if (inkOverlay) inkOverlay.style.opacity = state.inkBlind > 0 ? Math.min(0.92, state.inkBlind * 0.55).toFixed(2) : '0';
hudCredits.textContent = `${state.credits.toLocaleString()} CR`;
hudCargo.textContent = `${state.cargo.length}/${getCargoCap()}`;
hudRelics.textContent = `${state.discoveredRelics.size}/${RELIC_CATALOG.length}`;
btnDock.classList.toggle('hidden', !state.sub.docked);
dockBanner.classList.toggle('hidden', !state.sub.docked || state.mode !== 'playing');
}
function renderUpgrades() {
upgradeCredits.textContent = `${state.credits.toLocaleString()} CR`;
upgradeList.innerHTML = '';
UPGRADE_DEFS.forEach(u => {
const lvl = state.upgrades[u.key];
const isMax = lvl >= u.maxLvl;
const cost = isMax ? 0 : u.costs[lvl - 1];
const canBuy = !isMax && state.credits >= cost;
const card = document.createElement('div');
card.className = 'rounded-2xl bg-white/5 border border-cyan-500/20 p-3.5 flex items-center justify-between gap-3';
card.innerHTML = `
<div class="flex items-start gap-3">
<div class="w-10 h-10 rounded-xl bg-cyan-400/10 border border-cyan-400/25 flex items-center justify-center text-lg shrink-0">${u.icon}</div>
<div>
<div class="flex items-center gap-2">
<span class="font-bold text-sm text-white">${u.name}</span>
<span class="mono text-[10px] px-1.5 py-0.5 rounded bg-cyan-400/15 text-cyan-300">Lv ${lvl}/${u.maxLvl}</span>
</div>
<div class="text-xs text-slate-400 mt-0.5">${u.desc}</div>
<div class="text-[11px] font-semibold text-emerald-300 mt-1">${u.statLabel(lvl)}</div>
</div>
</div>
<button type="button" data-upgrade="${u.key}" ${!canBuy ? 'disabled' : ''} class="btn-action shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold ${
isMax
? 'bg-emerald-500/20 text-emerald-300 cursor-default'
: canBuy
? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
: 'bg-white/10 text-slate-500 cursor-not-allowed'
}">
${isMax ? 'MAXED' : `${cost} CR`}
</button>
`;
upgradeList.appendChild(card);
});
upgradeList.querySelectorAll('button[data-upgrade]').forEach(btn => {
btn.addEventListener('click', () => {
const key = btn.getAttribute('data-upgrade');
const def = UPGRADE_DEFS.find(d => d.key === key);
const lvl = state.upgrades[key];
if (!def || lvl >= def.maxLvl) return;
const cost = def.costs[lvl - 1];
if (state.credits < cost) return;
state.credits -= cost;
state.upgrades[key] = lvl + 1;
state.sub.o2 = getMaxO2();
state.sub.hull = getMaxHull();
subSpot.distance = getLightDist();
sound.playUpgrade();
renderUpgrades();
updateHUD();
showToast(`${def.name} upgraded to Lv ${lvl + 1}!`, 'emerald');
});
});
}
function openUpgrades() {
state.mode = 'modal';
renderUpgrades();
modalUpgrades.classList.remove('hidden');
modalUpgrades.classList.add('flex');
}
function closeModals() {
modalUpgrades.classList.add('hidden');
modalUpgrades.classList.remove('flex');
modalJournal.classList.add('hidden');
modalJournal.classList.remove('flex');
modalPause.classList.add('hidden');
modalPause.classList.remove('flex');
modalEvent.classList.add('hidden');
modalEvent.classList.remove('flex');
if (state.mode !== 'title') state.mode = 'playing';
}
function renderJournal() {
journalSubtitle.textContent = `${state.discoveredRelics.size} of ${RELIC_CATALOG.length} Deep-Sea Relics Discovered`;
journalMaxDepth.textContent = `Deepest Dive: ${state.maxDepth.toLocaleString()}m`;
journalGrid.innerHTML = '';
RELIC_CATALOG.forEach(rel => {
const found = state.discoveredRelics.has(rel.id);
const card = document.createElement('div');
card.className = `rounded-2xl p-3.5 border ${
found ? 'bg-cyan-950/40 border-cyan-400/35' : 'bg-white/[0.03] border-white/10 opacity-75'
}`;
card.innerHTML = `
<div class="flex items-start gap-3">
<div class="w-10 h-10 rounded-xl flex items-center justify-center text-lg shrink-0 ${
found ? 'bg-white/10' : 'bg-slate-900 text-slate-600'
}">${found ? rel.icon : '?'}</div>
<div class="min-w-0">
<div class="font-bold text-xs text-white truncate">${found ? rel.name : 'Undiscovered Relic'}</div>
<div class="text-[10px] font-semibold uppercase tracking-wider text-cyan-300/80 mt-0.5">${rel.biome} · ${rel.depthRange[0]}–${rel.depthRange[1]}m</div>
<p class="text-[11px] text-slate-400 mt-1 leading-snug">${found ? rel.desc : 'Use Sonar in this biome to locate its 3D signature.'}</p>
</div>
</div>
`;
journalGrid.appendChild(card);
});
}
function openJournal() {
state.mode = 'modal';
renderJournal();
modalJournal.classList.remove('hidden');
modalJournal.classList.add('flex');
}
function openPause() {
if (state.mode !== 'playing') return;
state.mode = 'paused';
modalPause.classList.remove('hidden');
modalPause.classList.add('flex');
}
function triggerEmergencyAscent(reason) {
const lostCount = state.cargo.length;
state.cargo.forEach(item => {
if (item.isRelic) {
const t = state.treasures.find(tr => tr.relicId === item.relicId);
if (t) {
t.collected = false;
t.mesh.visible = true;
}
}
});
state.cargo = [];
state.sub.pos.set(0, -6, 0);
state.sub.vel.set(0, 0, 0);
state.sub.o2 = getMaxO2();
state.sub.hull = getMaxHull();
state.sub.boost = 100;
state.sub.invuln = 1.5;
state.mode = 'modal';
eventIcon.textContent = '🚨';
eventTitle.textContent = 'Emergency Ascent Triggered';
eventDesc.textContent = `${reason} Automated ballast lifted your bathysphere back to the Research Buoy. ${lostCount > 0 ? `${lostCount} unbanked item(s) were jettisoned during ascent.` : 'No cargo was lost.'}`;
eventStats.innerHTML = `
<div><div class="text-slate-400">Credits Safe</div><div class="mono font-bold text-amber-300 mt-0.5">${state.credits} CR</div></div>
<div><div class="text-slate-400">Relics Logged</div><div class="mono font-bold text-fuchsia-300 mt-0.5">${state.discoveredRelics.size}/12</div></div>
`;
modalEvent.classList.remove('hidden');
modalEvent.classList.add('flex');
updateHUD();
}
function showVictoryModal() {
state.victoryShown = true;
state.mode = 'modal';
eventIcon.textContent = '💠';
eventTitle.textContent = 'Abyssal Heart Recovered!';
eventDesc.textContent = 'You reached the 11,000m Challenger Core and brought back its legendary heart. Keep diving to complete your full 12-relic Field Log!';
eventStats.innerHTML = `
<div><div class="text-slate-400">Max Depth</div><div class="mono font-bold text-cyan-300 mt-0.5">${state.maxDepth}m</div></div>
<div><div class="text-slate-400">Relics Found</div><div class="mono font-bold text-fuchsia-300 mt-0.5">${state.discoveredRelics.size}/12</div></div>
<div><div class="text-slate-400">Total Earned</div><div class="mono font-bold text-amber-300 mt-0.5">${state.totalEarned} CR</div></div>
`;
modalEvent.classList.remove('hidden');
modalEvent.classList.add('flex');
}
function resetExpedition() {
state.credits = 0;
state.totalEarned = 0;
state.maxDepth = 0;
state.victoryShown = false;
state.upgrades = { o2: 1, hull: 1, sonar: 1, thruster: 1, cargo: 1 };
state.discoveredRelics = new Set();
state.cargo = [];
state.sub.pos.set(0, -6, 0);
state.sub.vel.set(0, 0, 0);
state.sub.yaw = 0;
state.sub.pitch = 0;
state.sub.o2 = getMaxO2();
state.sub.hull = 100;
state.sub.boost = 100;
state.sub.invuln = 0;
state.sub.docked = true;
subSpot.distance = getLightDist();
generateWorld();
closeModals();
updateHUD();
showToast('New 3D expedition launched!', 'cyan');
}
function toggleCamera() {
state.camMode = state.camMode === 'third' ? 'first' : 'third';
btnCamLabel.textContent = state.camMode === 'third' ? '3rd' : '1st';
subGroup.visible = state.camMode === 'third';
showToast(state.camMode === 'third' ? '3rd-Person Chase Camera' : '1st-Person Cockpit View', 'cyan');
}
function toggleMute() {
sound.setMuted(!sound.muted);
document.getElementById('btn-mute').textContent = sound.muted ? '🔇' : '🔊';
}
window.addEventListener('keydown', e => {
keys[e.code] = true;
if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
if (state.mode === 'playing') e.preventDefault();
}
if (e.code === 'Space' && state.mode === 'playing') triggerSonar();
else if (e.code === 'KeyE' && state.mode === 'playing' && state.sub.docked) openUpgrades();
else if (e.code === 'KeyC' && state.mode === 'playing') toggleCamera();
else if (e.code === 'KeyJ' && (state.mode === 'playing' || state.mode === 'modal')) {
if (modalJournal.classList.contains('flex')) closeModals();
else if (state.mode === 'playing') openJournal();
} else if (e.code === 'KeyM') toggleMute();
else if (e.code === 'Escape') {
if (state.mode === 'playing') openPause();
else if (state.mode === 'paused' || state.mode === 'modal') closeModals();
}
});
window.addEventListener('keyup', e => { keys[e.code] = false; });
const joyZone = document.getElementById('joy-zone');
const joyKnob = document.getElementById('joy-knob');
const joyHint = document.getElementById('joy-hint');
function updateJoyVisual() {
if (!joyKnob) return;
const maxPx = 38;
joyKnob.style.transform = `translate(${touchJoy.dx * maxPx}px, ${touchJoy.dy * maxPx}px)`;
if (joyHint) joyHint.style.opacity = touchJoy.active ? '0' : '1';
}
function handleJoyStart(e, fromPad) {
if (state.mode !== 'playing') return;
if (e.cancelable) e.preventDefault();
sound.init();
for (const t of e.changedTouches) {
if (!touchJoy.active && (fromPad || t.clientX < W * 0.58)) {
touchJoy.active = true;
touchJoy.id = t.identifier;
if (fromPad && joyZone) {
const r = joyZone.getBoundingClientRect();
touchJoy.startX = r.left + r.width / 2;
touchJoy.startY = r.top + r.height / 2;
updateJoyMove(t.clientX, t.clientY);
} else {
touchJoy.startX = t.clientX;
touchJoy.startY = t.clientY;
touchJoy.dx = 0;
touchJoy.dy = 0;
}
updateJoyVisual();
}
}
}
function updateJoyMove(cx, cy) {
const maxDist = 44;
const rx = cx - touchJoy.startX;
const ry = cy - touchJoy.startY;
const dist = Math.hypot(rx, ry);
if (dist > 4) {
const c = Math.min(dist, maxDist) / maxDist;
touchJoy.dx = (rx / dist) * c;
touchJoy.dy = (ry / dist) * c;
} else {
touchJoy.dx = 0;
touchJoy.dy = 0;
}
updateJoyVisual();
}
function handleJoyMove(e) {
if (!touchJoy.active) return;
if (e.cancelable) e.preventDefault();
for (const t of e.changedTouches) {
if (t.identifier === touchJoy.id) {
updateJoyMove(t.clientX, t.clientY);
}
}
}
function endTouch(e) {
for (const t of e.changedTouches) {
if (t.identifier === touchJoy.id) {
touchJoy.active = false;
touchJoy.id = null;
touchJoy.dx = 0;
touchJoy.dy = 0;
updateJoyVisual();
}
}
}
if (joyZone) {
joyZone.addEventListener('touchstart', e => handleJoyStart(e, true), { passive: false });
joyZone.addEventListener('touchmove', handleJoyMove, { passive: false });
joyZone.addEventListener('touchend', endTouch, { passive: false });
joyZone.addEventListener('touchcancel', endTouch, { passive: false });
}
canvas.addEventListener('touchstart', e => handleJoyStart(e, false), { passive: false });
canvas.addEventListener('touchmove', handleJoyMove, { passive: false });
canvas.addEventListener('touchend', endTouch, { passive: false });
canvas.addEventListener('touchcancel', endTouch, { passive: false });
document.getElementById('btn-start').addEventListener('click', () => {
sound.init();
overlayTitle.classList.add('hidden');
hudTop.classList.remove('hidden');
hudMobileDepth.classList.remove('hidden');
touchControls.classList.remove('hidden');
state.mode = 'playing';
updateHUD();
triggerSonar();
});
document.getElementById('btn-dock').addEventListener('click', openUpgrades);
document.getElementById('btn-dock-banner').addEventListener('click', openUpgrades);
document.getElementById('btn-close-upgrades').addEventListener('click', closeModals);
document.getElementById('btn-resume-from-upgrades').addEventListener('click', closeModals);
document.getElementById('btn-cam').addEventListener('click', toggleCamera);
document.getElementById('btn-journal').addEventListener('click', openJournal);
document.getElementById('btn-close-journal').addEventListener('click', closeModals);
document.getElementById('btn-close-journal-bottom').addEventListener('click', closeModals);
document.getElementById('btn-mute').addEventListener('click', toggleMute);
document.getElementById('btn-pause').addEventListener('click', openPause);
document.getElementById('btn-resume').addEventListener('click', closeModals);
document.getElementById('btn-surface-rescue').addEventListener('click', () => {
closeModals();
triggerEmergencyAscent('Manual emergency ballast activated.');
});
document.getElementById('btn-new-expedition').addEventListener('click', resetExpedition);
document.getElementById('btn-event-primary').addEventListener('click', closeModals);
const btnSonarEl = document.getElementById('btn-sonar');
btnSonarEl.addEventListener('touchstart', e => { e.preventDefault(); triggerSonar(); }, { passive: false });
btnSonarEl.addEventListener('click', triggerSonar);
function bindHoldBtn(id, setter) {
const el = document.getElementById(id);
el.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); sound.init(); setter(true); }, { passive: false });
el.addEventListener('touchend', e => { e.preventDefault(); setter(false); }, { passive: false });
el.addEventListener('touchcancel', () => setter(false));
el.addEventListener('mousedown', () => setter(true));
window.addEventListener('mouseup', () => setter(false));
}
bindHoldBtn('btn-boost', v => { boostHeldTouch = v; });
bindHoldBtn('btn-ascend', v => { ascendHeldTouch = v; });
bindHoldBtn('btn-descend', v => { descendHeldTouch = v; });