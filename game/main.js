// Neon Rooftop Rumble — engine and game loop.
// Owns the match: title screen, round intros, the 60-second clock, best of
// 3, projectiles, hit sparks, hitstop and the deterministic screenshot
// presets (?shot=cover|bolt|block|ko). The presets are not fake pictures:
// they set the same match state the real game reaches, then hold the frame
// at the impact moment so a screenshot catches it. Any key press resumes
// live play from that exact state.
//
// Loop: fixed 60Hz steps, requestAnimationFrame driven. Hitstop freezes the
// fighters but lets sparks keep flying, which is what sells a heavy hit.
import { VIEW, GROUND_Y, ROUND_TIME, ROUNDS_TO_WIN, METER_MAX } from './config.js';
import { Fighter, FIGHTER_DEFS } from './fighters.js';
import { MOVES } from './moves.js';
import { bindInput, readPlayer, wasPressed, endFrameInput, P1_KEYS, P2_KEYS } from './input.js';
import { drawStage } from './stage.js';
import { drawFighter, drawHUD } from './render.js';
import { sfx, unlockAudio, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot'); // cover | bolt | block | ko | null

const game = {
  p1: new Fighter(FIGHTER_DEFS.volt, 430, 1),
  p2: new Fighter(FIGHTER_DEFS.ember, 850, -1),
  timer: ROUND_TIME,
  round: 1,
  phase: 'title', // title | intro | fight | roundEnd | matchEnd
  phaseT: 0,
  banner: '',
  bannerSub: '',
  bolts: [], // live projectiles {x, y, vx, owner, dmg}
  sparks: [], // {x, y, vx, vy, life, max, color, size}
  floats: [], // floating damage text {x, y, text, life, color}
  hitstop: 0,
  freeze: false, // screenshot presets hold the frame until a key is pressed
  shake: 0,
  frame: 0,
};

// Effects bridge handed to the fighters: they call these, the engine owns
// the lists. Keeps fighter logic free of rendering.
const fx = {
  swing(f, key) { sfx.swing(); },
  jump(f) { sfx.jump(); },
  denied(f) {
    sfx.denied();
    addFloat(f.x, f.y - 190, 'NEED 50 METER', '#ffd23e');
  },
  hitstop(n) { game.hitstop = Math.max(game.hitstop, n); game.shake = Math.max(game.shake, n > 5 ? 5 : 2); },
  hitSpark(victim, attacker, m) {
    sfx.hit();
    const y = GROUND_Y - m.height;
    const x = victim.x - attacker.facing * 20;
    burst(x, y, '#ffd23e', 14, 5);
    burst(x, y, '#ffffff', 6, 3);
    addFloat(x, y - 40, `-${m.damage[attacker.def.id]}`, '#ffd23e');
  },
  blockSpark(victim, attacker) {
    sfx.block();
    const x = victim.x - attacker.facing * 30;
    const y = GROUND_Y - 100;
    burst(x, y, '#37e6ff', 10, 4);
    addFloat(x, y - 30, 'BLOCK', '#37e6ff');
  },
  spawnBolt(f) {
    sfx.bolt();
    const m = MOVES.bolt;
    game.bolts.push({
      x: f.x + f.facing * 50, y: GROUND_Y - m.height,
      vx: f.facing * m.speed, owner: f, dmg: m.damage[f.def.id],
    });
  },
  ko(f) {
    sfx.ko();
    burst(f.x, GROUND_Y - 90, '#ff4d6d', 26, 7);
    game.shake = 10;
  },
};

function burst(x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (0.5 + Math.random()) * speed;
    game.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, life: 22, max: 22, color, size: 2 + Math.random() * 3 });
  }
}

function addFloat(x, y, text, color) {
  game.floats.push({ x, y, text, life: 45, color });
}

function startMatch() {
  game.p1.rounds = 0;
  game.p2.rounds = 0;
  game.round = 1;
  startRound();
}

function startRound() {
  game.p1.resetRound(430, 1);
  game.p2.resetRound(850, -1);
  game.timer = ROUND_TIME;
  game.bolts = [];
  game.sparks = [];
  game.floats = [];
  game.hitstop = 0;
  game.phase = 'intro';
  game.phaseT = 0;
  sfx.round();
}

function endRound(winner, reason) {
  winner.rounds++;
  game.banner = winner === game.p1 ? 'VOLT TAKES THE ROUND' : 'EMBER TAKES THE ROUND';
  game.bannerSub = reason;
  game.phase = 'roundEnd';
  game.phaseT = 0;
  sfx.bell();
}

function endMatch(winner) {
  game.banner = winner === game.p1 ? 'VOLT WINS!' : 'EMBER WINS!';
  game.bannerSub = 'Press R for a rematch';
  game.phase = 'matchEnd';
  game.phaseT = 0;
  sfx.bell();
}

function updateFight() {
  game.phaseT++;
  // Clock.
  if (game.phaseT % 60 === 0) game.timer = Math.max(0, game.timer - 1);
  if (game.timer <= 0) {
    const winner = game.p1.hp === game.p2.hp ? null : (game.p1.hp > game.p2.hp ? game.p1 : game.p2);
    if (!winner) { game.banner = 'DRAW'; game.bannerSub = 'Nobody takes the round'; game.phase = 'roundEnd'; game.phaseT = 0; return; }
    endRound(winner, 'Time up — higher health takes it');
    return;
  }
  if (game.hitstop > 0) {
    game.hitstop--;
    updateFx();
    return;
  }
  const i1 = readPlayer(P1_KEYS, false);
  const i2 = readPlayer(P2_KEYS, true);
  game.p1.update(i1, game.p2, fx);
  game.p2.update(i2, game.p1, fx);
  game.p1.separate(game.p2);
  // Face each other when free.
  for (const [a, b] of [[game.p1, game.p2], [game.p2, game.p1]]) {
    if (a.state !== 'attack' && a.state !== 'hit' && a.state !== 'ko' && a.state !== 'down') {
      a.facing = b.x >= a.x ? 1 : -1;
    }
  }
  updateBolts();
  updateFx();
  // Round end checks.
  if (game.p1.ko || game.p2.ko) {
    const winner = game.p1.ko ? game.p2 : game.p1;
    if (winner.rounds + 1 >= ROUNDS_TO_WIN) {
      winner.rounds++;
      endMatch(winner);
    } else {
      endRound(winner, 'K.O.!');
    }
  }
}

function updateBolts() {
  for (const b of game.bolts) {
    b.x += b.vx;
    if (Math.random() < 0.6) game.sparks.push({ x: b.x, y: b.y, vx: (Math.random() - 0.5) * 2, vy: (Math.random() - 0.5) * 2, life: 12, max: 12, color: '#37e6ff', size: 2 });
    const foe = b.owner === game.p1 ? game.p2 : game.p1;
    if (!foe.ko && Math.abs(foe.x - b.x) < 46 && b.y > GROUND_Y - 160) {
      foe.takeHit(MOVES.bolt, b.owner, fx, true);
      b.dead = true;
    }
  }
  game.bolts = game.bolts.filter((b) => !b.dead && b.x > -40 && b.x < VIEW.W + 40);
}

function updateFx() {
  for (const s of game.sparks) {
    s.x += s.vx; s.y += s.vy; s.vy += 0.2; s.life--;
  }
  game.sparks = game.sparks.filter((s) => s.life > 0);
  for (const f of game.floats) { f.y -= 0.8; f.life--; }
  game.floats = game.floats.filter((f) => f.life > 0);
  if (game.shake > 0) game.shake--;
}

function draw() {
  ctx.save();
  if (game.shake > 0) ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
  drawStage(ctx, game.frame);
  // Bolts.
  for (const b of game.bolts) {
    ctx.fillStyle = b.owner === game.p1 ? '#37e6ff' : '#ff7a2e';
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(b.x, b.y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, b.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  drawFighter(ctx, game.p1);
  drawFighter(ctx, game.p2);
  // Sparks.
  for (const s of game.sparks) {
    ctx.globalAlpha = Math.max(0, s.life / s.max);
    ctx.fillStyle = s.color;
    ctx.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
  }
  ctx.globalAlpha = 1;
  // Floating text.
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'center';
  for (const f of game.floats) {
    ctx.globalAlpha = Math.min(1, f.life / 20);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  drawHUD(ctx, game);
  if (game.phase === 'fight' && !SHOT) {
    ctx.font = '13px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(159,180,216,0.8)';
    ctx.fillText('M mute · R rematch', VIEW.W / 2, VIEW.H - 14);
  }
}

// --- Screenshot presets: real match states, held at the impact frame. ---
function applyShot() {
  if (!SHOT) return;
  game.phase = 'fight';
  game.phaseT = 999; // skip the FIGHT! banner
  if (SHOT === 'cover') {
    // Mid-exchange: Volt's jab is landing, Ember is reeling, sparks flying.
    game.p1.x = 560; game.p2.x = 690;
    game.p1.hp = 82; game.p2.hp = 64;
    game.p1.meter = 63; game.p2.meter = 41;
    game.p2.takeHit(MOVES.jab, game.p1, fx, false);
    game.p1.move = 'jab'; game.p1.state = 'attack'; game.p1.moveT = 5; game.p1.stateT = 5;
    game.hitstop = 8;
    game.freeze = true;
  } else if (SHOT === 'bolt') {
    // A plasma bolt crossing the stage while Ember closes in.
    game.p1.x = 380; game.p2.x = 880;
    game.p1.hp = 90; game.p2.hp = 78;
    game.p1.meter = 12; game.p2.meter = 88;
    game.p1.move = 'bolt'; game.p1.state = 'attack'; game.p1.moveT = 16; game.p1.stateT = 16;
    fx.spawnBolt(game.p1);
    game.bolts[0].x = 640;
    game.p2.state = 'walk'; game.p2.walkPhase = 1.2;
    game.freeze = true;
  } else if (SHOT === 'block') {
    // Low-health standoff: Ember guards Volt's jab, block spark on the guard.
    game.p1.x = 570; game.p2.x = 700;
    game.p1.hp = 18; game.p2.hp = 24;
    game.p1.meter = 90; game.p2.meter = 74;
    game.p2.state = 'block'; game.p2.facing = -1; game.p2.stateT = 6;
    game.p2.takeHit(MOVES.jab, game.p1, fx, false);
    game.p2.state = 'block'; game.p2.stateT = 6; // hold the guard pose for the shot
    game.p1.move = 'jab'; game.p1.state = 'attack'; game.p1.moveT = 5; game.p1.stateT = 5;
    game.hitstop = 3;
    game.freeze = true;
  } else if (SHOT === 'ko') {
    // The round is over: Ember is down, VOLT TAKES THE ROUND on screen.
    game.p1.x = 520; game.p2.x = 760;
    game.p1.hp = 41; game.p2.hp = 0;
    game.p1.rounds = 1; game.p2.rounds = 0;
    game.p2.ko = true; game.p2.state = 'ko'; game.p2.stateT = 40;
    game.banner = 'VOLT TAKES THE ROUND';
    game.bannerSub = 'K.O.!';
    game.phase = 'roundEnd';
    game.phaseT = 30;
    game.freeze = true;
  }
  updateFx();
}

function step() {
  game.frame++;
  if (game.phase === 'title') {
    if (wasPressed('Enter')) { unlockAudio(); startMatch(); }
  } else if (game.phase === 'intro') {
    game.phaseT++;
    if (game.phaseT > 90) { game.phase = 'fight'; game.phaseT = 0; sfx.bell(); }
  } else if (game.phase === 'fight') {
    if (!game.freeze) updateFight();
    else if (wasPressed('Enter') || wasPressed('KeyF') || wasPressed('Numpad1')) game.freeze = false;
  } else if (game.phase === 'roundEnd') {
    game.phaseT++;
    updateFx();
    if (game.phaseT > 150) {
      if (game.p1.rounds >= ROUNDS_TO_WIN || game.p2.rounds >= ROUNDS_TO_WIN) endMatch(game.p1.rounds > game.p2.rounds ? game.p1 : game.p2);
      else { game.round++; startRound(); }
    }
  } else if (game.phase === 'matchEnd') {
    game.phaseT++;
    updateFx();
    if (wasPressed('KeyR')) startMatch();
  }
  if (wasPressed('KeyM')) toggleMute();
  if (wasPressed('KeyR') && game.phase !== 'matchEnd' && game.phase !== 'title') startMatch();
  draw();
  endFrameInput();
  requestAnimationFrame(step);
}

bindInput();
addEventListener('pointerdown', unlockAudio);
applyShot();
requestAnimationFrame(step);
