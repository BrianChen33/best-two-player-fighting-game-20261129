// Neon Rooftop Rumble — rendering.
// Draws the HUD (health bars, timer, meter, round pips), both fighters as
// original vector characters, projectiles, hit sparks and floating text.
// Fighters are drawn from joint angles, so every state has its own readable
// pose: guard up when blocking, leg extended on a kick, flat on the floor
// when knocked down. Nothing here is copied from any commercial game.
import { VIEW, GROUND_Y, FIGHTER, ROUND_TIME, METER_MAX } from './config.js';
import { MOVES } from './moves.js';

// A pose is a set of joint angles in radians, measured from straight down
// for legs and straight out for arms. Each state supplies one.
function poseFor(f) {
  const t = f.stateT;
  const bob = Math.sin((f.walkPhase + t * 0.12) * 2) * 2;
  switch (f.state) {
    case 'walk': return { lean: 0.08 * f.facing, armF: 0.5, armB: -0.4, legF: Math.sin(f.walkPhase) * 0.5, legB: -Math.sin(f.walkPhase) * 0.5, crouch: 0, bob };
    case 'jump': return { lean: 0.12 * f.facing, armF: -0.9, armB: -0.7, legF: 0.7, legB: -0.5, crouch: 0, bob: 0 };
    case 'block': return { lean: -0.08 * f.facing, armF: 1.5, armB: 1.3, legF: 0.5, legB: -0.3, crouch: 16, bob: 0 };
    case 'hit': return { lean: -0.28 * f.facing, armF: -0.6, armB: 0.3, legF: 0.2, legB: -0.2, crouch: 4, bob: 0 };
    case 'down':
    case 'ko': return { lean: 0, armF: 0, armB: 0, legF: 0, legB: 0, crouch: 0, bob: 0, lying: true };
    case 'attack': {
      const m = MOVES[f.move];
      const startup = m.startup[f.def.id];
      const active = f.moveT > startup && f.moveT <= startup + m.active;
      if (f.move === 'jab') return { lean: 0.22 * f.facing, armF: active ? 1.55 : 0.9, armB: -0.3, legF: 0.25, legB: -0.15, crouch: 3, bob: 0 };
      if (f.move === 'kick') return { lean: active ? 0.3 * f.facing : 0.1 * f.facing, armF: -0.5, armB: -0.9, legF: active ? 1.5 : 0.6, legB: -0.2, crouch: active ? 10 : 4, bob: 0 };
      return { lean: 0.15 * f.facing, armF: 1.35, armB: 1.1, legF: 0.3, legB: -0.2, crouch: 6, bob: 0 };
    }
    default: return { lean: 0.05 * f.facing, armF: 0.25, armB: -0.25, legF: 0.1, legB: -0.1, crouch: 0, bob };
  }
}

function limb(ctx, x, y, angle, len, width, color) {
  const x2 = x + Math.sin(angle) * len;
  const y2 = y + Math.cos(angle) * len;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  return [x2, y2];
}

export function drawFighter(ctx, f) {
  const p = poseFor(f);
  const dir = f.facing;
  const heavy = f.def.build === 'heavy';
  const hipY = f.y - 78 + p.crouch - p.bob;
  const shoulderY = hipY - (heavy ? 52 : 56);
  const hipX = f.x;
  ctx.save();
  // Fighters read bigger on screen: scale about the fighter's feet so the
  // stance stays planted on the rooftop.
  ctx.translate(f.x, GROUND_Y);
  ctx.scale(1.18, 1.18);
  ctx.translate(-f.x, -GROUND_Y);
  if (f.flash > 0) ctx.globalAlpha = 0.55;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(f.x, GROUND_Y + 6, 42, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  if (p.lying) {
    // Flat on the rooftop, arms out.
    ctx.strokeStyle = f.def.dark;
    ctx.lineWidth = heavy ? 26 : 20;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(f.x - 62 * dir, f.y - 12);
    ctx.lineTo(f.x + 58 * dir, f.y - 12);
    ctx.stroke();
    ctx.fillStyle = f.def.skin;
    ctx.beginPath();
    ctx.arc(f.x + 66 * dir, f.y - 16, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = f.def.color;
    ctx.beginPath();
    ctx.arc(f.x + 66 * dir, f.y - 20, 14, Math.PI, 0);
    ctx.fill();
    ctx.restore();
    return;
  }

  const lean = p.lean;
  // Legs (back then front).
  const hip = [hipX, hipY];
  limb(ctx, hip[0], hip[1], lean + p.legB, 44, heavy ? 15 : 12, '#1d1428');
  limb(ctx, hip[0], hip[1], lean + p.legF, 44, heavy ? 15 : 12, '#241a33');
  // Torso: jacket in the fighter's colour, dark belt.
  ctx.strokeStyle = f.def.color;
  ctx.lineWidth = heavy ? 34 : 26;
  ctx.beginPath();
  ctx.moveTo(hip[0], hip[1]);
  ctx.lineTo(hip[0] + Math.sin(lean) * 52, shoulderY);
  ctx.stroke();
  ctx.strokeStyle = f.def.dark;
  ctx.lineWidth = heavy ? 36 : 28;
  ctx.beginPath();
  ctx.moveTo(hip[0], hip[1]);
  ctx.lineTo(hip[0] + Math.sin(lean) * 20, hipY - 20);
  ctx.stroke();
  // Arms.
  const shX = hip[0] + Math.sin(lean) * 52;
  const shY = shoulderY;
  limb(ctx, shX, shY, dir * p.armB - lean, 34, 11, f.def.skin);
  const reach = f.state === 'attack' && f.move === 'jab' ? 52 : 34;
  const [hx, hy] = limb(ctx, shX, shY, dir * p.armF - lean, reach, 11, f.def.skin);
  // Glove on the front fist.
  ctx.fillStyle = f.def.color;
  ctx.beginPath();
  ctx.arc(hx, hy, heavy ? 11 : 9, 0, Math.PI * 2);
  ctx.fill();
  // Head + hair, distinct silhouettes: Volt's spiky cyan crest, Ember's mohawk.
  const headX = shX + Math.sin(lean) * 18;
  const headY = shY - 22;
  ctx.fillStyle = f.def.skin;
  ctx.beginPath();
  ctx.arc(headX, headY, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = f.def.color;
  if (f.def.id === 'volt') {
    ctx.beginPath();
    ctx.moveTo(headX - 14, headY - 4);
    ctx.lineTo(headX - 4, headY - 26);
    ctx.lineTo(headX + 2, headY - 12);
    ctx.lineTo(headX + 10, headY - 24);
    ctx.lineTo(headX + 15, headY - 4);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillRect(headX - 5, headY - 30, 10, 18);
    ctx.beginPath();
    ctx.arc(headX, headY - 30, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Eyes: two dots looking toward the foe.
  ctx.fillStyle = '#101018';
  ctx.beginPath();
  ctx.arc(headX + 6 * dir, headY - 2, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawHUD(ctx, game) {
  const { p1, p2, timer, round, phase } = game;
  // Top bars.
  bar(ctx, 40, 26, 520, 26, p1.hp / 100, '#37e6ff', false);
  bar(ctx, VIEW.W - 560, 26, 520, 26, p2.hp / 100, '#ff7a2e', true);
  // Names + round pips.
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#eaf6ff';
  ctx.fillText('VOLT', 40, 78);
  ctx.textAlign = 'right';
  ctx.fillText('EMBER', VIEW.W - 40, 78);
  ctx.textAlign = 'left';
  for (let i = 0; i < 2; i++) pip(ctx, 40 + i * 26, 92, i < p1.rounds);
  ctx.textAlign = 'right';
  for (let i = 0; i < 2; i++) pip(ctx, VIEW.W - 40 - i * 26, 92, i < p2.rounds);
  // Timer.
  ctx.textAlign = 'center';
  ctx.font = 'bold 44px monospace';
  ctx.fillStyle = timer <= 10 ? '#ff4d6d' : '#eaf6ff';
  ctx.fillText(String(Math.ceil(timer)), VIEW.W / 2, 62);
  ctx.font = 'bold 15px monospace';
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText(`ROUND ${round}`, VIEW.W / 2, 88);
  // Meter bars.
  meter(ctx, 40, 108, p1.meter, '#37e6ff', false);
  meter(ctx, VIEW.W - 300, 108, p2.meter, '#ff7a2e', true);
  ctx.font = '13px monospace';
  ctx.fillStyle = '#9fb4d8';
  ctx.textAlign = 'left';
  ctx.fillText('METER — H = BOLT (50)', 40, 132);
  ctx.textAlign = 'right';
  ctx.fillText('METER — 3 = BOLT (50)', VIEW.W - 40, 132);
  // Phase banners.
  if (phase === 'intro') banner(ctx, `ROUND ${round}`, 'Get ready…');
  if (phase === 'fight' && game.phaseT < 40) banner(ctx, 'FIGHT!', null, 0.9);
  if (phase === 'roundEnd') banner(ctx, game.banner, game.bannerSub);
  if (phase === 'matchEnd') banner(ctx, game.banner, game.bannerSub);
  if (phase === 'title') {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(8,4,20,0.55)';
    ctx.fillRect(0, 0, VIEW.W, VIEW.H);
    ctx.font = 'bold 64px monospace';
    ctx.fillStyle = '#37e6ff';
    ctx.shadowColor = '#37e6ff';
    ctx.shadowBlur = 24;
    ctx.fillText('NEON ROOFTOP', VIEW.W / 2, 250);
    ctx.fillStyle = '#ff7a2e';
    ctx.shadowColor = '#ff7a2e';
    ctx.fillText('RUMBLE', VIEW.W / 2, 320);
    ctx.shadowBlur = 0;
    ctx.font = '20px monospace';
    ctx.fillStyle = '#eaf6ff';
    ctx.fillText('VOLT  vs  EMBER  —  a two-player fighting game', VIEW.W / 2, 372);
    ctx.font = '17px monospace';
    ctx.fillStyle = '#9fb4d8';
    ctx.fillText('P1: A/D move · W jump · S block · F jab · G kick · H bolt', VIEW.W / 2, 440);
    ctx.fillText('P2: ←/→ move · ↑ jump · ↓ block · 1 jab · 2 kick · 3 bolt', VIEW.W / 2, 468);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('Press ENTER to fight — best of 3, 60 seconds a round', VIEW.W / 2, 530);
  }
}

function bar(ctx, x, y, w, h, frac, color, flip) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
  ctx.fillStyle = '#3a0d1e';
  ctx.fillRect(x, y, w, h);
  const fw = Math.max(0, w * frac);
  ctx.fillStyle = color;
  if (flip) ctx.fillRect(x + w - fw, y, fw, h);
  else ctx.fillRect(x, y, fw, h);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillRect(x, y, w, 3);
}

function pip(ctx, x, y, won) {
  ctx.fillStyle = won ? '#ffd23e' : 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.arc(x, y, 8, 0, Math.PI * 2);
  ctx.fill();
}

function meter(ctx, x, y, value, color, flip) {
  const w = 260, h = 10;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#141024';
  ctx.fillRect(x, y, w, h);
  const fw = (w * value) / METER_MAX;
  ctx.fillStyle = value >= 50 ? color : '#5a6b8c';
  if (flip) ctx.fillRect(x + w - fw, y, fw, h);
  else ctx.fillRect(x, y, fw, h);
}

function banner(ctx, big, small, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.font = 'bold 72px monospace';
  ctx.fillStyle = '#ffd23e';
  ctx.shadowColor = '#ff7a2e';
  ctx.shadowBlur = 30;
  ctx.fillText(big, VIEW.W / 2, 330);
  ctx.shadowBlur = 0;
  if (small) {
    ctx.font = '24px monospace';
    ctx.fillStyle = '#eaf6ff';
    ctx.fillText(small, VIEW.W / 2, 372);
  }
  ctx.restore();
}
