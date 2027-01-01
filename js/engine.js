const tmpFogColor = new THREE.Color();
const tmpAmbColor = new THREE.Color();
const tmpVecA = new THREE.Vector3();
const tmpVecB = new THREE.Vector3();
const kelpDummy = new THREE.Object3D();
function setThreatAlert(msg, duration = 1.6) {
state.threatAlert = msg;
state.threatTimer = Math.max(state.threatTimer, duration);
}
function spawnHazardRing(pos, colorHex, maxR, speed, kind, dmg) {
const geo = new THREE.TorusGeometry(1, 0.12, 10, 32);
const mat = new THREE.MeshBasicMaterial({
color: colorHex,
transparent: true,
opacity: 0.85
});
const mesh = new THREE.Mesh(geo, mat);
mesh.position.copy(pos);
mesh.rotation.x = Math.PI / 2;
worldGroup.add(mesh);
state.hazards.push({
kind, // 'emp' | 'screech'
mesh,
pos: pos.clone(),
r: 2.5,
maxR,
speed,
dmg,
hit: false,
life: 3.0
});
}
function spawnInkCloud(pos) {
const geo = new THREE.SphereGeometry(2.6, 14, 12);
const mat = new THREE.MeshBasicMaterial({
color: 0x090414,
transparent: true,
opacity: 0.84
});
const mesh = new THREE.Mesh(geo, mat);
mesh.position.copy(pos);
worldGroup.add(mesh);
state.hazards.push({
kind: 'ink',
mesh,
pos: pos.clone(),
r: 3.5,
maxR: 17,
life: 5.5,
maxLife: 5.5
});
}
function spawnAbyssalOrb(pos, targetPos) {
const geo = new THREE.SphereGeometry(1.4, 14, 12);
const mat = new THREE.MeshBasicMaterial({ color: 0xf472b6 });
const mesh = new THREE.Mesh(geo, mat);
mesh.position.copy(pos);
worldGroup.add(mesh);
const dir = tmpVecA.copy(targetPos).sub(pos).normalize();
state.hazards.push({
kind: 'orb',
mesh,
pos: pos.clone(),
vel: dir.clone().multiplyScalar(26),
life: 5.2,
dmg: 22
});
}
function updateEnvironmentByDepth(depth, camAboveWater) {
if (camAboveWater) {
tmpFogColor.setHex(0x87ceeb);
tmpAmbColor.setHex(0xffffff);
scene.fog.color.lerp(tmpFogColor, 0.14);
scene.background.lerp(tmpFogColor, 0.14);
scene.fog.density += (0.00055 - scene.fog.density) * 0.14;
ambientLight.color.lerp(tmpAmbColor, 0.14);
ambientLight.intensity += (1.35 - ambientLight.intensity) * 0.14;
sunLight.intensity += (1.75 - sunLight.intensity) * 0.14;
beamMat.opacity = 0.02;
return;
}
const b = getBiomeAt(depth);
tmpFogColor.setHex(b.fogHex);
tmpAmbColor.setHex(b.ambHex);
scene.fog.color.lerp(tmpFogColor, 0.07);
scene.background.lerp(tmpFogColor, 0.07);
scene.fog.density += (b.fogDensity - scene.fog.density) * 0.07;
ambientLight.color.lerp(tmpAmbColor, 0.07);
ambientLight.intensity += (b.ambInt - ambientLight.intensity) * 0.07;
sunLight.intensity += (b.sunInt - sunLight.intensity) * 0.07;
const deepFactor = Math.min(1, depth / 5500);
beamMat.opacity = 0.055 + deepFactor * 0.145;
}
function update(dt) {
state.time += dt;
const sub = state.sub;
if (state.threatTimer > 0) {
state.threatTimer = Math.max(0, state.threatTimer - dt);
if (state.threatTimer <= 0) state.threatAlert = '';
}
if (state.inkBlind > 0) state.inkBlind = Math.max(0, state.inkBlind - dt);
if (state.disorient > 0) state.disorient = Math.max(0, state.disorient - dt);
if (waterSurfaceMesh) {
textures.waterTex.offset.x = state.time * 0.035;
textures.waterTex.offset.y = state.time * 0.022;
}
if (skyDomeMesh) {
skyDomeMesh.position.set(sub.pos.x, 0, sub.pos.z);
}
if (buoyBeaconMesh) {
buoyBeaconMesh.material.color.setHex(Math.sin(state.time * 4.5) > 0 ? 0x38bdf8 : 0x0369a1);
}
if (dockRingMesh) {
dockRingMesh.rotation.z = state.time * 0.5;
}
if (kelpInstanced && sub.pos.y > -280) {
for (let i = 0; i < kelpBaseMatrices.length; i++) {
const k = kelpBaseMatrices[i];
kelpDummy.position.set(k.x, k.y, k.z);
kelpDummy.rotation.set(0, k.ry, Math.sin(state.time * 1.4 + k.phase) * 0.16);
kelpDummy.scale.set(k.sc, k.sc, k.sc);
kelpDummy.updateMatrix();
kelpInstanced.setMatrixAt(i, kelpDummy.matrix);
}
kelpInstanced.instanceMatrix.needsUpdate = true;
}
if (planktonPoints) {
planktonPoints.visible = sub.pos.y < -1.0;
const cell = 130;
planktonPoints.position.set(
Math.round(sub.pos.x / cell) * cell,
Math.min(-130, Math.round(sub.pos.y / cell) * cell),
Math.round(sub.pos.z / cell) * cell
);
}
if (state.mode === 'title') {
const a = state.time * 0.18;
camera.position.set(Math.sin(a) * 26, -12 + Math.sin(state.time * 0.4) * 3, Math.cos(a) * 26);
camera.lookAt(0, -14, 0);
subGroup.position.set(0, -12 + Math.sin(state.time * 1.2) * 0.8, 0);
subGroup.rotation.set(0, state.time * 0.35, 0);
propGroup.rotation.z += dt * 12;
updateEnvironmentByDepth(200, false);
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
if (state.disorient > 0) {
turnIn += Math.sin(state.time * 14) * 0.65;
}
const hasMove = Math.abs(forwardIn) > 0.05 || Math.abs(vertIn) > 0.05;
const boosting = (keys['ShiftLeft'] || keys['ShiftRight'] || boostHeldTouch) && sub.boost > 4 && hasMove;
if (boosting) sub.boost = Math.max(0, sub.boost - 28 * dt);
else sub.boost = Math.min(100, sub.boost + 20 * dt);
sub.yaw += turnIn * 1.9 * dt;
const inkSlow = state.inkBlind > 0 ? 0.68 : 1.0;
const speedMult = getSpeedMult() * inkSlow;
const thrust = (boosting ? 110 : 58) * speedMult;
const fx = -Math.sin(sub.yaw);
const fz = -Math.cos(sub.yaw);
sub.vel.x += fx * forwardIn * thrust * dt;
sub.vel.z += fz * forwardIn * thrust * dt;
sub.vel.y += vertIn * (boosting ? 82 : 46) * speedMult * dt;
const waveY = Math.sin(sub.pos.x * 0.045 + state.time * 1.9) * 0.35 + Math.cos(sub.pos.z * 0.045 + state.time * 1.5) * 0.25;
if (sub.pos.y > waveY + 0.15) {
sub.vel.y -= 28 * dt;
} else if (sub.pos.y > -1.0 && Math.abs(vertIn) < 0.05) {
sub.vel.y += ((waveY - 0.15) - sub.pos.y) * 5.5 * dt;
}
const drag = Math.pow(0.14, dt);
sub.vel.multiplyScalar(drag);
sub.pos.addScaledVector(sub.vel, dt);
const horizDist = Math.hypot(sub.pos.x, sub.pos.z);
if (horizDist > BASIN_RADIUS) {
sub.pos.x = (sub.pos.x / horizDist) * BASIN_RADIUS;
sub.pos.z = (sub.pos.z / horizDist) * BASIN_RADIUS;
}
sub.pos.y = Math.max(-(MAX_DEPTH_U - 14), Math.min(2.4, sub.pos.y));
const isAboveNow = sub.pos.y > -0.5;
if (isAboveNow !== sub.wasAboveWater) {
sub.wasAboveWater = isAboveNow;
sound.playSplash();
for (let s = 0; s < 12; s++) {
spawnBubble(
sub.pos.x + rand(-2.4, 2.4),
-0.3,
sub.pos.z + rand(-2.4, 2.4),
rand(0.9, 1.8),
rand(3, 8)
);
}
if (isAboveNow) {
showToast('🌊 Breached the Ocean Surface — Fresh Air O₂ Refilling!', 'cyan');
}
}
sub.surfaced = sub.pos.y > -1.1;
const targetPitch = Math.max(-0.42, Math.min(0.42, sub.vel.y * 0.016));
const targetRoll = Math.max(-0.32, Math.min(0.32, turnIn * 0.25));
sub.pitch += (targetPitch - sub.pitch) * Math.min(1, dt * 6);
sub.roll += (targetRoll - sub.roll) * Math.min(1, dt * 6);
subGroup.position.copy(sub.pos);
subGroup.rotation.order = 'YXZ';
subGroup.rotation.set(sub.pitch, sub.yaw, sub.roll);
propGroup.rotation.z += dt * (hasMove ? (boosting ? 38 : 22) : 6);
if (hasMove && sub.pos.y < -0.5 && Math.random() < (boosting ? 0.65 : 0.28)) {
const sternX = sub.pos.x - fx * 3.3 + rand(-0.4, 0.4);
const sternY = sub.pos.y + rand(-0.3, 0.3);
const sternZ = sub.pos.z - fz * 3.3 + rand(-0.4, 0.4);
spawnBubble(sternX, sternY, sternZ, boosting ? 1.2 : 0.78, 5.5);
}
for (let i = 0; i < state.rocks.length; i++) {
const rk = state.rocks[i];
const dx = sub.pos.x - rk.pos.x;
const dy = sub.pos.y - rk.pos.y;
const dz = sub.pos.z - rk.pos.z;
const minDist = rk.r + 2.4;
const distSq = dx * dx + dy * dy + dz * dz;
if (distSq < minDist * minDist && distSq > 0.0001) {
const dist = Math.sqrt(distSq);
const nx = dx / dist, ny = dy / dist, nz = dz / dist;
sub.pos.set(rk.pos.x + nx * minDist, rk.pos.y + ny * minDist, rk.pos.z + nz * minDist);
const impact = -(sub.vel.x * nx + sub.vel.y * ny + sub.vel.z * nz);
sub.vel.x += nx * Math.max(10, impact * 1.35);
sub.vel.y += ny * Math.max(10, impact * 1.35);
sub.vel.z += nz * Math.max(10, impact * 1.35);
if (impact > 24 && sub.invuln <= 0) {
sub.hull = Math.max(0, sub.hull - 8);
sub.invuln = 0.6;
state.camShake = 0.65;
sound.playHit();
}
}
}
const depth = Math.max(0, Math.round(-sub.pos.y * DEPTH_SCALE));
if (depth > state.maxDepth) state.maxDepth = depth;
const distToDock = Math.hypot(sub.pos.x, sub.pos.y + 4, sub.pos.z);
const wasDocked = sub.docked;
sub.docked = distToDock < 19;
if (sub.docked) {
sub.o2 = Math.min(getMaxO2(), sub.o2 + 120 * dt);
sub.hull = Math.min(getMaxHull(), sub.hull + 75 * dt);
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
} else if (sub.surfaced) {
sub.o2 = Math.min(getMaxO2(), sub.o2 + 95 * dt);
} else {
const depthDrain = 1 + (depth / 11000) * 0.6;
sub.o2 = Math.max(0, sub.o2 - depthDrain * dt);
if (depth > getSafeDepth()) {
const excess = (depth - getSafeDepth()) / 800;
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
w.r += 180 * dt;
w.mesh.scale.setScalar(w.r);
w.mesh.material.opacity = Math.max(0, (1 - w.r / w.maxR) * 0.55);
for (const t of state.treasures) {
if (t.collected) continue;
const d = t.pos.distanceTo(w.origin);
if (Math.abs(d - w.r) < 16) t.pinged = 9.5;
}
const pingList = (arr, dur) => {
for (const c of arr) {
if (Math.abs(c.mesh.position.distanceTo(w.origin) - w.r) < 18) c.pinged = dur;
}
};
pingList(state.rays, 5.5);
pingList(state.turtles, 5.5);
pingList(state.sharks, 7.5);
pingList(state.jellies, 6.5);
pingList(state.squids, 7.5);
pingList(state.stalkers, 7.5);
pingList(state.serpents, 8.5);
pingList(state.leviathans, 10.0);
if (w.r >= w.maxR) {
worldGroup.remove(w.mesh);
state.sonarWaves.splice(i, 1);
}
}
for (let i = 0; i < state.vents.length; i++) {
const v = state.vents[i];
const distSq = v.pos.distanceToSquared(sub.pos);
if (distSq > 22500) continue;
v.timer -= dt;
if (v.timer <= 0) {
v.timer = rand(0.22, 0.42);
spawnBubble(v.pos.x + rand(-1.5, 1.5), v.pos.y + 3.5, v.pos.z + rand(-1.5, 1.5), 1.35, 8);
}
const hDist = Math.hypot(sub.pos.x - v.pos.x, sub.pos.z - v.pos.z);
if (hDist < 9.5 && sub.pos.y > v.pos.y - 2 && sub.pos.y < v.pos.y + 30) {
if (sub.o2 < getMaxO2()) {
sub.o2 = Math.min(getMaxO2(), sub.o2 + 36 * dt);
if (Math.random() < 0.12) sound.playBubble();
}
}
}
for (let i = 0; i < state.treasures.length; i++) {
const t = state.treasures[i];
if (t.collected) continue;
if (t.pinged > 0) t.pinged -= dt;
const distSq = t.pos.distanceToSquared(sub.pos);
if (distSq > 48400) continue;
t.mesh.rotation.y += dt * (t.isRelic ? 1.1 : 1.5);
if (t.ring) t.ring.rotation.x = Math.sin(state.time * 1.4) * 0.7;
if (distSq < 42.25) {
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
for (let i = 0; i < state.fish.length; i++) {
const f = state.fish[i];
const distSq = f.mesh.position.distanceToSquared(sub.pos);
if (distSq > 57600) continue;
f.phase += dt * 11;
f.tail.rotation.y = Math.sin(f.phase) * 0.45;
tmpVecA.copy(f.home).sub(f.mesh.position);
if (tmpVecA.lengthSq() > 900) {
f.vel.addScaledVector(tmpVecA.normalize(), 9 * dt);
}
const dist = Math.sqrt(distSq);
const fleeR = boosting ? 32 : 18;
if (dist < fleeR && dist > 0.1) {
tmpVecA.copy(f.mesh.position).sub(sub.pos).divideScalar(dist);
f.vel.addScaledVector(tmpVecA, (boosting ? 48 : 24) * dt);
}
const maxS = boosting && dist < 35 ? f.maxSpeed * 1.9 : f.maxSpeed;
if (f.vel.lengthSq() > maxS * maxS) f.vel.setLength(maxS);
f.mesh.position.addScaledVector(f.vel, dt);
f.mesh.position.y = Math.max(f.minY, Math.min(f.maxY, f.mesh.position.y));
tmpVecB.copy(f.mesh.position).add(f.vel);
f.mesh.lookAt(tmpVecB);
}
for (let i = 0; i < state.rays.length; i++) {
const ray = state.rays[i];
if (ray.pinged > 0) ray.pinged -= dt;
const distSq = ray.mesh.position.distanceToSquared(sub.pos);
if (distSq > 90000) continue;
ray.phase += dt * 2.6;
ray.angle += ray.speed * dt;
const flap = Math.sin(ray.phase) * 0.34;
ray.wingL.rotation.x = flap;
ray.wingR.rotation.x = flap;
const tx = ray.home.x + Math.cos(ray.angle) * ray.orbitR;
const tz = ray.home.z + Math.sin(ray.angle) * ray.orbitR;
const ty = Math.min(-4, ray.home.y + Math.sin(ray.phase * 0.5) * 6);
tmpVecA.set(tx, ty, tz);
tmpVecB.copy(tmpVecA).sub(ray.mesh.position);
if (tmpVecB.lengthSq() > 0.01) {
ray.mesh.position.lerp(tmpVecA, Math.min(1, dt * 1.8));
tmpVecA.copy(ray.mesh.position).add(tmpVecB);
ray.mesh.lookAt(tmpVecA);
}
}
for (let i = 0; i < state.turtles.length; i++) {
const t = state.turtles[i];
if (t.pinged > 0) t.pinged -= dt;
const distSq = t.mesh.position.distanceToSquared(sub.pos);
if (distSq > 78400) continue;
t.phase += dt * 3.1;
const stroke = Math.sin(t.phase) * 0.48;
t.flipL.rotation.z = stroke;
t.flipR.rotation.z = -stroke;
tmpVecA.copy(t.home).sub(t.mesh.position);
if (tmpVecA.lengthSq() > 2500) t.vel.addScaledVector(tmpVecA.normalize(), 3 * dt);
t.vel.x += Math.sin(t.phase * 0.25) * 0.6 * dt;
t.vel.z += Math.cos(t.phase * 0.25) * 0.6 * dt;
if (t.vel.lengthSq() > 25) t.vel.setLength(5);
t.mesh.position.addScaledVector(t.vel, dt);
t.mesh.position.y = Math.max(-145, Math.min(-1.4, t.mesh.position.y));
tmpVecB.copy(t.mesh.position).add(t.vel);
t.mesh.lookAt(tmpVecB);
}
for (let i = 0; i < state.sharks.length; i++) {
const sk = state.sharks[i];
if (sk.pinged > 0) sk.pinged -= dt;
const distSubSq = sk.mesh.position.distanceToSquared(sub.pos);
if (distSubSq > 102400) continue; // 320u cull
const distSub = Math.sqrt(distSubSq);
sk.phase += dt * (sk.aiState === 'lunge' ? 14 : 6.5);
sk.tailPivot.rotation.y = Math.sin(sk.phase) * (sk.aiState === 'lunge' ? 0.5 : 0.3);
sk.timer -= dt;
if (sk.aiState === 'patrol') {
const ang = state.time * 0.32 + sk.phase * 0.05;
tmpVecA.set(sk.home.x + Math.cos(ang) * 48, sk.home.y + Math.sin(state.time * 0.4) * 8, sk.home.z + Math.sin(ang) * 48);
sk.vel.addScaledVector(tmpVecA.sub(sk.mesh.position).normalize(), 16 * dt);
if (sk.vel.lengthSq() > 144) sk.vel.setLength(12);
if (distSub < 68 && !sub.docked && !sub.surfaced) {
sk.aiState = 'circle';
sk.timer = rand(2.4, 3.6);
sound.playThreatWarning('shark');
setThreatAlert(`🦈 ${sk.species.toUpperCase()} CIRCLING`, 2.2);
}
} else if (sk.aiState === 'circle') {
setThreatAlert(`🦈 ${sk.species.toUpperCase()} STALKING`, 0.4);
const toSub = tmpVecA.copy(sub.pos).sub(sk.mesh.position);
const tangent = tmpVecB.set(-toSub.z * sk.circleDir, toSub.y * 0.35, toSub.x * sk.circleDir).normalize();
const radialBias = (distSub - 26) * 0.06;
tangent.addScaledVector(toSub.normalize(), radialBias).normalize();
sk.vel.lerp(tangent.multiplyScalar(sk.maxSpeed * 0.85), Math.min(1, dt * 4));
if (distSub > 110 || sub.docked) {
sk.aiState = 'patrol';
} else if (sk.timer <= 0) {
sk.aiState = 'lunge';
sk.timer = 1.65;
sound.playThreatWarning('shark');
setThreatAlert(`⚠️ ${sk.species.toUpperCase()} LUNGE!`, 1.4);
}
} else if (sk.aiState === 'lunge') {
const toSub = tmpVecA.copy(sub.pos).sub(sk.mesh.position).normalize();
sk.vel.lerp(toSub.multiplyScalar(sk.maxSpeed * 1.48), Math.min(1, dt * 6));
if (sk.timer <= 0 || sub.docked) {
sk.aiState = 'recover';
sk.timer = 2.6;
}
} else if (sk.aiState === 'recover') {
const away = tmpVecA.copy(sk.mesh.position).sub(sub.pos).normalize();
sk.vel.lerp(away.multiplyScalar(sk.maxSpeed * 0.75), Math.min(1, dt * 3));
if (sk.timer <= 0) sk.aiState = 'patrol';
}
sk.mesh.position.addScaledVector(sk.vel, dt);
sk.mesh.position.y = Math.min(-3.0, sk.mesh.position.y);
if (sk.vel.lengthSq() > 0.5) {
tmpVecB.copy(sk.mesh.position).add(sk.vel);
sk.mesh.lookAt(tmpVecB);
}
if (distSub < 4.8 * sk.scale && sub.invuln <= 0 && !sub.docked) {
sub.hull = Math.max(0, sub.hull - sk.dmg);
sub.invuln = 1.3;
state.camShake = 1.1;
tmpVecA.copy(sub.pos).sub(sk.mesh.position).normalize();
sub.vel.copy(tmpVecA.multiplyScalar(38));
sound.playHit();
addFloatingText(sub.pos, `-${sk.dmg} Hull (${sk.species})`, '#fb7185');
sk.aiState = 'recover';
sk.timer = 3.0;
}
}
for (let i = 0; i < state.jellies.length; i++) {
const j = state.jellies[i];
if (j.pinged > 0) j.pinged -= dt;
if (j.empCooldown > 0) j.empCooldown -= dt;
const distSq = j.basePos.distanceToSquared(sub.pos);
if (distSq > 67600) continue;
j.phase += dt * 1.6;
j.mesh.position.set(
j.basePos.x + Math.sin(j.phase * 0.7) * 5.5,
j.basePos.y + Math.cos(j.phase) * 4.2,
j.basePos.z + Math.cos(j.phase * 0.6) * 5.5
);
const dSq = j.mesh.position.distanceToSquared(sub.pos);
if (dSq < 576 && j.empCooldown <= 0 && !sub.docked) {
j.empCharge += dt;
const pulse = 1 + Math.sin(state.time * 24) * 0.2;
j.mesh.scale.set(pulse, 1 / pulse, pulse);
setThreatAlert('⚡ VOLT JELLY EMP CHARGING', 0.35);
if (j.empCharge >= 1.05) {
j.empCharge = 0;
j.empCooldown = 4.2;
sound.playThreatWarning('emp');
spawnHazardRing(j.mesh.position, 0xe879f9, 28, 34, 'emp', 15);
}
} else {
j.empCharge = Math.max(0, j.empCharge - dt);
const pulse = 1 + Math.sin(j.phase * 2.2) * 0.1;
j.mesh.scale.set(pulse, 1 / pulse, pulse);
}
if (dSq < 27 && sub.invuln <= 0) {
sub.hull = Math.max(0, sub.hull - 18);
sub.invuln = 1.1;
state.camShake = 0.9;
tmpVecA.copy(sub.pos).sub(j.mesh.position).normalize();
sub.vel.copy(tmpVecA.multiplyScalar(32));
sound.playHit();
addFloatingText(sub.pos, '-18 Hull (Volt Sting)', '#fb7185');
}
}
for (let i = 0; i < state.squids.length; i++) {
const sq = state.squids[i];
if (sq.pinged > 0) sq.pinged -= dt;
if (sq.inkCooldown > 0) sq.inkCooldown -= dt;
const distSubSq = sq.mesh.position.distanceToSquared(sub.pos);
if (distSubSq > 90000) continue;
const distSub = Math.sqrt(distSubSq);
sq.phase += dt * 3.4;
for (let t = 0; t < sq.tentacles.length; t++) {
sq.tentacles[t].rotation.x = Math.sin(sq.phase + t) * 0.35;
sq.tentacles[t].rotation.z = Math.cos(sq.phase + t) * 0.25;
}
if (distSub < 48 && !sub.docked) {
if (sq.inkCooldown <= 0) {
sq.inkCooldown = 6.5;
spawnInkCloud(sq.mesh.position);
sound.playSplash();
setThreatAlert('🦑 GIANT SQUID INK CLOUD!', 2.0);
tmpVecA.copy(sq.mesh.position).sub(sub.pos).normalize();
sq.vel.copy(tmpVecA.multiplyScalar(34));
sq.jetTimer = 1.4;
} else if (sq.jetTimer <= 0 && distSub < 38) {
tmpVecA.copy(sub.pos).sub(sq.mesh.position).normalize();
sq.vel.lerp(tmpVecA.multiplyScalar(17), Math.min(1, dt * 2.5));
}
} else {
tmpVecA.set(sq.home.x + Math.sin(sq.phase * 0.2) * 24, sq.home.y + Math.cos(sq.phase * 0.3) * 14, sq.home.z + Math.cos(sq.phase * 0.2) * 24);
sq.vel.lerp(tmpVecA.sub(sq.mesh.position).multiplyScalar(0.35), Math.min(1, dt * 2));
}
if (sq.jetTimer > 0) sq.jetTimer -= dt;
sq.vel.multiplyScalar(Math.pow(0.45, dt));
sq.mesh.position.addScaledVector(sq.vel, dt);
if (distSub < 6.0 && sub.invuln <= 0) {
sub.hull = Math.max(0, sub.hull - 20);
sub.invuln = 1.25;
state.camShake = 0.95;
state.inkBlind = Math.max(state.inkBlind, 2.2);
tmpVecA.copy(sub.pos).sub(sq.mesh.position).normalize();
sub.vel.copy(tmpVecA.multiplyScalar(34));
sound.playHit();
addFloatingText(sub.pos, '-20 Hull (Squid Grab)', '#f43f5e');
}
}
for (let i = 0; i < state.stalkers.length; i++) {
const s = state.stalkers[i];
if (s.pinged > 0) s.pinged -= dt;
const distSubSq = s.mesh.position.distanceToSquared(sub.pos);
if (distSubSq > 78400) continue;
s.phase += dt * 3;
const distSub = Math.sqrt(distSubSq);
const distHome = s.mesh.position.distanceTo(s.home);
if (distSub < 46 && distHome < 95) {
if (s.alert < 0.1) sound.playThreatWarning('shark');
s.alert = Math.min(1, s.alert + dt * 2.5);
setThreatAlert('👹 ANGLER AMBUSH!', 0.4);
tmpVecA.copy(sub.pos).sub(s.mesh.position).normalize();
s.vel.addScaledVector(tmpVecA, 34 * dt);
s.lure.material.color.setHex(0xfb7185);
s.lureHalo.material.color.setHex(0xfb7185);
} else {
s.alert = Math.max(0, s.alert - dt);
tmpVecA.set(
s.home.x + Math.cos(state.time * 0.25 + s.phase) * 9,
s.home.y + Math.sin(state.time * 0.6 + s.phase) * 3.5,
s.home.z + Math.sin(state.time * 0.25 + s.phase) * 9
);
s.vel.addScaledVector(tmpVecA.sub(s.mesh.position), 0.7 * dt);
s.lure.material.color.setHex(0x38bdf8);
s.lureHalo.material.color.setHex(0x38bdf8);
}
const maxSpd = s.alert > 0.3 ? 23 : 6.5;
if (s.vel.lengthSq() > maxSpd * maxSpd) s.vel.setLength(maxSpd);
s.mesh.position.addScaledVector(s.vel, dt);
if (s.vel.lengthSq() > 0.2) {
tmpVecB.copy(s.mesh.position).sub(s.vel);
s.mesh.lookAt(tmpVecB);
}
if (distSub < 5.6 && sub.invuln <= 0) {
sub.hull = Math.max(0, sub.hull - 26);
sub.invuln = 1.4;
state.camShake = 1.2;
tmpVecA.copy(sub.pos).sub(s.mesh.position).normalize();
sub.vel.copy(tmpVecA.multiplyScalar(38));
sound.playHit();
addFloatingText(sub.pos, '-26 Hull (Angler Bite)', '#f43f5e');
}
}
for (let i = 0; i < state.serpents.length; i++) {
const sp = state.serpents[i];
if (sp.pinged > 0) sp.pinged -= dt;
if (sp.screechCooldown > 0) sp.screechCooldown -= dt;
const distSubSq = sp.mesh.position.distanceToSquared(sub.pos);
if (distSubSq > 160000) continue; // 400u cull
const distSub = Math.sqrt(distSubSq);
sp.phase += dt * 2.8;
if (distSub < 72 && !sub.docked) {
setThreatAlert('🐍 VOID SERPENT COILING', 0.45);
const toSub = tmpVecA.copy(sub.pos).sub(sp.mesh.position);
const orbit = tmpVecB.set(-toSub.z, toSub.y * 0.4, toSub.x).normalize();
orbit.addScaledVector(toSub.normalize(), distSub > 24 ? 0.55 : -0.25).normalize();
sp.vel.lerp(orbit.multiplyScalar(25), Math.min(1, dt * 3.5));
if (distSub < 56 && sp.screechCooldown <= 0) {
sp.screechCooldown = 5.5;
sound.playThreatWarning('screech');
spawnHazardRing(sp.mesh.position, 0x22d3ee, 54, 48, 'screech', 16);
setThreatAlert('🔊 SERPENT SONIC SCREECH!', 1.8);
}
} else {
const ang = state.time * 0.28 + sp.phase * 0.1;
tmpVecA.set(sp.home.x + Math.cos(ang) * 65, sp.home.y + Math.sin(ang * 1.5) * 20, sp.home.z + Math.sin(ang) * 65);
sp.vel.lerp(tmpVecA.sub(sp.mesh.position).normalize().multiplyScalar(16), Math.min(1, dt * 2));
}
sp.mesh.position.addScaledVector(sp.vel, dt);
if (sp.vel.lengthSq() > 0.4) {
tmpVecB.copy(sp.mesh.position).add(sp.vel);
sp.mesh.lookAt(tmpVecB);
}
let prevPos = sp.mesh.position;
for (let s = 0; s < sp.segments.length; s++) {
const seg = sp.segments[s];
tmpVecA.copy(seg.position).sub(prevPos);
const d = tmpVecA.length() || 1;
tmpVecA.multiplyScalar(3.15 / d);
seg.position.copy(prevPos).add(tmpVecA);
seg.position.x += Math.sin(sp.phase * 1.8 - s * 0.7) * 0.18;
seg.lookAt(prevPos);
prevPos = seg.position;
}
if (distSub < 5.5 && sub.invuln <= 0) {
sub.hull = Math.max(0, sub.hull - 28);
sub.invuln = 1.4;
state.camShake = 1.3;
tmpVecA.copy(sub.pos).sub(sp.mesh.position).normalize();
sub.vel.copy(tmpVecA.multiplyScalar(42));
sound.playHit();
addFloatingText(sub.pos, '-28 Hull (Void Serpent)', '#c084fc');
}
}
for (let i = 0; i < state.leviathans.length; i++) {
const lv = state.leviathans[i];
if (lv.pinged > 0) lv.pinged -= dt;
if (lv.orbCooldown > 0) lv.orbCooldown -= dt;
const distSubSq = lv.mesh.position.distanceToSquared(sub.pos);
if (distSubSq > 250000) continue; // 500u cull
const distSub = Math.sqrt(distSubSq);
lv.phase += dt * 1.4;
lv.ringA.rotation.z += dt * 1.1;
lv.ringA.rotation.x = Math.sin(lv.phase) * 0.6;
lv.ringB.rotation.y -= dt * 1.5;
lv.mesh.position.y = lv.home.y + Math.sin(lv.phase) * 8;
for (let t = 0; t < lv.tendrils.length; t++) {
lv.tendrils[t].rotation.x = Math.sin(lv.phase * 2 + t) * 0.45;
lv.tendrils[t].rotation.z = Math.cos(lv.phase * 2 + t) * 0.45;
}
if (distSub < 105 && !sub.docked) {
setThreatAlert('👁️ ABYSSAL LEVIATHAN VORTEX!', 0.5);
tmpVecA.copy(lv.mesh.position).sub(sub.pos).normalize();
const pullStrength = (1 - distSub / 105) * 34;
sub.vel.addScaledVector(tmpVecA, pullStrength * dt);
if (lv.orbCooldown <= 0) {
lv.orbCooldown = 3.8;
sound.playThreatWarning('leviathan');
spawnAbyssalOrb(lv.mesh.position, sub.pos);
}
}
if (distSub < 10.5 && sub.invuln <= 0) {
sub.hull = Math.max(0, sub.hull - 34);
sub.invuln = 1.6;
state.camShake = 1.6;
tmpVecA.copy(sub.pos).sub(lv.mesh.position).normalize();
sub.vel.copy(tmpVecA.multiplyScalar(50));
sound.playHit();
addFloatingText(sub.pos, '-34 Hull (Leviathan Crush)', '#f472b6');
}
}
for (let i = state.hazards.length - 1; i >= 0; i--) {
const h = state.hazards[i];
h.life -= dt;
if (h.kind === 'emp' || h.kind === 'screech') {
h.r += h.speed * dt;
h.mesh.scale.setScalar(h.r);
h.mesh.material.opacity = Math.max(0, (1 - h.r / h.maxR) * 0.85);
const d = sub.pos.distanceTo(h.pos);
if (!h.hit && Math.abs(d - h.r) < 3.6 && sub.invuln <= 0) {
h.hit = true;
sub.hull = Math.max(0, sub.hull - h.dmg);
sub.invuln = 1.0;
state.camShake = 1.0;
sound.playHit();
if (h.kind === 'emp') {
sub.boost = Math.max(0, sub.boost - 40);
addFloatingText(sub.pos, `-${h.dmg} Hull (EMP Shock)`, '#e879f9');
} else {
state.disorient = 2.4;
addFloatingText(sub.pos, `-${h.dmg} Hull (Sonic Screech)`, '#22d3ee');
}
}
if (h.r >= h.maxR || h.life <= 0) {
worldGroup.remove(h.mesh);
state.hazards.splice(i, 1);
}
} else if (h.kind === 'ink') {
const progress = 1 - h.life / h.maxLife;
const curR = h.r + (h.maxR - h.r) * Math.min(1, progress * 2.2);
h.mesh.scale.setScalar(curR / 2.6);
h.mesh.material.opacity = Math.max(0, (h.life / h.maxLife) * 0.84);
if (sub.pos.distanceTo(h.pos) < curR + 2) {
state.inkBlind = Math.max(state.inkBlind, 1.4);
}
if (h.life <= 0) {
worldGroup.remove(h.mesh);
state.hazards.splice(i, 1);
}
} else if (h.kind === 'orb') {
tmpVecA.copy(sub.pos).sub(h.pos).normalize();
h.vel.lerp(tmpVecA.multiplyScalar(28), Math.min(1, dt * 1.9));
h.pos.addScaledVector(h.vel, dt);
h.mesh.position.copy(h.pos);
if (h.pos.distanceTo(sub.pos) < 4.2) {
if (sub.invuln <= 0) {
sub.hull = Math.max(0, sub.hull - h.dmg);
sub.invuln = 1.2;
state.camShake = 1.1;
sound.playHit();
addFloatingText(sub.pos, `-${h.dmg} Hull (Abyssal Orb)`, '#f472b6');
}
worldGroup.remove(h.mesh);
state.hazards.splice(i, 1);
} else if (h.life <= 0) {
worldGroup.remove(h.mesh);
state.hazards.splice(i, 1);
}
}
}
for (let i = state.bubbles.length - 1; i >= 0; i--) {
const b = state.bubbles[i];
b.mesh.position.y += b.vy * dt;
b.life -= dt;
if (b.life <= 0 || b.mesh.position.y > 1.8) {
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
const desiredCamY = sub.pos.y + 4.8 - sub.pitch * 3;
tmpVecA.set(
sub.pos.x - fx * 14.5,
sub.surfaced ? Math.max(2.6, desiredCamY) : Math.min(-0.6, desiredCamY),
sub.pos.z - fz * 14.5
);
state.camPos.lerp(tmpVecA, Math.min(1, dt * 6.5));
tmpVecB.set(
sub.pos.x + fx * 12,
sub.pos.y + sub.pitch * 4,
sub.pos.z + fz * 12
);
state.camLook.lerp(tmpVecB, Math.min(1, dt * 8));
} else {
state.camPos.set(sub.pos.x + fx * 1.5, sub.pos.y + 0.35, sub.pos.z + fz * 1.5);
state.camLook.set(sub.pos.x + fx * 24, sub.pos.y + sub.pitch * 12, sub.pos.z + fz * 24);
}
camera.position.copy(state.camPos);
if (state.camShake > 0) {
camera.position.x += rand(-state.camShake, state.camShake);
camera.position.y += rand(-state.camShake, state.camShake);
state.camShake = Math.max(0, state.camShake - 2.6 * dt);
}
camera.lookAt(state.camLook);
updateEnvironmentByDepth(depth, camera.position.y > 0.08);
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
tmpVecA.set(0, -4, 0);
const distM = Math.round(tmpVecA.distanceTo(state.sub.pos) * DEPTH_SCALE);
const p = projectToScreen(tmpVecA);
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
octx.fillText(`⚓ BUOY ${distM.toLocaleString()}m`, cx, cy - 11);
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
octx.fillText(t.isRelic ? `★ RELIC ${distM.toLocaleString()}m` : `${distM.toLocaleString()}m`, p.x, p.y - r - 5);
octx.restore();
}
const drawCreatureBlips = (arr, color, labelFn, radius = 15) => {
for (const c of arr) {
if (c.pinged <= 0) continue;
const p = projectToScreen(c.mesh.position);
if (p.behind) continue;
octx.save();
octx.globalAlpha = Math.min(1, c.pinged / 2) * 0.88;
octx.strokeStyle = color;
octx.setLineDash([4, 4]);
octx.lineWidth = 2;
octx.beginPath();
octx.arc(p.x, p.y, radius, 0, Math.PI * 2);
octx.stroke();
if (labelFn) {
octx.setLineDash([]);
octx.fillStyle = color;
octx.font = '700 9px Inter, sans-serif';
octx.textAlign = 'center';
octx.fillText(labelFn(c), p.x, p.y - radius - 4);
}
octx.restore();
}
};
drawCreatureBlips(state.rays, '#34d399', () => 'MANTA RAY', 12);
drawCreatureBlips(state.turtles, '#4ade80', () => 'TURTLE', 11);
drawCreatureBlips(state.sharks, '#fb923c', c => c.species.toUpperCase(), 16);
drawCreatureBlips(state.jellies, '#e879f9', () => 'VOLT JELLY', 14);
drawCreatureBlips(state.squids, '#fb7185', () => 'GIANT SQUID', 16);
drawCreatureBlips(state.stalkers, '#f43f5e', () => 'ANGLER', 16);
drawCreatureBlips(state.serpents, '#22d3ee', () => 'VOID SERPENT', 18);
drawCreatureBlips(state.leviathans, '#f472b6', () => 'LEVIATHAN', 22);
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
const dpr = Math.min(window.devicePixelRatio || 1, 2);
renderer.setPixelRatio(dpr);
renderer.setSize(W, H);
camera.aspect = W / H;
camera.updateProjectionMatrix();
overlayCanvas.width = Math.loor(W * dpr);
overlayCanvas.height = Math.floor(H * dpr);
octx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
if (window.visualViewport) {window.visualViewport.addEventListener('resize', resize);}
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
