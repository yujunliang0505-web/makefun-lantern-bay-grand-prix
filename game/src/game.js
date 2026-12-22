// Lantern Bay Grand Prix — an original kart racer around a dusk harbour.
// Eight karts, three laps, item boxes, drift boosts and a finish line you
// can cross first. Keyboard and mouse, static files, no network.
//
// Screenshot scenes: ?shot=grid | race | boost | finish render fixed
// states of the real game (the same states screenshots/ were taken from).

import { draw, W, H } from './art.js';
import {
  atS, nearest, bendAhead, START_S, TRACK_LEN, ROAD_HALF, WALL, LAPS,
  ITEM_STATIONS, BOOST_STATIONS, TOKEN_STATIONS, wrapS,
} from './track.js';
import { ensureAudio, engine, sfx, toggleMute, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');

const RACERS = [
  { name: 'YOU', color: '#e4572e', colorDark: '#a83a1c', colorLight: '#ff8a5c', helmet: '#f4ead8', suit: '#20304d' },
  { name: 'Mabel', color: '#2a9d8f', colorDark: '#1c6b61', colorLight: '#4cc9b8', helmet: '#ffd98a', suit: '#173f39' },
  { name: 'Otto', color: '#4361ee', colorDark: '#2c43a8', colorLight: '#7b93ff', helmet: '#f4ead8', suit: '#1d2a5e' },
  { name: 'Pip', color: '#f2b134', colorDark: '#bd8416', colorLight: '#ffd166', helmet: '#e4572e', suit: '#5e4310' },
  { name: 'Suki', color: '#e76f9a', colorDark: '#b04a70', colorLight: '#ffa4c4', helmet: '#ffffff', suit: '#5e2440' },
  { name: 'Bram', color: '#5b8e7d', colorDark: '#3d6355', colorLight: '#8ab8a6', helmet: '#f2b134', suit: '#27473c' },
  { name: 'Noor', color: '#7b5ea7', colorDark: '#553f78', colorLight: '#a98bd1', helmet: '#ffd98a', suit: '#37275c' },
  { name: 'Felix', color: '#e9e4d8', colorDark: '#b5ad9c', colorLight: '#ffffff', helmet: '#4361ee', suit: '#3a4152' },
];
const ITEMS = ['boost', 'shield', 'slick', 'lantern'];

const G = {
  state: 'menu', time: 0, raceTime: 0, countT: 0,
  karts: [], boxes: [], tokens: [], slicks: [], particles: [], skids: [],
  standings: [], banner: '', bannerT: 0,
  camera: { x: 0, y: 0, z: 0.92 },
  player: null,
};

function makeKart(def, idx) {
  // Grid: two columns behind the start line, player in 4th slot.
  const order = [3, 0, 1, 2, 4, 5, 6, 7];
  const slot = order[idx];
  const row = Math.floor(slot / 2), col = slot % 2;
  const s = START_S - 56 - row * 64 - col * 24;
  const lat = col === 0 ? -44 : 44;
  const p = atS(s, lat);
  return {
    ...def, idx, number: idx + 1, isPlayer: idx === 0,
    x: p.x, y: p.y, heading: p.angle, vx: 0, vy: 0, speed: 0, steerVis: 0,
    hint: p.i, s: wrapS(s), lateral: lat, total: -(56 + row * 64 + col * 24),
    lap: 1, place: slot + 1, item: null, tokens: 0,
    boostT: 0, shieldT: 0, spinT: 0, driftCharge: 0, drifting: false,
    finished: false, finishTime: 0, lapStart: 0, bestLap: 0,
    aiSkill: 0.90 + ((idx * 37) % 10) * 0.012, aiOffset: (idx % 3 - 1) * 34,
    aiItemT: 2 + idx, stuckT: 0,
  };
}

function resetRace() {
  G.karts = RACERS.map(makeKart);
  G.player = G.karts[0];
  G.boxes = [];
  for (const s of ITEM_STATIONS) for (const lat of [-52, 0, 52]) {
    const p = atS(s, lat); G.boxes.push({ x: p.x, y: p.y, live: true, respawn: 0 });
  }
  G.tokens = TOKEN_STATIONS.map((s, i) => {
    const p = atS(s, Math.sin(i * 1.7) * 52);
    return { x: p.x, y: p.y, live: true, respawn: 0 };
  });
  G.slicks = []; G.particles = []; G.skids = [];
  G.raceTime = 0; G.banner = ''; G.bannerT = 0;
  updateStandings();
  snapCamera();
}

function snapCamera() {
  G.camera.x = G.player.x; G.camera.y = G.player.y;
}

function banner(text, dur = 2.2) { G.banner = text; G.bannerT = dur; }

function updateStandings() {
  G.standings = [...G.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.total - a.total;
  });
  G.standings.forEach((k, i) => { k.place = i + 1; });
}

// ---- input ----------------------------------------------------------------
const keys = {};
let pointer = null; // {x,y} in canvas coords while held
addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys[e.code] = true;
  ensureAudio();
  if (e.code === 'Enter') advance();
  if (e.code === 'Space' || e.code === 'KeyE') useItem(G.player);
  if (e.code === 'KeyM') banner(toggleMute() ? 'SOUND OFF' : 'SOUND ON', 1.2);
  if (e.code === 'KeyP') {
    if (G.state === 'race') G.state = 'paused';
    else if (G.state === 'paused') G.state = 'race';
  }
  if (e.code === 'KeyR' && G.state !== 'menu') startCountdown();
});
addEventListener('keyup', (e) => { keys[e.code] = false; });

function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
}
canvas.addEventListener('pointerdown', (e) => {
  ensureAudio();
  const p = canvasPos(e);
  if (G.state === 'menu' || G.state === 'finished') { advance(); return; }
  // clicking the item slot fires the item; holding elsewhere steers
  if (p.x > W - 238 && p.y > H - 132) { useItem(G.player); return; }
  pointer = p;
});
canvas.addEventListener('pointermove', (e) => { if (pointer) pointer = canvasPos(e); });
addEventListener('pointerup', () => { pointer = null; });

function advance() {
  ensureAudio(); sfx.click();
  if (G.state === 'menu' || G.state === 'finished') startCountdown();
}
function startCountdown() {
  resetRace();
  G.state = 'countdown'; G.countT = 3.6; G.lastCount = 4;
}

// ---- items ------------------------------------------------------------------
function grantItem(k) {
  // trailing karts draw stronger items, leaders mostly shields and slicks
  const r = Math.random();
  if (k.place >= 6) k.item = r < 0.45 ? 'lantern' : r < 0.8 ? 'boost' : 'shield';
  else if (k.place <= 2) k.item = r < 0.4 ? 'shield' : r < 0.75 ? 'slick' : 'boost';
  else k.item = ITEMS[Math.floor(r * ITEMS.length)];
  if (k.isPlayer) sfx.pickup();
}

function useItem(k) {
  if (!k || !k.item || G.state !== 'race' || k.spinT > 0) return;
  const item = k.item; k.item = null;
  if (item === 'boost') { k.boostT = Math.max(k.boostT, 1.5); if (k.isPlayer) sfx.boost(); }
  if (item === 'lantern') { k.boostT = Math.max(k.boostT, 2.8); k.shieldT = Math.max(k.shieldT, 2.8); if (k.isPlayer) sfx.boost(); }
  if (item === 'shield') { k.shieldT = 7; if (k.isPlayer) sfx.shield(); }
  if (item === 'slick') {
    G.slicks.push({
      x: k.x - Math.cos(k.heading) * 44, y: k.y - Math.sin(k.heading) * 44,
      rot: k.heading, owner: k, age: 0,
    });
    if (k.isPlayer) sfx.splat();
  }
}

// ---- driving ------------------------------------------------------------------
const MAX_SPEED = 430, BOOST_SPEED = 610;

function driveKart(k, dt, input) {
  const fx = Math.cos(k.heading), fy = Math.sin(k.heading);
  let fSpeed = k.vx * fx + k.vy * fy;
  let latSpeed = -k.vx * fy + k.vy * fx;
  const offRoad = Math.abs(k.lateral) > ROAD_HALF;
  const top = (k.boostT > 0 ? BOOST_SPEED : MAX_SPEED) * (offRoad ? 0.45 : 1) * (k.isPlayer ? 1 : k.aiSkill);

  if (k.spinT > 0) {
    k.spinT -= dt;
    k.heading += dt * 9;
    fSpeed *= Math.pow(0.12, dt); latSpeed *= Math.pow(0.12, dt);
  } else {
    if (input.throttle) fSpeed += (k.boostT > 0 ? 560 : 380) * dt;
    if (input.brake) fSpeed -= (fSpeed > 12 ? 620 : 260) * dt;
    // steering bites harder at speed, and drifting sharpens the turn
    const grip = k.drifting ? 2.2 : 9;
    const steerAuthority = 2.35 * Math.min(1, Math.abs(fSpeed) / 150) * (fSpeed < 0 ? -1 : 1);
    k.heading += input.steer * steerAuthority * (k.drifting ? 1.45 : 1) * dt;
    k.steerVis += (input.steer - k.steerVis) * Math.min(1, dt * 10);
    latSpeed *= Math.pow(1 / (1 + grip), dt * 3.2);
    if (k.isPlayer) {
      if (k.drifting && Math.abs(input.steer) > 0.3 && fSpeed > 200) {
        k.driftCharge = Math.min(1.4, k.driftCharge + dt * 0.85);
        spawnParticles(k.x - fx * 26, k.y - fy * 26, 2, '#ffd98a', 60, 3.4);
        G.skids.push({ x1: k.x - fx * 20 - fy * 15, y1: k.y - fy * 20 + fx * 15, x2: k.x - fx * 26 - fy * 15, y2: k.y - fy * 26 + fx * 15 });
        if (G.skids.length > 420) G.skids.splice(0, G.skids.length - 420);
      }
    }
  }
  // drag + caps
  fSpeed -= fSpeed * (offRoad ? 1.15 : 0.42) * dt;
  if (!input.throttle && k.boostT <= 0) fSpeed -= fSpeed * 0.55 * dt;
  fSpeed = Math.max(-150, Math.min(top, fSpeed));
  const nfx = Math.cos(k.heading), nfy = Math.sin(k.heading);
  k.vx = nfx * fSpeed - nfy * latSpeed;
  k.vy = nfy * fSpeed + nfx * latSpeed;
  k.x += k.vx * dt; k.y += k.vy * dt;
  k.speed = fSpeed;
  if (k.boostT > 0) {
    k.boostT -= dt;
    spawnParticles(k.x - nfx * 34, k.y - nfy * 34, 3, '#ff9a3c', 130, 4.5);
  }
  if (k.shieldT > 0) k.shieldT -= dt;
  if (offRoad && Math.abs(fSpeed) > 90)
    spawnParticles(k.x, k.y, 1, '#9db98a', 70, 4);
}

function spawnParticles(x, y, n, color, spread, r) {
  for (let i = 0; i < n; i++) {
    if (G.particles.length > 360) return;
    G.particles.push({
      x, y, vx: (Math.random() - 0.5) * spread, vy: (Math.random() - 0.5) * spread,
      life: 0.55, max: 0.55, color, r: r * (0.6 + Math.random() * 0.8),
    });
  }
}

function playerInput() {
  let steer = 0, throttle = false, brake = false;
  if (keys.KeyA || keys.ArrowLeft) steer -= 1;
  if (keys.KeyD || keys.ArrowRight) steer += 1;
  if (keys.KeyW || keys.ArrowUp) throttle = true;
  if (keys.KeyS || keys.ArrowDown) brake = true;
  const p = G.player;
  const wantDrift = !!(keys.ShiftLeft || keys.ShiftRight);
  if (wantDrift && !p.drifting && Math.abs(p.speed) > 180) p.drifting = true;
  if (!wantDrift && p.drifting) {
    p.drifting = false;
    if (p.driftCharge >= 0.55) { p.boostT = Math.max(p.boostT, 0.7 + p.driftCharge * 0.6); sfx.boost(); }
    p.driftCharge = 0;
  }
  if (pointer) {
    // hold the mouse: the kart chases the pointer and keeps its foot down
    const wx = G.camera.x + (pointer.x - W / 2) / G.camera.z;
    const wy = G.camera.y + (pointer.y - H / 2) / G.camera.z;
    let d = Math.atan2(wy - p.y, wx - p.x) - p.heading;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    steer = Math.max(-1, Math.min(1, d * 2.2));
    throttle = true;
  }
  return { steer, throttle, brake };
}

function aiInput(k, dt) {
  const look = 150 + Math.abs(k.speed) * 0.55;
  const wobble = Math.sin(G.raceTime * 0.35 + k.idx * 2.1) * 26;
  const target = atS(k.s + look, k.aiOffset + wobble);
  let d = Math.atan2(target.y - k.y, target.x - k.x) - k.heading;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  const bend = bendAhead(k.s, 300);
  // gentle rubber-banding keeps the pack honest without cheating visibly
  const gap = k.total - G.player.total;
  const pace = 1 + Math.max(-0.045, Math.min(0.06, -gap / 9000));
  const cornerSpeed = MAX_SPEED * k.aiSkill * pace * (1 - bend * 0.42);
  const throttle = k.speed < cornerSpeed || k.boostT > 0;
  const brake = k.speed > cornerSpeed + 70;
  k.drifting = bend > 0.55 && k.speed > 260;
  // spend items with a little theatre
  k.aiItemT -= dt;
  if (k.item && k.aiItemT <= 0) { useItem(k); k.aiItemT = 2.5 + Math.random() * 3; }
  // unstick: reverse briefly if beached on a wall
  if (Math.abs(k.speed) < 14 && G.raceTime > 2) k.stuckT += dt; else k.stuckT = 0;
  if (k.stuckT > 1.1) { k.stuckT = -0.7; return { steer: -Math.sign(d || 1), throttle: false, brake: true }; }
  return { steer: Math.max(-1, Math.min(1, d * 2.4)), throttle, brake };
}

// ---- per-frame update ---------------------------------------------------------
function updateKartTrack(k, dt) {
  const near = nearest(k.x, k.y, k.hint);
  k.hint = near.i;
  let delta = near.s - k.s;
  if (delta > TRACK_LEN / 2) delta -= TRACK_LEN;
  if (delta < -TRACK_LEN / 2) delta += TRACK_LEN;
  k.s = near.s; k.lateral = near.lateral;
  if (G.state === 'race' && !k.finished) {
    const before = k.total;
    k.total += delta;
    const lapBefore = Math.floor(before / TRACK_LEN), lapAfter = Math.floor(k.total / TRACK_LEN);
    if (lapAfter > lapBefore && k.total > 0) {
      k.lap = lapAfter + 1;
      if (k.lap > 1 && k.lapStart > 0) {
        const lt = G.raceTime - k.lapStart;
        if (!k.bestLap || lt < k.bestLap) k.bestLap = lt;
      }
      k.lapStart = G.raceTime;
      if (k.isPlayer && k.lap <= LAPS) {
        banner(k.lap === LAPS ? 'FINAL LAP!' : `LAP ${k.lap}`, 2.0);
        sfx.lap();
      }
    }
    if (k.total >= LAPS * TRACK_LEN) {
      k.finished = true; k.finishTime = G.raceTime;
      updateStandings();
      if (k.isPlayer) {
        G.state = 'finished';
        sfx.fanfare();
        for (let i = 0; i < 90; i++)
          spawnParticles(k.x + (Math.random() - 0.5) * 260, k.y - 60 - Math.random() * 120, 1,
            ['#ffd98a', '#e4572e', '#2a9d8f', '#e76f9a'][i % 4], 60, 5);
      }
    }
  }
  // tyre wall: soft bounce back toward the asphalt
  if (Math.abs(k.lateral) > WALL) {
    const p = atS(k.s, Math.sign(k.lateral) * WALL);
    k.x = p.x; k.y = p.y;
    const into = k.vx * p.nx * Math.sign(k.lateral) + k.vy * p.ny * Math.sign(k.lateral);
    if (into > 0) {
      k.vx -= p.nx * Math.sign(k.lateral) * into * 1.45;
      k.vy -= p.ny * Math.sign(k.lateral) * into * 1.45;
      if (k.isPlayer && into > 90) { sfx.bump(); spawnParticles(k.x, k.y, 8, '#f4ead8', 160, 3.5); }
    }
    k.lateral = Math.sign(k.lateral) * WALL;
  }
}

function updatePickups(dt) {
  for (const box of G.boxes) {
    if (!box.live) { box.respawn -= dt; if (box.respawn <= 0) box.live = true; continue; }
    for (const k of G.karts) {
      if (k.item || k.finished) continue;
      if ((k.x - box.x) ** 2 + (k.y - box.y) ** 2 < 42 ** 2) {
        box.live = false; box.respawn = 6;
        grantItem(k);
        spawnParticles(box.x, box.y, 10, '#8fe3ff', 150, 4);
        break;
      }
    }
  }
  for (const t of G.tokens) {
    if (!t.live) { t.respawn -= dt; if (t.respawn <= 0) t.live = true; continue; }
    const p = G.player;
    if ((p.x - t.x) ** 2 + (p.y - t.y) ** 2 < 40 ** 2) {
      t.live = false; t.respawn = 14; p.tokens++;
      sfx.token();
      spawnParticles(t.x, t.y, 7, '#ffb347', 110, 3.6);
    }
  }
  for (const s of G.slicks) {
    s.age += dt;
    if (s.age < 0.8) continue;
    for (const k of G.karts) {
      if (k === s.owner || k.spinT > 0 || k.finished) continue;
      if ((k.x - s.x) ** 2 + (k.y - s.y) ** 2 < 38 ** 2) {
        if (k.shieldT > 0) { k.shieldT = 0; s.age = 99; if (k.isPlayer) sfx.shield(); }
        else {
          k.spinT = 1.15; s.age = 99;
          spawnParticles(k.x, k.y, 14, '#4a3f78', 170, 4.5);
          if (k.isPlayer) { banner('INKED!', 1.4); sfx.splat(); }
        }
      }
    }
  }
  G.slicks = G.slicks.filter((s) => s.age < 16);
  // boost pads
  for (const k of G.karts) {
    for (const s of BOOST_STATIONS) {
      let d = wrapS(k.s - s);
      if (d > TRACK_LEN / 2) d -= TRACK_LEN;
      if (Math.abs(d) < 34 && Math.abs(Math.abs(k.lateral) - 46) < 40 && k.boostT < 0.4) {
        k.boostT = 0.85;
        if (k.isPlayer) sfx.boost();
      }
    }
  }
}

function collideKarts() {
  for (let i = 0; i < G.karts.length; i++) for (let j = i + 1; j < G.karts.length; j++) {
    const a = G.karts[i], b = G.karts[j];
    const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
    if (d2 > 52 ** 2 || d2 === 0) continue;
    const d = Math.sqrt(d2), push = (52 - d) / 2, ux = dx / d, uy = dy / d;
    a.x -= ux * push; a.y -= uy * push;
    b.x += ux * push; b.y += uy * push;
    const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
    if (rel < 0) {
      a.vx += ux * rel * 0.55; a.vy += uy * rel * 0.55;
      b.vx -= ux * rel * 0.55; b.vy -= uy * rel * 0.55;
      if ((a.isPlayer || b.isPlayer) && rel < -70) sfx.bump();
    }
  }
}

function step(dt) {
  G.time += dt;
  if (G.bannerT > 0) G.bannerT -= dt;
  for (const pt of G.particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt; }
  G.particles = G.particles.filter((pt) => pt.life > 0);

  if (G.state === 'countdown') {
    G.countT -= dt;
    const n = Math.ceil(G.countT);
    if (n !== G.lastCount && n >= 1) { G.lastCount = n; sfx.count(false); }
    if (G.countT <= 0) { G.state = 'race'; banner('GO!', 1.1); sfx.count(true); }
  } else if (G.state === 'race' || G.state === 'finished') {
    if (G.state === 'race') G.raceTime += dt;
    for (const k of G.karts) {
      const input = k.finished
        ? aiInput(k, dt)
        : k.isPlayer && G.state === 'race'
          ? playerInput()
          : aiInput(k, dt);
      driveKart(k, dt, input);
      updateKartTrack(k, dt);
    }
    collideKarts();
    updatePickups(dt);
    updateStandings();
  }
  // camera: follow with a little look-ahead, zoom out as speed climbs
  const p = G.player;
  const look = 0.32;
  const tx = p.x + p.vx * look, ty = p.y + p.vy * look;
  const ease = 1 - Math.pow(0.0015, dt);
  G.camera.x += (tx - G.camera.x) * ease;
  G.camera.y += (ty - G.camera.y) * ease;
  const targetZ = G.state === 'menu' ? 0.78 : 0.98 - Math.min(0.2, Math.abs(p.speed) / 3200);
  G.camera.z += (targetZ - G.camera.z) * Math.min(1, dt * 2.4);
  engine(Math.abs(p.speed) / BOOST_SPEED, G.state === 'race' && !isMuted());
}

// ---- screenshot scenes ---------------------------------------------------------
function placeKart(k, sOff, lat, speed = 0, total = null) {
  const p = atS(START_S + sOff, lat);
  k.x = p.x; k.y = p.y; k.heading = p.angle; k.hint = p.i;
  k.s = wrapS(START_S + sOff); k.lateral = lat;
  k.vx = Math.cos(p.angle) * speed; k.vy = Math.sin(p.angle) * speed; k.speed = speed;
  if (total !== null) k.total = total;
}
function setupShot(name) {
  resetRace();
  G.time = 12.4;
  if (name === 'grid') {
    G.state = 'countdown'; G.countT = 2.4;
    G.camera.x = G.player.x + 130; G.camera.y = G.player.y - 10; G.camera.z = 1.02;
  } else if (name === 'race') {
    G.state = 'race'; G.raceTime = 31.4;
    const base = 0.30 * TRACK_LEN;
    G.karts.forEach((k, i) => {
      placeKart(k, base + (3 - i) * 74, [-40, 34, -6, 48, -52, 12, -24, 58][i], 330, TRACK_LEN + base + (3 - i) * 74);
      k.lap = 2; k.item = i === 0 ? 'boost' : null;
    });
    G.player.tokens = 9;
    banner('LAP 2', 2);
    snapCamera(); G.camera.z = 0.94;
  } else if (name === 'boost') {
    G.state = 'race'; G.raceTime = 52.8;
    const base = 0.615 * TRACK_LEN;
    G.karts.forEach((k, i) => {
      placeKart(k, base + (2 - i) * 86, [-18, 42, -46, 8, 56, -30, 24, -58][i], 380, 2 * TRACK_LEN + base + (2 - i) * 86);
      k.lap = 3;
    });
    G.player.boostT = 1.6; G.player.shieldT = 4; G.player.item = 'lantern';
    G.player.tokens = 17; G.player.driftCharge = 0.8;
    G.slicks.push({ x: G.karts[3].x - 70, y: G.karts[3].y + 30, rot: 0.6, owner: G.karts[1], age: 3 });
    banner('FINAL LAP!', 2);
    snapCamera(); G.camera.z = 0.94;
  } else if (name === 'finish') {
    G.state = 'finished'; G.raceTime = 64.3;
    G.karts.forEach((k, i) => {
      placeKart(k, 90 - i * 62, [-34, 30, -8, 52, -54, 14, -22, 60][i], 300, LAPS * TRACK_LEN + 90 - i * 62);
      k.lap = 3; k.finished = i < 4; k.finishTime = i < 4 ? 62.1 + i * 1.7 : 0;
    });
    // player crossed first
    G.player.finished = true; G.player.finishTime = 62.1; G.player.bestLap = 19.8; G.player.tokens = 21;
    G.karts[1].finishTime = 63.8; G.karts[2].finishTime = 65.2; G.karts[3].finishTime = 67.0;
    updateStandings();
    G.camera.x = G.player.x + 60; G.camera.y = G.player.y; G.camera.z = 0.96;
  }
  updateStandings();
  draw(ctx, G);
}

// ---- main loop ------------------------------------------------------------------
resetRace();
if (SHOT) {
  setupShot(SHOT);
  // keep redrawing so headless capture sees a settled frame
  let frames = 0;
  const tick = () => { draw(ctx, G); if (++frames < 30) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
} else {
  let last = performance.now(), acc = 0;
  const frame = (now) => {
    acc += Math.min(0.1, (now - last) / 1000); last = now;
    const dt = 1 / 120;
    while (acc >= dt) { if (G.state !== 'paused') step(dt); acc -= dt; }
    draw(ctx, G);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// exposed for headless verification
window.__lanternBay = { G, step, startCountdown, useItem, TRACK_LEN };
