const tmpFogColor = new THREE.Color();
const tmpAmbColor = new THREE.Color();
function updateEnvironmentByDepth(depth) {
const b = getBiomeAt(depth);
tmpFogColor.setHex(b.fogHex);
tmpAmbColor.setHex(b.ambHex);
scene.fog.color.lerp(tmpFogColor, 0.05);
scene.background.lerp(tmpFogColor, 0.05);
scene.fog.density += (b.fogDensity - scene.fog.density) * 0.05;
ambientLight.color.lerp(tmpAmbColor, 0.05);
ambientLight.intensity += (b.ambInt - ambientLight.intensity) * 0.05;
sunLight.intensity += (b.sunInt - sunLight.intensity) * 0.05;
const deepFactor = Math.min(1, depth / 2200);
beamMat.opacity = 0.06 + deepFactor * 0.14;
}
function update(dt) {
state.time += dt;
const sub = state.sub;
if (waterSurfaceMesh) {
textures.waterTex.offset.x = state.time * 0.03;
textures.waterTex.offset.y = state.time * 0.02;
}
if (buoyBeaconMesh) {
buoyBeaconMesh.material.color.setHex(Math.sin(state.time * 4.5) > 0 ? 0x38bdf8 : 0x0369a1);
}
if (dockRingMesh) {
dockRingMesh.rotation.z = state.time * 0.5;
}
for (const k of state.kelp) {
k.mesh.rotation.z = Math.sin(state.time * 1.4 + k.phase) * 0.16;
}
if (state.mode === 'title') {
const a = state.time * 0.18;
camera.position.set(Math.sin(a) * 26, -12 + Math.sin(state.time * 0.4) * 3, Math.cos(a) * 26);
camera.lookAt(0, -14, 0);
subGroup.position.set(0, -12 + Math.sin(state.time * 1.2) * 0.8, 0);
subGroup.rotation.set(0, state.time * 0.35, 0);
propGroup.rotation.z += dt * 10;
updateEnvironmentByDepth(140);
return;
}
if (state.mode !== 'playing') return;
let forwardIn = 0;
let turnIn = 0;
let vertIn = 0;
if (keys['KeyW']) forwardIn += 1;
if (keys['KeyS']) forwardIn -= 1;
if (keys['KeyA'] || keys['ArrowLeft']) turnIn += 1;
if (keys['KeyD'] || keys['ArrowRight']) turnIn -= 1;
if (keys['KeyR'] || keys['ArrowUp'] || ascendHeldTouch) vertIn += 1;
if (keys['KeyF'] || keys['ArrowDown'] || descendHeldTouch) vertIn -= 1;
if (touchJoy.active) {
turnIn -= touchJoy.dx;
forwardIn -= touchJoy.dy;
}
const hasMove = Math.abs(forwardIn) > 0.05 || Math.abs(vertIn) > 0.05;
const boosting = (keys['ShiftLeft'] || keys['ShiftRight'] || boostHeldTouch) && sub.boost > 4 && hasMove;
if (boosting) sub.boost = Math.max(0, sub.boost - 34 * dt);
else sub.boost = Math.min(100, sub.boost + 18 * dt);
sub.yaw += turnIn * 1.85 * dt;
const thrust = (boosting ? 54 : 31) * getSpeedMult();
const fx = -Math.sin(sub.yaw);
const fz = -Math.cos(sub.yaw);
sub.vel.x += fx * forwardIn * thrust * dt;
sub.vel.z += fz * forwardIn * thrust * dt;
sub.vel.y += vertIn * (boosting ? 42 : 25) * getSpeedMult() * dt;
const drag = Math.pow(0.12, dt);
sub.vel.multiplyScalar(drag);
sub.pos.addScaledVector(sub.vel, dt);
const horizDist = Math.hypot(sub.pos.x, sub.pos.z);
if (horizDist > BASIN_RADIUS) {
sub.pos.x = (sub.pos.x / horizDist) * BASIN_RADIUS;
sub.pos.z = (sub.pos.z / horizDist) * BASIN_RADIUS;
}
sub.pos.y = Math.max(-(MAX_DEPTH_U - 5), Math.min(-2.5, sub.pos.y));
const targetPitch = Math.max(-0.42, Math.min(0.42, sub.vel.y * 0.025));
const targetRoll = Math.max(-0.32, Math.min(0.32, turnIn * 0.25));
sub.pitch += (targetPitch - sub.pitch) * Math.min(1, dt * 6);
sub.roll += (targetRoll - sub.roll) * Math.min(1, dt * 6);
subGroup.position.copy(sub.pos);
subGroup.rotation.order = 'YXZ';
subGroup.rotation.set(sub.pitch, sub.yaw, sub.roll);
propGroup.rotation.z += dt * (hasMove ? (boosting ? 32 : 18) : 5);
if (hasMove && Math.random() < (boosting ? 0.65 : 0.28)) {
const sternX = sub.pos.x - fx * 3.1 + rand(-0.4, 0.4);
const sternY = sub.pos.y + rand(-0.3, 0.3);
const sternZ = sub.pos.z - fz * 3.1 + rand(-0.4, 0.4);
spawnBubble(sternX, sternY, sternZ, boosting ? 1.15 : 0.75, 4.5);
}
for (const rk of state.rocks) {
const dx = sub.pos.x - rk.pos.x;
const dy = sub.pos.y - rk.pos.y;
const dz = sub.pos.z - rk.pos.z;
const dist = Math.hypot(dx, dy, dz);
const minDist = rk.r + 2.3;
if (dist < minDist && dist > 0.01) {
const nx = dx / dist, ny = dy / dist, nz = dz / dist;
sub.pos.set(rk.pos.x + nx * minDist, rk.pos.y + ny * minDist, rk.pos.z + nz * minDist);
const impact = -(sub.vel.x * nx + sub.vel.y * ny + sub.vel.z * nz);
sub.vel.x += nx * Math.max(8, impact * 1.4);
sub.vel.y += ny * Math.max(8, impact * 1.4);
sub.vel.z += nz * Math.max(8, impact * 1.4);
if (impact > 18 && sub.invuln <= 0) {
sub.hull = Math.max(0, sub.hull - 8);
sub.invuln = 0.6;
state.camShake = 0.65;
sound.playHit();
}
}
}
const depth = Math.max(0, Math.round(-sub.pos.y * DEPTH_SCALE));
if (depth > state.maxDepth) state.maxDepth = depth;
updateEnvironmentByDepth(depth);
const distToDock = Math.hypot(sub.pos.x, sub.pos.y + 6, sub.pos.z);
const wasDocked = sub.docked;
sub.docked = distToDock < 14;
if (sub.docked) {
sub.o2 = Math.min(getMaxO2(), sub.o2 + 95 * dt);
sub.hull = Math.min(getMaxHull(), sub.hull + 65 * dt);
if (state.cargo.length > 0) {
let payout = 0;
let foundHeart = false;
state.cargo.forEach(item => {
payout += item.value;
if (item.isRelic) {
state.discoveredRelics.add(item.relicId);
if (item.relicId === 'r12') foundHeart = true;
}
});
state.credits += payout;
state.totalEarned += payout;
const count = state.cargo.length;
state.cargo = [];
sound.playUpgrade();
showToast(`Banked ${count} item${count > 1 ? 's' : ''} for +${payout} CR!`, 'amber');
addFloatingText(new THREE.Vector3(0, -3, 0), `+${payout} CR`, '#fcd34d');
if (foundHeart && !state.victoryShown) {
setTimeout(() => showVictoryModal(), 450);
}
} else if (!wasDocked) {
sound.playBubble();
}
} else {
const depthDrain = 1 + (depth / 4000) * 0.55;
sub.o2 = Math.max(0, sub.o2 - depthDrain * dt);
if (depth > getSafeDepth()) {
const excess = (depth - getSafeDepth()) / 400;
sub.hull = Math.max(0, sub.hull - (3.5 + excess * 4) * dt);
if (Math.random() < 0.08) state.camShake = Math.max(state.camShake, 0.35);
}
}
if (sub.invuln > 0) sub.invuln -= dt;
if (sub.sonarCooldown > 0) sub.sonarCooldown -= dt;
if (sub.o2 <= 0) { triggerEmergencyAscent('Oxygen reserves depleted.'); return; }
if (sub.hull <= 0) { triggerEmergencyAscent('Hull integrity reached critical failure.'); return; }
for (let i = state.sonarWaves.length - 1; i >= 0; i--) {
const w = state.sonarWaves[i];
w.r += 65 * dt;
w.mesh.scale.setScalar(w.r);
w.mesh.material.opacity = Math.max(0, (1 - w.r / w.maxR) * 0.55);
for (const t of state.treasures) {
if (t.collected) continue;
const d = t.pos.distanceTo(w.origin);
if (Math.abs(d - w.r) < 7) t.pinged = 7.5;
}
for (const j of state.jellies) {
if (Math.abs(j.mesh.position.distanceTo(w.origin) - w.r) < 7) j.pinged = 5.5;
}
for (const s of state.stalkers) {
if (Math.abs(s.mesh.position.distanceTo(w.origin) - w.r) < 7) s.pinged = 5.5;
}
if (w.r >= w.maxR) {
worldGroup.remove(w.mesh);
state.sonarWaves.splice(i, 1);
}
}
for (const v of state.vents) {
v.timer -= dt;
if (v.timer <= 0) {
v.timer = rand(0.22, 0.4);
if (v.pos.distanceTo(sub.pos) < 85) {
spawnBubble(v.pos.x + rand(-1.2, 1.2), v.pos.y + 2.5, v.pos.z + rand(-1.2, 1.2), 1.2, 7);
}
}
const hDist = Math.hypot(sub.pos.x - v.pos.x, sub.pos.z - v.pos.z);
if (hDist < 7 && sub.pos.y > v.pos.y - 2 && sub.pos.y < v.pos.y + 22) {
if (sub.o2 < getMaxO2()) {
sub.o2 = Math.min(getMaxO2(), sub.o2 + 26 * dt);
if (Math.random() < 0.12) sound.playBubble();
}
}
}
for (const t of state.treasures) {
if (t.collected) continue;
t.mesh.rotation.y += dt * (t.isRelic ? 1.1 : 1.5);
if (t.ring) t.ring.rotation.x = Math.sin(state.time * 1.4) * 0.7;
if (t.pinged > 0) t.pinged -= dt;
if (t.pos.distanceTo(sub.pos) < 5.6) {
if (state.cargo.length >= getCargoCap()) {
if (Math.random() < 0.04) showToast('Cargo bay full! Return to Surface Buoy.', 'amber');
} else {
t.collected = true;
t.mesh.visible = false;
state.cargo.push({ name: t.name, value: t.value, isRelic: t.isRelic, relicId: t.relicId });
sound.playCollect(t.isRelic);
addFloatingText(t.pos, t.isRelic ? `★ ${t.name}` : `+${t.name}`, t.css);
if (t.isRelic) showToast(`Relic Found: ${t.name} (${t.value} CR) — Return to dock!`, 'fuchsia');
}
}
}
for (const f of state.fish) {
const toSub = f.mesh.position.clone().sub(sub.pos);
const dist = toSub.length();
if (dist < 18 && dist > 0.1) {
f.vel.addScaledVector(toSub.normalize(), 24 * dt);
}
if (f.vel.length() > 12) f.vel.setLength(12);
f.mesh.position.addScaledVector(f.vel, dt);
if (Math.hypot(f.mesh.position.x, f.mesh.position.z) > BASIN_RADIUS - 10) {
f.vel.x *= -1; f.vel.z *= -1;
}
f.mesh.position.y = Math.max(-185, Math.min(-6, f.mesh.position.y));
f.mesh.lookAt(f.mesh.position.clone().add(f.vel));
}
for (const j of state.jellies) {
j.phase += dt * 1.6;
if (j.pinged > 0) j.pinged -= dt;
j.mesh.position.set(
j.basePos.x + Math.sin(j.phase * 0.7) * 4.5,
j.basePos.y + Math.cos(j.phase) * 3.5,
j.basePos.z + Math.cos(j.phase * 0.6) * 4.5
);
const pulse = 1 + Math.sin(j.phase * 2.2) * 0.1;
j.mesh.scale.set(pulse, 1 / pulse, pulse);
const d = j.mesh.position.distanceTo(sub.pos);
if (d < 4.6 && sub.invuln <= 0) {
sub.hull = Math.max(0, sub.hull - 18);
sub.invuln = 1.1;
state.camShake = 0.9;
const push = sub.pos.clone().sub(j.mesh.position).normalize();
sub.vel.copy(push.multiplyScalar(28));
sound.playHit();
addFloatingText(sub.pos, '-18 Hull (Volt Sting)', '#fb7185');
}
}
for (const s of state.stalkers) {
s.phase += dt * 3;
if (s.pinged > 0) s.pinged -= dt;
const distSub = s.mesh.position.distanceTo(sub.pos);
const distHome = s.mesh.position.distanceTo(s.home);
if (distSub < 36 && distHome < 58) {
s.alert = Math.min(1, s.alert + dt * 2.5);
const dir = sub.pos.clone().sub(s.mesh.position).normalize();
s.vel.addScaledVector(dir, 26 * dt);
s.lure.material.color.setHex(0xfb7185);
s.lureLight.color.setHex(0xfb7185);
} else {
s.alert = Math.max(0, s.alert - dt);
const patrol = s.home.clone().add(new THREE.Vector3(Math.cos(state.time * 0.4 + s.phase) * 12, Math.sin(state.time * 0.3) * 4, Math.sin(state.time * 0.4 + s.phase) * 12));
s.vel.addScaledVector(patrol.sub(s.mesh.position), 0.7 * dt);
s.lure.material.color.setHex(0x38bdf8);
s.lureLight.color.setHex(0x38bdf8);
}
const maxSpd = s.alert > 0.3 ? 16 : 6.5;
if (s.vel.length() > maxSpd) s.vel.setLength(maxSpd);
s.mesh.position.addScaledVector(s.vel, dt);
if (s.vel.lengthSq() > 0.2) {
s.mesh.lookAt(s.mesh.position.clone().sub(s.vel));
}
if (distSub < 4.8 && sub.invuln <= 0) {
sub.hull = Math.max(0, sub.hull - 26);
sub.invuln = 1.4;
state.camShake = 1.2;
const push = sub.pos.clone().sub(s.mesh.position).normalize();
sub.vel.copy(push.multiplyScalar(34));
sound.playHit();
addFloatingText(sub.pos, '-26 Hull (Angler Bite)', '#f43f5e');
}
}
for (let i = state.bubbles.length - 1; i >= 0; i--) {
const b = state.bubbles[i];
b.mesh.position.y += b.vy * dt;
b.life -= dt;
if (b.life <= 0 || b.mesh.position.y > -0.5) {
worldGroup.remove(b.mesh);
state.bubbles.splice(i, 1);
}
}
for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
const ft = state.floatingTexts[i];
ft.pos.y += 2.2 * dt;
ft.life -= dt;
if (ft.life <= 0) state.floatingTexts.splice(i, 1);
}
if (state.camMode === 'third') {
const desiredCam = new THREE.Vector3(
sub.pos.x - fx * 13.5,
sub.pos.y + 4.4 - sub.pitch * 3,
sub.pos.z - fz * 13.5
);
desiredCam.y = Math.min(-0.8, desiredCam.y);
state.camPos.lerp(desiredCam, Math.min(1, dt * 6.5));
const desiredLook = new THREE.Vector3(
sub.pos.x + fx * 10,
sub.pos.y + sub.pitch * 4,
sub.pos.z + fz * 10
);
state.camLook.lerp(desiredLook, Math.min(1, dt * 8));
} else {
state.camPos.set(sub.pos.x + fx * 1.4, sub.pos.y + 0.2, sub.pos.z + fz * 1.4);
state.camLook.set(sub.pos.x + fx * 20, sub.pos.y + sub.pitch * 12, sub.pos.z + fz * 20);
}
camera.position.copy(state.camPos);
if (state.camShake > 0) {
camera.position.x += rand(-state.camShake, state.camShake);
camera.position.y += rand(-state.camShake, state.camShake);
state.camShake = Math.max(0, state.camShake - 2.6 * dt);
}
camera.lookAt(state.camLook);
updateHUD();
}
const projVec = new THREE.Vector3();
function projectToScreen(worldPos) {
projVec.copy(worldPos).project(camera);
const behind = projVec.z > 1;
let sx = (projVec.x * 0.5 + 0.5) * W;
let sy = (-projVec.y * 0.5 + 0.5) * H;
if (behind) {
sx = W - sx;
sy = H - sy;
}
return { x: sx, y: sy, behind, inView: !behind && sx > 24 && sx < W - 24 && sy > 24 && sy < H - 24 };
}
function renderOverlay() {
octx.clearRect(0, 0, W, H);
if (state.mode !== 'playing') return;
if (!state.sub.docked) {
const buoyWorld = new THREE.Vector3(0, -4, 0);
const distM = Math.round(buoyWorld.distanceTo(state.sub.pos) * DEPTH_SCALE);
const p = projectToScreen(buoyWorld);
const urgent = state.sub.o2 / getMaxO2() < 0.35 || state.cargo.length >= getCargoCap();
const cx = Math.max(46, Math.min(W - 46, p.x));
const cy = Math.max(76, Math.min(H - 64, p.y));
octx.save();
octx.fillStyle = urgent ? 'rgba(251, 113, 133, 0.92)' : 'rgba(56, 189, 248, 0.85)';
octx.strokeStyle = 'rgba(2, 6, 23, 0.8)';
octx.lineWidth = 2;
octx.beginPath();
octx.arc(cx, cy, 6, 0, Math.PI * 2);
octx.fill();
octx.stroke();
octx.font = '700 10px JetBrains Mono, monospace';
octx.textAlign = 'center';
octx.fillStyle = urgent ? '#fda4af' : '#e0f2fe';
octx.fillText(`⚓ BUOY ${distM}m`, cx, cy - 11);
octx.restore();
}
for (const t of state.treasures) {
if (t.collected || t.pinged <= 0) continue;
const p = projectToScreen(t.pos);
if (p.behind) continue;
const a = Math.min(1, t.pinged / 2);
const distM = Math.round(t.pos.distanceTo(state.sub.pos) * DEPTH_SCALE);
octx.save();
octx.globalAlpha = a;
octx.strokeStyle = t.isRelic ? '#f472b6' : '#38bdf8';
octx.lineWidth = 2;
const r = t.isRelic ? 14 + ((state.time * 16) % 10) : 10;
octx.beginPath();
octx.arc(p.x, p.y, r, 0, Math.PI * 2);
octx.stroke();
octx.fillStyle = t.isRelic ? '#fbcfe8' : '#bae6fd';
octx.font = '700 10px Inter, sans-serif';
octx.textAlign = 'center';
octx.fillText(t.isRelic ? `★ RELIC ${distM}m` : `${distM}m`, p.x, p.y - r - 5);
octx.restore();
}
for (const h of [...state.jellies, ...state.stalkers]) {
if (h.pinged <= 0) continue;
const p = projectToScreen(h.mesh.position);
if (p.behind) continue;
octx.save();
octx.globalAlpha = Math.min(1, h.pinged / 2) * 0.85;
octx.strokeStyle = '#fb7185';
octx.setLineDash([4, 4]);
octx.lineWidth = 2;
octx.beginPath();
octx.arc(p.x, p.y, 16, 0, Math.PI * 2);
octx.stroke();
octx.restore();
}
for (const ft of state.floatingTexts) {
const p = projectToScreen(ft.pos);
if (p.behind) continue;
octx.save();
octx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
octx.fillStyle = ft.color;
octx.font = '700 13px Inter, sans-serif';
octx.textAlign = 'center';
octx.fillText(ft.text, p.x, p.y);
octx.restore();
}
if (touchJoy.active) {
octx.save();
octx.strokeStyle = 'rgba(103, 232, 249, 0.45)';
octx.fillStyle = 'rgba(6, 18, 36, 0.35)';
octx.lineWidth = 2;
octx.beginPath();
octx.arc(touchJoy.startX, touchJoy.startY, 48, 0, Math.PI * 2);
octx.fill();
octx.stroke();
octx.fillStyle = 'rgba(103, 232, 249, 0.8)';
octx.beginPath();
octx.arc(touchJoy.startX + touchJoy.dx * 48, touchJoy.startY + touchJoy.dy * 48, 18, 0, Math.PI * 2);
octx.fill();
octx.restore();
}
}
function resize() {
W = (window.visualViewport && window.visualViewport.width) || window.innerWidth;
H = (window.visualViewport && window.visualViewport.height) || window.innerHeight;
const maxDpr = W < 768 ? 1.5 : 2;
const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
renderer.setPixelRatio(dpr);
renderer.setSize(W, H);
camera.aspect = W / H;
camera.updateProjectionMatrix();
overlayCanvas.width = Math.floor(W * dpr);
overlayCanvas.height = Math.floor(H * dpr);
octx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
function loop(now) {
const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
lastTime = now;
update(dt);
renderer.render(scene, camera);
renderOverlay();
rafId = requestAnimationFrame(loop);
}
window.addEventListener('resize', resize);
window.onload = () => {
generateWorld();
resize();
lastTime = performance.now();
if (rafId) cancelAnimationFrame(rafId);
rafId = requestAnimationFrame(loop);
};