// Rendering: a dusk harbour seen from above. The camera follows the
// player's kart; the road is stroked from the sampled centreline, lanterns
// glow along the verges, and the HUD carries lap, position, item and map.

import {
  SAMPLES, N, ROAD_HALF, atS, START_S, LANTERNS, PINES, HOUSES, ROCKS,
  UMBRELLAS, ITEM_STATIONS, BOOST_STATIONS,
} from './track.js';

export const W = 1280, H = 720;
const TAU = Math.PI * 2;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function roadPath(ctx) {
  ctx.beginPath();
  ctx.moveTo(SAMPLES[0][0], SAMPLES[0][1]);
  for (let i = 1; i < N; i++) ctx.lineTo(SAMPLES[i][0], SAMPLES[i][1]);
  ctx.closePath();
}

function drawWorld(ctx, G, cam) {
  // sea to the south, meadow elsewhere, dusk gradient over both
  const g = ctx.createLinearGradient(cam.x - 900, cam.y - 600, cam.x + 500, cam.y + 700);
  g.addColorStop(0, '#3d6b4f'); g.addColorStop(0.55, '#4c7a52'); g.addColorStop(1, '#5d8455');
  ctx.fillStyle = g;
  ctx.fillRect(cam.x - W / (2 * cam.z) - 90, cam.y - H / (2 * cam.z) - 90, W / cam.z + 180, H / cam.z + 180);
  // mown stripes
  ctx.save(); ctx.globalAlpha = 0.07; ctx.fillStyle = '#ffffff';
  for (let x = Math.floor((cam.x - 900) / 180) * 180; x < cam.x + 1000; x += 360)
    ctx.fillRect(x, cam.y - 700, 180, 1400);
  ctx.restore();
  // the bay
  const sea = ctx.createLinearGradient(0, 800, 0, 1250);
  sea.addColorStop(0, '#e9d8a6'); sea.addColorStop(0.12, '#7fb5b5');
  sea.addColorStop(0.4, '#2a7f9e'); sea.addColorStop(1, '#14506e');
  ctx.fillStyle = sea; ctx.fillRect(cam.x - 1100, 800, 2200, 520);
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 3;
  for (let k = 0; k < 7; k++) {
    ctx.beginPath();
    for (let x = cam.x - 1050; x < cam.x + 1050; x += 42)
      ctx.lineTo(x, 852 + k * 52 + Math.sin(x * 0.012 + G.time * 1.6 + k) * 6);
    ctx.stroke();
  }
  for (const u of UMBRELLAS) {
    ctx.fillStyle = 'rgba(0,0,0,.18)';
    ctx.beginPath(); ctx.ellipse(u.x + 6, u.y + 8, 26, 10, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = u.c;
    ctx.beginPath(); ctx.arc(u.x, u.y, 24, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#7a5a3a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(u.x, u.y); ctx.lineTo(u.x + 4, u.y + 20); ctx.stroke();
  }
  for (const r of ROCKS) {
    ctx.fillStyle = '#8d9299';
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.72, r.x, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.25)';
    ctx.beginPath(); ctx.ellipse(r.x - r.r * 0.3, r.y - r.r * 0.3, r.r * 0.45, r.r * 0.3, 0, 0, TAU); ctx.fill();
  }
  for (const h of HOUSES) {
    ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(h.rot);
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fillRect(-h.w / 2 + 7, -h.h / 2 + 9, h.w, h.h);
    ctx.fillStyle = h.c; ctx.fillRect(-h.w / 2, -h.h / 2, h.w, h.h);
    ctx.fillStyle = h.roof; ctx.fillRect(-h.w / 2 - 3, -h.h / 2 - 3, h.w + 6, h.h * 0.58);
    ctx.fillStyle = 'rgba(255,214,120,.95)';
    ctx.fillRect(-h.w / 4, h.h * 0.12, 9, 9); ctx.fillRect(h.w / 6, h.h * 0.12, 9, 9);
    ctx.restore();
  }
  // road: kerbs, asphalt, centre dashes
  ctx.lineJoin = ctx.lineCap = 'round';
  roadPath(ctx); ctx.strokeStyle = '#c94f42'; ctx.lineWidth = ROAD_HALF * 2 + 26; ctx.stroke();
  roadPath(ctx); ctx.strokeStyle = '#f4ead8'; ctx.lineWidth = ROAD_HALF * 2 + 14; ctx.stroke();
  roadPath(ctx); ctx.strokeStyle = '#3a4152'; ctx.lineWidth = ROAD_HALF * 2; ctx.stroke();
  roadPath(ctx); ctx.strokeStyle = 'rgba(255,255,255,.10)'; ctx.lineWidth = ROAD_HALF * 2 - 34; ctx.stroke();
  ctx.setLineDash([34, 40]); roadPath(ctx);
  ctx.strokeStyle = 'rgba(255,226,150,.75)'; ctx.lineWidth = 5; ctx.stroke();
  ctx.setLineDash([]);
  // skid marks
  ctx.strokeStyle = 'rgba(12,12,18,.4)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  for (const s of G.skids) { ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke(); }
  // boost pads
  for (const s of BOOST_STATIONS) for (const lat of [-46, 46]) {
    const p = atS(s, lat);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
    ctx.fillStyle = 'rgba(255,140,40,.9)';
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.moveTo(k * 22 - 8, -26); ctx.lineTo(k * 22 + 12, 0); ctx.lineTo(k * 22 - 8, 26);
      ctx.lineTo(k * 22 - 20, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  // start line + gantry
  {
    const p = atS(START_S);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
    for (let r = 0; r < 2; r++) for (let c = 0; c < 12; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#f8f4ea' : '#22252e';
      ctx.fillRect(-16 + r * 16, -ROAD_HALF + c * (ROAD_HALF * 2 / 12), 16, ROAD_HALF * 2 / 12);
    }
    ctx.restore();
    for (const side of [-1, 1]) {
      const q = atS(START_S, side * (ROAD_HALF + 42));
      ctx.fillStyle = '#5b3a29'; ctx.fillRect(q.x - 7, q.y - 7, 14, 14);
    }
    const a = atS(START_S, -(ROAD_HALF + 42)), b = atS(START_S, ROAD_HALF + 42);
    ctx.strokeStyle = '#7a4a2b'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.save();
    ctx.translate(a.x, a.y - 34); ctx.rotate(p.angle);
    ctx.fillStyle = '#20304d'; rr(ctx, -118, -22, 236, 44, 10); ctx.fill();
    ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 2; rr(ctx, -118, -22, 236, 44, 10); ctx.stroke();
    ctx.fillStyle = '#ffd98a'; ctx.font = 'bold 24px Georgia,serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('LANTERN BAY', 0, 1);
    ctx.restore();
  }
  // grandstand crowd dots near the start
  {
    const base = atS(START_S + 130, -(ROAD_HALF + 120));
    ctx.save(); ctx.translate(base.x, base.y); ctx.rotate(base.angle);
    ctx.fillStyle = '#6d4c36'; rr(ctx, -170, -52, 340, 104, 12); ctx.fill();
    ctx.fillStyle = '#8a6547'; rr(ctx, -158, -42, 316, 84, 9); ctx.fill();
    const cols = ['#e4572e', '#f2b134', '#2a9d8f', '#e76f9a', '#f4ead8', '#5b8e7d'];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 26; c++) {
      ctx.fillStyle = cols[(r * 7 + c * 3) % cols.length];
      ctx.beginPath();
      ctx.arc(-146 + c * 11.7, -30 + r * 20 + Math.sin(G.time * 5 + c) * 1.6, 4.4, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
  // tokens (little paper lanterns to collect)
  for (const t of G.tokens) {
    if (!t.live) continue;
    const bob = Math.sin(G.time * 3 + t.x * 0.05) * 3;
    ctx.save(); ctx.translate(t.x, t.y + bob);
    ctx.fillStyle = 'rgba(255,190,80,.28)';
    ctx.beginPath(); ctx.arc(0, 0, 20, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.ellipse(0, 0, 10, 13, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#c96a1e'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, 5, 13, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#7a3b12'; ctx.fillRect(-5, -16, 10, 4); ctx.fillRect(-5, 12, 10, 4);
    ctx.restore();
  }
  // item boxes
  for (const box of G.boxes) {
    if (!box.live) continue;
    const bob = Math.sin(G.time * 2.6 + box.x * 0.04) * 4;
    ctx.save(); ctx.translate(box.x, box.y + bob); ctx.rotate(Math.sin(G.time * 1.8 + box.x) * 0.14);
    ctx.fillStyle = 'rgba(120,220,255,.30)';
    ctx.beginPath(); ctx.arc(0, 0, 30, 0, TAU); ctx.fill();
    const grad = ctx.createLinearGradient(-18, -18, 18, 18);
    grad.addColorStop(0, '#8fe3ff'); grad.addColorStop(0.5, '#3fa7d6'); grad.addColorStop(1, '#7b5ea7');
    ctx.fillStyle = grad; rr(ctx, -19, -19, 38, 38, 9); ctx.fill();
    ctx.strokeStyle = '#eaf7ff'; ctx.lineWidth = 3; rr(ctx, -19, -19, 38, 38, 9); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 27px Georgia,serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', 0, 1);
    ctx.restore();
  }
  // ink slicks
  for (const s of G.slicks) {
    ctx.fillStyle = 'rgba(24,20,44,.88)';
    ctx.beginPath(); ctx.ellipse(s.x, s.y, 30, 22, s.rot, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(140,120,220,.5)';
    ctx.beginPath(); ctx.ellipse(s.x - 8, s.y - 6, 11, 6, s.rot, 0, TAU); ctx.fill();
  }
  for (const p of PINES) {
    ctx.fillStyle = 'rgba(0,0,0,.2)';
    ctx.beginPath(); ctx.ellipse(p.x + 8, p.y + 10, p.r, p.r * 0.55, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = p.tone > 0.5 ? '#2e5d43' : '#26503a';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
    ctx.fillStyle = p.tone > 0.5 ? '#3a7355' : '#2f6247';
    ctx.beginPath(); ctx.arc(p.x - p.r * 0.25, p.y - p.r * 0.3, p.r * 0.62, 0, TAU); ctx.fill();
    ctx.fillStyle = '#5b3a29';
    ctx.beginPath(); ctx.arc(p.x, p.y, 3.5, 0, TAU); ctx.fill();
  }
  // lanterns on poles, glowing as dusk deepens
  for (const l of LANTERNS) {
    const flick = 0.85 + 0.15 * Math.sin(G.time * 4 + l.ph);
    ctx.fillStyle = `hsla(${l.hue},95%,65%,${0.11 * flick})`;
    ctx.beginPath(); ctx.arc(l.x, l.y, 27, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#4a3220'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(l.x, l.y + 14); ctx.lineTo(l.x, l.y - 4); ctx.stroke();
    ctx.fillStyle = `hsl(${l.hue},92%,${62 * flick + 8}%)`;
    ctx.beginPath(); ctx.ellipse(l.x, l.y - 12, 9, 12, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(90,40,10,.6)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(l.x, l.y - 12, 4.5, 12, 0, 0, TAU); ctx.stroke();
  }
}

function drawKart(ctx, k, G) {
  ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(k.heading);
  ctx.fillStyle = 'rgba(0,0,0,.30)';
  ctx.beginPath(); ctx.ellipse(3, 7, 30, 19, 0, 0, TAU); ctx.fill();
  // wheels
  ctx.fillStyle = '#191b22';
  for (const [wx, wy] of [[16, -17], [16, 17], [-17, -18], [-17, 18]]) {
    ctx.save(); ctx.translate(wx, wy); if (wx > 0) ctx.rotate(k.steerVis * 0.5);
    rr(ctx, -9, -5, 18, 10, 4); ctx.fill();
    ctx.fillStyle = '#c8ccd4'; ctx.beginPath(); ctx.arc(0, 0, 3, 0, TAU); ctx.fill();
    ctx.fillStyle = '#191b22'; ctx.restore();
  }
  // body
  const grad = ctx.createLinearGradient(-26, 0, 30, 0);
  grad.addColorStop(0, k.colorDark); grad.addColorStop(0.55, k.color); grad.addColorStop(1, k.colorLight);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(32, 0); ctx.quadraticCurveTo(30, -14, 12, -15);
  ctx.lineTo(-14, -16); ctx.quadraticCurveTo(-28, -15, -28, -6);
  ctx.lineTo(-28, 6); ctx.quadraticCurveTo(-28, 15, -14, 16);
  ctx.lineTo(12, 15); ctx.quadraticCurveTo(30, 14, 32, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 2; ctx.stroke();
  // nose stripe + number roundel
  ctx.fillStyle = '#f8f4ea';
  ctx.beginPath(); ctx.ellipse(19, 0, 10, 7.5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#20304d'; ctx.font = 'bold 12px Georgia,serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(k.number), 19, 0.5);
  // seat, driver, helmet
  ctx.fillStyle = '#2b2f3a'; rr(ctx, -18, -11, 22, 22, 7); ctx.fill();
  ctx.fillStyle = k.suit;
  ctx.beginPath(); ctx.ellipse(-6, 0, 10, 9, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = k.helmet;
  ctx.beginPath(); ctx.arc(-4, 0, 8.6, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(20,30,50,.85)';
  ctx.beginPath(); ctx.ellipse(1.5, 0, 4.6, 6.4, 0, -1.2, 1.2); ctx.fill();
  ctx.fillStyle = '#f8f4ea'; ctx.fillRect(-12, -2.2, 15, 4.4);
  // spoiler + exhausts
  ctx.fillStyle = k.colorDark; rr(ctx, -34, -19, 8, 38, 3); ctx.fill();
  ctx.fillStyle = '#9aa1ad';
  ctx.fillRect(-31, -9, 6, 4); ctx.fillRect(-31, 5, 6, 4);
  if (k.boostT > 0) {
    const fl = 26 + Math.random() * 22;
    const fg = ctx.createLinearGradient(-32, 0, -32 - fl, 0);
    fg.addColorStop(0, 'rgba(255,240,190,.95)');
    fg.addColorStop(0.4, 'rgba(255,150,50,.85)');
    fg.addColorStop(1, 'rgba(255,80,30,0)');
    ctx.fillStyle = fg;
    for (const ey of [-7, 7]) {
      ctx.beginPath(); ctx.moveTo(-31, ey - 4); ctx.lineTo(-32 - fl, ey); ctx.lineTo(-31, ey + 4);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
  if (k.shieldT > 0) {
    ctx.strokeStyle = 'rgba(140,225,255,.85)'; ctx.lineWidth = 3.5;
    ctx.fillStyle = 'rgba(140,225,255,.14)';
    ctx.beginPath(); ctx.arc(k.x, k.y, 42 + Math.sin(G.time * 6) * 3, 0, TAU);
    ctx.fill(); ctx.stroke();
  }
  if (!k.isPlayer && G.state !== 'menu') {
    ctx.font = 'bold 13px Georgia,serif'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(16,24,40,.55)';
    const wdt = ctx.measureText(k.name).width + 14;
    rr(ctx, k.x - wdt / 2, k.y - 52, wdt, 19, 9); ctx.fill();
    ctx.fillStyle = '#f4ead8'; ctx.textBaseline = 'middle';
    ctx.fillText(k.name, k.x, k.y - 42);
  }
}

const ITEM_LABEL = {
  boost: ['COMET BOOST', '⚡'], shield: ['BUBBLE SHIELD', '◍'],
  slick: ['INK SLICK', '●'], lantern: ['TURBO LANTERN', '✦'],
};

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(18,28,48,.78)'; rr(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,.55)'; ctx.lineWidth = 2; rr(ctx, x, y, w, h, 14); ctx.stroke();
}

function drawHUD(ctx, G) {
  const p = G.player;
  ctx.textBaseline = 'middle';
  // lap + position, top left
  panel(ctx, 22, 20, 252, 96);
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 30px Georgia,serif';
  ctx.fillText(`LAP ${Math.min(p.lap, 3)}/3`, 42, 50);
  ctx.fillStyle = '#f4ead8'; ctx.font = 'bold 22px Georgia,serif';
  ctx.fillText(`POS ${p.place}${['st', 'nd', 'rd'][p.place - 1] || 'th'} / 8`, 42, 86);
  ctx.fillStyle = '#ffb347'; ctx.font = 'bold 20px Georgia,serif'; ctx.textAlign = 'right';
  ctx.fillText(`✦ ${p.tokens}`, 256, 50);
  // race clock, top centre
  panel(ctx, W / 2 - 105, 20, 210, 58);
  ctx.textAlign = 'center'; ctx.fillStyle = '#f4ead8';
  ctx.font = 'bold 30px Georgia,serif';
  ctx.fillText(fmtTime(G.raceTime), W / 2, 50);
  // item slot, bottom right
  panel(ctx, W - 238, H - 132, 216, 110);
  ctx.fillStyle = '#ffd98a'; ctx.font = 'bold 16px Georgia,serif';
  ctx.fillText('ITEM — SPACE / CLICK', W - 130, H - 108);
  if (p.item) {
    const [label, glyph] = ITEM_LABEL[p.item];
    ctx.font = '44px Georgia,serif'; ctx.fillStyle = '#8fe3ff';
    ctx.fillText(glyph, W - 130, H - 70);
    ctx.font = 'bold 19px Georgia,serif'; ctx.fillStyle = '#f4ead8';
    ctx.fillText(label, W - 130, H - 38);
  } else {
    ctx.font = 'italic 19px Georgia,serif'; ctx.fillStyle = 'rgba(244,234,216,.55)';
    ctx.fillText('drive through a ? box', W - 130, H - 66);
  }
  // speed, bottom left
  panel(ctx, 22, H - 104, 190, 82);
  ctx.textAlign = 'center'; ctx.fillStyle = '#f4ead8';
  ctx.font = 'bold 40px Georgia,serif';
  ctx.fillText(String(Math.round(Math.abs(p.speed) * 0.62)), 96, H - 66);
  ctx.font = 'bold 15px Georgia,serif'; ctx.fillStyle = '#ffd98a';
  ctx.fillText('km/h', 162, H - 52);
  if (p.driftCharge > 0.15) {
    ctx.fillStyle = 'rgba(255,255,255,.18)'; rr(ctx, 40, H - 40, 154, 10, 5); ctx.fill();
    ctx.fillStyle = p.driftCharge >= 1 ? '#ff8c28' : '#8fe3ff';
    rr(ctx, 40, H - 40, 154 * Math.min(1, p.driftCharge), 10, 5); ctx.fill();
  }
  // standings strip, right
  panel(ctx, W - 238, 20, 216, 8 * 27 + 44);
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 17px Georgia,serif'; ctx.fillText('STANDINGS', W - 216, 42);
  G.standings.forEach((k, i) => {
    const y = 72 + i * 27;
    if (k.isPlayer) { ctx.fillStyle = 'rgba(255,217,138,.22)'; rr(ctx, W - 228, y - 12, 196, 24, 7); ctx.fill(); }
    ctx.fillStyle = k.color; ctx.beginPath(); ctx.arc(W - 208, y, 7, 0, TAU); ctx.fill();
    ctx.fillStyle = '#f4ead8'; ctx.font = 'bold 16px Georgia,serif';
    ctx.fillText(`${i + 1}. ${k.name}`, W - 194, y);
    ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(244,234,216,.75)';
    ctx.fillText(k.finished ? 'FIN' : `L${Math.min(k.lap, 3)}`, W - 40, y);
    ctx.textAlign = 'left';
  });
  drawMinimap(ctx, G);
  if (G.banner && G.bannerT > 0) {
    ctx.save(); ctx.globalAlpha = Math.min(1, G.bannerT);
    ctx.textAlign = 'center';
    ctx.font = 'bold 54px Georgia,serif';
    ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(16,24,40,.8)';
    ctx.strokeText(G.banner, W / 2, 168);
    ctx.fillStyle = '#ffd98a'; ctx.fillText(G.banner, W / 2, 168);
    ctx.restore();
  }
}

function drawMinimap(ctx, G) {
  const mx = 22, my = 132, mw = 252, mh = 196;
  panel(ctx, mx, my, mw, mh);
  const sx = (x) => mx + 16 + (x + 1150) / 2300 * (mw - 32);
  const sy = (y) => my + 14 + (y + 960) / 1980 * (mh - 28);
  ctx.beginPath();
  SAMPLES.forEach((p, i) => i ? ctx.lineTo(sx(p[0]), sy(p[1])) : ctx.moveTo(sx(p[0]), sy(p[1])));
  ctx.closePath();
  ctx.strokeStyle = 'rgba(244,234,216,.85)'; ctx.lineWidth = 7; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.strokeStyle = '#3a4152'; ctx.lineWidth = 4; ctx.stroke();
  for (const k of G.karts) {
    ctx.fillStyle = k.isPlayer ? '#ffffff' : k.color;
    ctx.beginPath(); ctx.arc(sx(k.x), sy(k.y), k.isPlayer ? 6 : 4.5, 0, TAU); ctx.fill();
    if (k.isPlayer) { ctx.strokeStyle = '#e4572e'; ctx.lineWidth = 2.5; ctx.stroke(); }
  }
}

export function fmtTime(t) {
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function overlay(ctx, title, lines, foot) {
  ctx.fillStyle = 'rgba(10,16,30,.52)'; ctx.fillRect(0, 0, W, H);
  const many = lines.length > 7;
  panel(ctx, W / 2 - 360, many ? 104 : 128, 720, many ? 500 : 452);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd98a'; ctx.font = 'bold 58px Georgia,serif';
  ctx.fillText(title, W / 2, many ? 168 : 196);
  ctx.fillStyle = '#f4ead8'; ctx.font = many ? '22px Georgia,serif' : '23px Georgia,serif';
  lines.forEach((ln, i) => ctx.fillText(ln, W / 2, (many ? 226 : 262) + i * (many ? 32 : 37)));
  if (foot) {
    ctx.fillStyle = '#8fe3ff'; ctx.font = 'bold 26px Georgia,serif';
    ctx.fillText(foot, W / 2, many ? 562 : 528);
  }
}

export function draw(ctx, G) {
  const cam = G.camera;
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.scale(cam.z, cam.z); ctx.translate(-cam.x, -cam.y);
  drawWorld(ctx, G, cam);
  for (const pt of G.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
  const sorted = [...G.karts].sort((a, b) => a.y - b.y);
  for (const k of sorted) drawKart(ctx, k, G);
  ctx.restore();
  // dusk vignette
  const v = ctx.createRadialGradient(W / 2, H / 2, 380, W / 2, H / 2, 820);
  v.addColorStop(0, 'rgba(30,20,60,0)'); v.addColorStop(1, 'rgba(24,16,54,.38)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);

  if (G.state === 'menu') {
    overlay(ctx, 'LANTERN BAY', [
      'GRAND PRIX — three laps around the harbour at dusk.',
      'Eight karts on the grid. Cross the line first.',
      '',
      'Drive:  W A S D / arrows      Drift:  SHIFT (release for boost)',
      'Item:  SPACE or click the slot      Mouse: hold to steer',
      'Pause: P      Sound: M      Restart: R',
      'Grab ? boxes for comet boosts, bubble shields and ink slicks,',
      'and collect paper lanterns along the racing line.',
    ], 'Press ENTER or click to start');
  } else if (G.state === 'countdown') {
    drawHUD(ctx, G);
    const n = Math.ceil(G.countT);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < 3 - n + 1 && G.countT > 0.15 ? '#e4572e' : 'rgba(60,60,70,.8)';
      ctx.beginPath(); ctx.arc(W / 2 - 70 + i * 70, 150, 27, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#f4ead8'; ctx.lineWidth = 3; ctx.stroke();
    }
    ctx.font = 'bold 92px Georgia,serif';
    ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(16,24,40,.85)';
    const label = G.countT > 0.15 ? String(Math.max(1, n)) : 'GO!';
    ctx.strokeText(label, W / 2, 262);
    ctx.fillStyle = G.countT > 0.15 ? '#f4ead8' : '#7ee08a';
    ctx.fillText(label, W / 2, 262);
  } else if (G.state === 'race' || G.state === 'paused') {
    drawHUD(ctx, G);
    if (G.state === 'paused') overlay(ctx, 'PAUSED', ['The lanterns wait for no one — well, just this once.'], 'Press P to resume');
  } else if (G.state === 'finished') {
    drawHUD(ctx, G);
    const p = G.player;
    const medal = ['🥇', '🥈', '🥉'][p.place - 1] || '🏁';
    const lines = G.standings.map((k, i) =>
      `${i + 1}.  ${k.name}${k.isPlayer ? '  (you)' : ''}${k.finishTime ? '   ' + fmtTime(k.finishTime) : ''}`);
    overlay(ctx, `${medal} ${p.place}${['st', 'nd', 'rd'][p.place - 1] || 'th'} PLACE`, [
      ...lines,
      `Lanterns collected: ${p.tokens}    Best lap: ${p.bestLap ? fmtTime(p.bestLap) : '—'}`,
    ], 'Press ENTER or click to race again');
  }
}
