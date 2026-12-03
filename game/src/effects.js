// Visual feedback without sound: persistent tire skid marks, drift smoke puffs, and wall/car scrape sparks.

export class RaceEffects {
  constructor() {
    this.skids = [];
    this.particles = [];
    this.maxSkids = 900;
  }

  clear() {
    this.skids.length = 0;
    this.particles.length = 0;
  }

  addSkidAndSmoke(racer) {
    const cos = Math.cos(racer.angle);
    const sin = Math.sin(racer.angle);
    const rearX = racer.x - cos * 16;
    const rearY = racer.y - sin * 16;
    const leftX = rearX - sin * 10;
    const leftY = rearY + cos * 10;
    const rightX = rearX + sin * 10;
    const rightY = rearY - cos * 10;

    this.skids.push({ x: leftX, y: leftY, angle: racer.angle, alpha: 0.42 });
    this.skids.push({ x: rightX, y: rightY, angle: racer.angle, alpha: 0.42 });
    if (this.skids.length > this.maxSkids) {
      this.skids.splice(0, this.skids.length - this.maxSkids);
    }

    if (this.particles.length < 240) {
      this.particles.push({
        kind: 'smoke',
        x: rearX + (Math.random() - 0.5) * 14,
        y: rearY + (Math.random() - 0.5) * 14,
        vx: -racer.vx * 0.15 + (Math.random() - 0.5) * 28,
        vy: -racer.vy * 0.15 + (Math.random() - 0.5) * 28,
        life: 0.48,
        maxLife: 0.48,
        size: 7 + Math.random() * 6,
      });
    }
  }

  addSparks(x, y, count = 8) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 90 + Math.random() * 210;
      this.particles.push({
        kind: 'spark',
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.28 + Math.random() * 0.18,
        maxLife: 0.46,
        size: 2.5 + Math.random() * 2,
      });
    }
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'smoke') {
        p.size += 18 * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
      } else {
        p.vx *= 0.92;
        p.vy *= 0.92;
      }
    }
  }

  renderSkids(ctx) {
    ctx.fillStyle = 'rgba(12, 12, 14, 0.38)';
    for (const s of this.skids) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      ctx.fillRect(-5, -2.2, 10, 4.4);
      ctx.restore();
    }
  }

  renderParticles(ctx) {
    for (const p of this.particles) {
      const t = Math.max(0, p.life / p.maxLife);
      if (p.kind === 'smoke') {
        ctx.fillStyle = `rgba(226, 232, 240, ${(t * 0.42).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.strokeStyle = t > 0.5 ? '#FEF08A' : '#F97316';
        ctx.lineWidth = p.size;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035);
        ctx.stroke();
      }
    }
  }
}
