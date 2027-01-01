const tmpFogColor = new THREE.Color();
const tmpAmbColor = new THREE.Color();
const tmpVecA = new THREE.Vector3();
const tmpVecB = new THREE.Vector3();
const kelpDummy = new THREE.Object3D();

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
  const deepFactor = Math.min(1, depth / 5500);
  beamMat.opacity = 0.055 + deepFactor * 0.145;
}

function update(dt) {
  state.time += dt;
  const sub = state.sub;

  if (waterSurfaceMesh) {
    textures.waterTex.offset.x = state.time * 0.035;
    textures.waterTex.offset.y = state.time * 0.022;
  }
  if (buoyBeaconMesh) {
    buoyBeaconMesh.material.color.setHex(Math.sin(state.time * 4.5) > 0 ? 0x38bdf8 : 0x0369a1);
  }
  if (dockRingMesh) {
    dockRingMesh.rotation.z = state.time * 0.5;
  }

  // Gently sway instanced kelp when near the upper shallows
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

  // Keep marine snow plankton centered seamlessly around the submarine
  if (planktonPoints) {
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
    updateEnvironmentByDepth(200);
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
  if (boosting) sub.boost = Math.max(0, sub.boost - 28 * dt);
  else sub.boost = Math.min(100, sub.boost + 20 * dt);

  sub.yaw += turnIn * 1.9 * dt;
  const speedMult = getSpeedMult();
  const thrust = (boosting ? 110 : 58) * speedMult;
  const fx = -Math.sin(sub.yaw);
  const fz = -Math.cos(sub.yaw);
  sub.vel.x += fx * forwardIn * thrust * dt;
  sub.vel.z += fz * forwardIn * thrust * dt;
  sub.vel.y += vertIn * (boosting ? 82 : 46) * speedMult * dt;

  const drag = Math.pow(0.14, dt);
  sub.vel.multiplyScalar(drag);
  sub.pos.addScaledVector(sub.vel, dt);

  const horizDist = Math.hypot(sub.pos.x, sub.pos.z);
  if (horizDist > BASIN_RADIUS) {
    sub.pos.x = (sub.pos.x / horizDist) * BASIN_RADIUS;
    sub.pos.z = (sub.pos.z / horizDist) * BASIN_RADIUS;
  }
  sub.pos.y = Math.max(-(MAX_DEPTH_U - 14), Math.min(-2.5, sub.pos.y));

  const targetPitch = Math.max(-0.42, Math.min(0.42, sub.vel.y * 0.016));
  const targetRoll = Math.max(-0.32, Math.min(0.32, turnIn * 0.25));
  sub.pitch += (targetPitch - sub.pitch) * Math.min(1, dt * 6);
  sub.roll += (targetRoll - sub.roll) * Math.min(1, dt * 6);

  subGroup.position.copy(sub.pos);
  subGroup.rotation.order = 'YXZ';
  subGroup.rotation.set(sub.pitch, sub.yaw, sub.roll);
  propGroup.rotation.z += dt * (hasMove ? (boosting ? 38 : 22) : 6);

  if (hasMove && Math.random() < (boosting ? 0.65 : 0.28)) {
    const sternX = sub.pos.x - fx * 3.3 + rand(-0.4, 0.4);
    const sternY = sub.pos.y + rand(-0.3, 0.3);
    const sternZ = sub.pos.z - fz * 3.3 + rand(-0.4, 0.4);
    spawnBubble(sternX, sternY, sternZ, boosting ? 1.2 : 0.78, 5.5);
  }

  // Rock & Ruin collision (fast squared-distance pre-check)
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
  updateEnvironmentByDepth(depth);

  const distToDock = Math.hypot(sub.pos.x, sub.pos.y + 6, sub.pos.z);
  const wasDocked = sub.docked;
  sub.docked = distToDock < 18;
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

  // Sonar Wave Expansion (fast for the 20x ocean basin)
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
    for (const j of state.jellies) {
      if (Math.abs(j.mesh.position.distanceTo(w.origin) - w.r) < 16) j.pinged = 6.5;
    }
    for (const s of state.stalkers) {
      if (Math.abs(s.mesh.position.distanceTo(w.origin) - w.r) < 16) s.pinged = 6.5;
    }
    if (w.r >= w.maxR) {
      worldGroup.remove(w.mesh);
      state.sonarWaves.splice(i, 1);
    }
  }

  // Hydrothermal Oxygen Vents
  for (let i = 0; i < state.vents.length; i++) {
    const v = state.vents[i];
    const distSq = v.pos.distanceToSquared(sub.pos);
    if (distSq > 22500) continue; // skip vents > 150u away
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

  // Treasures & Ancient Relics
  for (let i = 0; i < state.treasures.length; i++) {
    const t = state.treasures[i];
    if (t.collected) continue;
    if (t.pinged > 0) t.pinged -= dt;
    const distSq = t.pos.distanceToSquared(sub.pos);
    if (distSq > 48400) continue; // only spin/check within 220u
    t.mesh.rotation.y += dt * (t.isRelic ? 1.1 : 1.5);
    if (t.ring) t.ring.rotation.x = Math.sin(state.time * 1.4) * 0.7;
    if (distSq < 42.25) { // 6.5u pickup radius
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

  // Schooling Fish (culled to 240u radius)
  for (let i = 0; i < state.fish.length; i++) {
    const f = state.fish[i];
    const distSq = f.mesh.position.distanceToSquared(sub.pos);
    if (distSq > 57600) continue;
    tmpVecA.copy(f.mesh.position).sub(sub.pos);
    const dist = Math.sqrt(distSq);
    if (dist < 22 && dist > 0.1) {
      f.vel.addScaledVector(tmpVecA.divideScalar(dist), 28 * dt);
    }
    if (f.vel.lengthSq() > 225) f.vel.setLength(15);
    f.mesh.position.addScaledVector(f.vel, dt);
    if (Math.hypot(f.mesh.position.x, f.mesh.position.z) > BASIN_RADIUS - 18) {
      f.vel.x *= -1; f.vel.z *= -1;
    }
    f.mesh.position.y = Math.max(-440, Math.min(-6, f.mesh.position.y));
    tmpVecB.copy(f.mesh.position).add(f.vel);
    f.mesh.lookAt(tmpVecB);
  }

  // Volt Jellies
  for (let i = 0; i < state.jellies.length; i++) {
    const j = state.jellies[i];
    if (j.pinged > 0) j.pinged -= dt;
    const distSq = j.basePos.distanceToSquared(sub.pos);
    if (distSq > 67600) continue; // 260u cull
    j.phase += dt * 1.6;
    j.mesh.position.set(
      j.basePos.x + Math.sin(j.phase * 0.7) * 5.5,
      j.basePos.y + Math.sin(j.phase) * 4.2,
      j.basePos.z + Math.sin(j.phase * 0.6) * 5.5
    );
    const pulse = 1 + Math.sin(j.phase * 2.2) * 0.1;
    j.mesh.scale.set(pulse, 1 / pulse, pulse);
    const dSq = j.mesh.position.distanceToSquared(sub.pos);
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

  // Abyssal Angler Stalkers
  for (let i = 0; i < state.stalkers.length; i++) {
    const s = state.stalkers[i];
    if (s.pinged > 0) s.pinged -= dt;
    const distSubSq = s.mesh.position.distanceToSquared(sub.pos);
    if (distSubSq > 78400) continue; // 280u cull
    s.phase += dt * 3;
    const distSub = Math.sqrt(distSubSq);
    const distHome = s.mesh.position.distanceTo(s.home);
    if (distSub < 52 && distHome < 95) {
      s.alert = Math.min(1, s.alert + dt * 2.5);
      tmpVecA.copy(sub.pos).sub(s.mesh.position).normalize();
      s.vel.addScaledVector(tmpVecA, 32 * dt);
      s.lure.material.color.setHex(0xfb7185);
      s.lureHalo.material.color.setHex(0xfb7185);
    } else {
      s.alert = Math.max(0, s.alert - dt);
      tmpVecA.set(
        s.home.x + Math.cos(state.time * 0.4 + s.phase) * 18,
        s.home.y + Math.sin(state.time * 0.3) * 6,
        s.home.z + Math.sin(state.time * 0.4 + s.phase) * 18
      );
      s.vel.addScaledVector(tmpVecA.sub(s.mesh.position), 0.7 * dt);
      s.lure.material.color.setHex(0x38bdf8);
      s.lureHalo.material.color.setHex(0x38bdf8);
    }
    const maxSpd = s.alert > 0.3 ? 22 : 8.5;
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
    tmpVecA.set(
      sub.pos.x - fx * 14.5,
      Math.min(-0.8, sub.pos.y + 4.8 - sub.pitch * 3),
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
    state.camPos.set(sub.pos.x + fx * 1.5, sub.pos.y + 0.22, sub.pos.z + fz * 1.5);
    state.camLook.set(sub.pos.x + fx * 24, sub.pos.y + sub.pitch * 12, sub.pos.z + fz * 24);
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
    octx.style = '700 10px Inter, sans-serif';
    octx.textAlign = 'center';
    octx.fillText(t.isRelic ? `★ RELIC ${distM.toLocaleString()}m` : `${distM.toLocaleString()}m`, p.x, p.y - r - 5);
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
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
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
  if (rafId) {cancelAnimationFrame(rafId);}
  rafId = requestAnimationFrame(loop);
};