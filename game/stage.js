// Neon Rooftop Rumble — the stage.
// A rain-slick neon rooftop at night: gradient sky, a lit skyline, two neon
// signs, puddle reflections and falling rain. Everything is drawn with plain
// canvas shapes, no images, so the game loads with zero network requests.
// Rain is seeded, so the same frame always looks the same.
import { VIEW, GROUND_Y } from './config.js';

const DROPS = [];
let seed = 1337;
function rnd() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}
for (let i = 0; i < 90; i++) {
  DROPS.push({ x: rnd() * VIEW.W, y: rnd() * VIEW.H, len: 10 + rnd() * 14, sp: 7 + rnd() * 5 });
}
const WINDOWS = [];
for (let b = 0; b < 9; b++) {
  const lit = [];
  for (let w = 0; w < 24; w++) lit.push(rnd() > 0.68);
  WINDOWS.push(lit);
}

export function drawStage(ctx, t) {
  // Sky.
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, '#0b0620');
  sky.addColorStop(0.55, '#1c0f3d');
  sky.addColorStop(1, '#3a1550');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.W, GROUND_Y + 4);

  // Moon, high in the clear sky between the timer and the fighters.
  ctx.fillStyle = '#f5ead0';
  ctx.beginPath();
  ctx.arc(640, 150, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(245,234,208,0.18)';
  ctx.beginPath();
  ctx.arc(640, 150, 46, 0, Math.PI * 2);
  ctx.fill();

  drawSkyline(ctx, 0.45, '#160b2e', 150);
  drawSkyline(ctx, 0.7, '#1e1040', 60);
  drawSkyline(ctx, 1, '#241356', 0);

  // Neon signs on the far buildings.
  neonSign(ctx, 210, 250, 'RAMEN', '#ff4d6d');
  neonSign(ctx, 950, 210, 'BAR', '#37e6ff');
  neonSign(ctx, 620, 300, '24H', '#ffd23e');

  // Rooftop floor: dark slabs with neon edge light and puddle sheen.
  ctx.fillStyle = '#241a33';
  ctx.fillRect(0, GROUND_Y, VIEW.W, VIEW.H - GROUND_Y);
  ctx.fillStyle = '#2e2244';
  for (let x = 0; x < VIEW.W; x += 160) ctx.fillRect(x, GROUND_Y, 2, VIEW.H - GROUND_Y);
  ctx.fillStyle = '#ff4d6d';
  ctx.fillRect(0, GROUND_Y, VIEW.W, 3);
  ctx.fillStyle = 'rgba(55,230,255,0.16)';
  ctx.fillRect(120, GROUND_Y + 34, 260, 10);
  ctx.fillRect(880, GROUND_Y + 52, 300, 8);
  ctx.fillStyle = 'rgba(255,77,109,0.14)';
  ctx.fillRect(520, GROUND_Y + 22, 200, 8);

  // Rain, slanting in the wind.
  ctx.strokeStyle = 'rgba(180,200,255,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const d of DROPS) {
    const y = (d.y + t * d.sp) % (VIEW.H + 20);
    ctx.moveTo(d.x, y);
    ctx.lineTo(d.x - 3, y + d.len);
  }
  ctx.stroke();
}

function drawSkyline(ctx, parallax, color, lift) {
  ctx.fillStyle = color;
  let x = -((0 * parallax) % 200);
  const base = GROUND_Y - lift;
  for (let b = 0; b < 9; b++) {
    const w = 110 + ((b * 53) % 70);
    const h = 120 + ((b * 97) % 220);
    const bx = b * 150 - 20;
    ctx.fillRect(bx, base - h, w, h + lift);
    // Lit windows.
    ctx.fillStyle = 'rgba(255,214,90,0.55)';
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 4; c++) {
        if (WINDOWS[b][r * 4 + c]) ctx.fillRect(bx + 12 + c * 24, base - h + 16 + r * 26, 12, 16);
      }
    }
    ctx.fillStyle = color;
    x += w;
  }
}

function neonSign(ctx, x, y, text, color) {
  ctx.save();
  ctx.font = 'bold 26px monospace';
  ctx.textAlign = 'center';
  ctx.shadowColor = color;
  ctx.shadowBlur = 18;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText(text, x, y);
  ctx.restore();
}
