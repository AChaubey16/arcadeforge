export interface JuiceParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  gravity?: number;
  shape?: "circle" | "square" | "spark";
}

export interface Shockwave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  life: number;
  maxLife: number;
  color: string;
  width?: number;
}

export interface FloatingPopup {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale?: number;
}

export function spawnBurst(
  list: JuiceParticle[],
  x: number,
  y: number,
  color: string,
  count = 12,
  speed = 190,
  gravity = 240,
  shape: JuiceParticle["shape"] = "circle"
) {
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
    const sp = speed * (0.45 + Math.random() * 0.85);
    const maxLife = 0.35 + Math.random() * 0.35;
    list.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - (gravity > 0 ? 45 : 0),
      size: 2.5 + Math.random() * 4.5,
      life: maxLife,
      maxLife,
      color,
      gravity,
      shape,
    });
  }
}

export function spawnRing(list: Shockwave[], x: number, y: number, color: string, maxR = 64, maxLife = 0.42) {
  list.push({ x, y, r: 8, maxR, life: maxLife, maxLife, color, width: 4 });
}

export function spawnPopup(
  list: FloatingPopup[],
  x: number,
  y: number,
  text: string,
  color = "#FFFFFF",
  scale = 1
) {
  list.push({ x, y, vy: -52, text, color, life: 0.78, maxLife: 0.78, scale });
}

export function updateAndDrawJuice(
  ctx: CanvasRenderingContext2D,
  dt: number,
  particles: JuiceParticle[],
  rings: Shockwave[],
  popups: FloatingPopup[]
) {
  for (let i = rings.length - 1; i >= 0; i--) {
    const rg = rings[i];
    rg.life -= dt;
    if (rg.life <= 0) {
      rings.splice(i, 1);
      continue;
    }
    const p = 1 - rg.life / rg.maxLife;
    const rr = rg.r + (rg.maxR - rg.r) * (1 - Math.pow(1 - p, 2));
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - p);
    ctx.strokeStyle = rg.color;
    ctx.lineWidth = (rg.width || 4) * (1 - p * 0.6);
    ctx.beginPath();
    ctx.arc(rg.x, rg.y, rr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.life -= dt;
    if (pt.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    if (pt.gravity) pt.vy += pt.gravity * dt;
    const alpha = Math.max(0, pt.life / pt.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pt.color;
    if (pt.shape === "square") {
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.life * 6);
      ctx.fillRect(-pt.size / 2, -pt.size / 2, pt.size, pt.size);
    } else if (pt.shape === "spark") {
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = pt.size * 0.6;
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
      ctx.lineTo(pt.x - pt.vx * 0.04, pt.y - pt.vy * 0.04);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (0.4 + alpha * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  for (let i = popups.length - 1; i >= 0; i--) {
    const pop = popups[i];
    pop.life -= dt;
    if (pop.life <= 0) {
      popups.splice(i, 1);
      continue;
    }
    pop.y += pop.vy * dt;
    pop.vy *= 0.94;
    const alpha = Math.max(0, Math.min(1, (pop.life / pop.maxLife) * 1.4));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = "center";
    ctx.font = `900 ${Math.round(18 * (pop.scale || 1))}px system-ui, sans-serif`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(0,0,0,0.75)";
    ctx.strokeText(pop.text, pop.x, pop.y);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
    ctx.restore();
  }
}

export function drawGlossyBall(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  highlight = "#FFFFFF"
) {
  const g = ctx.createRadialGradient(x - r * 0.34, y - r * 0.36, r * 0.08, x, y, r);
  g.addColorStop(0, highlight);
  g.addColorStop(0.28, color);
  g.addColorStop(1, shadeHex(color, -42));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.beginPath();
  ctx.ellipse(x - r * 0.3, y - r * 0.35, r * 0.28, r * 0.16, -0.5, 0, Math.PI * 2);
  ctx.fill();
}

export function drawBevelRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  color: string
) {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, shadeHex(color, 34));
  g.addColorStop(0.5, color);
  g.addColorStop(1, shadeHex(color, -38));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();

  // Top specular gloss
  ctx.fillStyle = "rgba(255,255,255,0.28)";
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 2, Math.max(0, w - 4), Math.max(2, h * 0.32), Math.max(2, r - 2));
  ctx.fill();

  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x + 0.75, y + 0.75, Math.max(0, w - 1.5), Math.max(0, h - 1.5), r);
  ctx.stroke();
}

export function shadeHex(hex: string, amt: number): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const r = Math.max(0, Math.min(255, ((num >> 16) & 255) + amt));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (num & 255) + amt));
  return `rgb(${r},${g},${b})`;
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
