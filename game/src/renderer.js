// Canvas 2D circuit renderer: smooth lookahead camera, layered tarmac & apex kerbs, gantry, props, cars & speed lines.

import { drawCarSilhouette } from './cars.js';

export class RaceRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.camX = 0;
    this.camY = 0;
    this.zoom = 0.86;
  }

  snapCamera(racer) {
    this.camX = racer.x + racer.vx * 0.22;
    this.camY = racer.y + racer.vy * 0.22;
  }

  updateCamera(racer, dt) {
    const targetX = racer.x + racer.vx * 0.28;
    const targetY = racer.y + racer.vy * 0.28;
    const lerp = 1 - Math.exp(-6.5 * dt);
    this.camX += (targetX - this.camX) * lerp;
    this.camY += (targetY - this.camY) * lerp;
    const targetZoom = 0.90 - Math.min(0.16, (racer.speed / 780) * 0.16);
    this.zoom += (targetZoom - this.zoom) * (1 - Math.exp(-4 * dt));
  }

  render(track, racers, player, effects) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.fillStyle = track.theme.bg;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-this.camX, -this.camY);

    this.drawGroundGrid(ctx, track);
    this.drawTrackSurface(ctx, track);
    this.drawStartFinishGantry(ctx, track);
    effects.renderSkids(ctx);
    this.drawProps(ctx, track);

    // Draw racers sorted slightly by y for clean depth
    const ordered = [...racers].sort((a, b) => a.y - b.y);
    for (const r of ordered) {
      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.rotate(r.angle);
      drawCarSilhouette(ctx, r.silhouette, r.color, r.accent, r.cockpit, r.boosting, r.braking);
      ctx.restore();

      // Compact driver tag above rival cars
      if (!r.isPlayer) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
        ctx.fillRect(r.x - 26, r.y - 31, 52, 14);
        ctx.fillStyle = '#E2E8F0';
        ctx.font = 'bold 10px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(r.name, r.x, r.y - 21);
      }
    }

    effects.renderParticles(ctx);
    ctx.restore();

    // High-speed edge motion lines
    if (player && player.speed > 420) {
      this.drawSpeedLines(ctx, w, h, (player.speed - 420) / 360, player.boosting);
    }
  }

  drawGroundGrid(ctx, track) {
    ctx.strokeStyle = 'rgba(255,255,255,0.035)';
    ctx.lineWidth = 2;
    const step = 140;
    const minX = Math.floor((track.bounds.minX - 600) / step) * step;
    const maxX = Math.ceil((track.bounds.maxX + 600) / step) * step;
    const minY = Math.floor((track.bounds.minY - 600) / step) * step;
    const maxY = Math.ceil((track.bounds.maxY + 600) / step) * step;
    ctx.beginPath();
    for (let x = minX; x <= maxX; x += step) {
      ctx.moveTo(x, minY);
      ctx.lineTo(x, maxY);
    }
    for (let y = minY; y <= maxY; y += step) {
      ctx.moveTo(minX, y);
      ctx.lineTo(maxX, y);
    }
    ctx.stroke();
  }

  traceCenterline(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.closePath();
  }

  drawTrackSurface(ctx, track) {
    const pts = track.points;
    const rw = track.roadWidth;

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Outer shoulder / runoff
    this.traceCenterline(ctx, pts);
    ctx.strokeStyle = track.theme.shoulder;
    ctx.lineWidth = rw + 42;
    ctx.stroke();

    // Alternating kerb stripes
    this.traceCenterline(ctx, pts);
    ctx.strokeStyle = track.theme.kerbB;
    ctx.lineWidth = rw + 18;
    ctx.stroke();

    ctx.save();
    this.traceCenterline(ctx, pts);
    ctx.strokeStyle = track.theme.kerbA;
    ctx.lineWidth = rw + 18;
    ctx.setLineDash([24, 24]);
    ctx.stroke();
    ctx.restore();

    // Main asphalt
    this.traceCenterline(ctx, pts);
    ctx.strokeStyle = track.theme.asphalt;
    ctx.lineWidth = rw;
    ctx.stroke();

    // Darker racing groove
    this.traceCenterline(ctx, pts);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.lineWidth = rw * 0.54;
    ctx.stroke();

    // Center dashed lane guide
    ctx.save();
    this.traceCenterline(ctx, pts);
    ctx.strokeStyle = track.theme.asphaltLine;
    ctx.lineWidth = 3;
    ctx.setLineDash([22, 26]);
    ctx.stroke();
    ctx.restore();

    // Corner apex braking chevrons on sharp bends
    for (let i = 0; i < pts.length; i += 4) {
      const p = pts[i];
      if (p.curvature > 0.34) {
        const bx = p.x + p.nx * (rw * 0.62);
        const by = p.y + p.ny * (rw * 0.62);
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(p.angle);
        ctx.fillStyle = '#FACC15';
        ctx.fillRect(-6, -3, 12, 6);
        ctx.restore();
      }
    }
  }

  drawStartFinishGantry(ctx, track) {
    const p = track.points[0];
    const halfW = track.roadWidth * 0.5;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);

    // Checkered finish strip across tarmac
    const cols = 2;
    const rows = 14;
    const cellW = 10;
    const cellH = track.roadWidth / rows;
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        ctx.fillStyle = (c + r) % 2 === 0 ? '#F8FAFC' : '#0F172A';
        ctx.fillRect(-cellW + c * cellW, -halfW + r * cellH, cellW, cellH);
      }
    }

    // Overhead gantry towers & banner
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(-10, -halfW - 22, 20, 18);
    ctx.fillRect(-10, halfW + 4, 20, 18);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-6, -halfW - 6, 12, track.roadWidth + 12);
    ctx.fillStyle = '#F97316';
    ctx.fillRect(-3, -halfW - 4, 6, track.roadWidth + 8);
    ctx.restore();
  }

  drawProps(ctx, track) {
    for (const prop of track.props) {
      ctx.save();
      ctx.translate(prop.x, prop.y);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.arc(5, 6, prop.radius, 0, Math.PI * 2);
      ctx.fill();

      if (prop.kind === 'sakura') {
        ctx.fillStyle = '#F472B6';
        ctx.beginPath();
        ctx.arc(0, 0, prop.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FBCFE8';
        ctx.beginPath();
        ctx.arc(-4, -4, prop.radius * 0.55, 0, Math.PI * 2);
        ctx.fill();
      } else if (prop.kind === 'palm') {
        ctx.fillStyle = '#15803D';
        for (let a = 0; a < 6; a++) {
          ctx.rotate(Math.PI / 3);
          ctx.beginPath();
          ctx.ellipse(prop.radius * 0.55, 0, prop.radius * 0.65, 5, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#78350F';
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();
      } else if (prop.kind === 'umbrella') {
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.arc(0, 0, prop.radius * 0.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FEF3C7';
        ctx.beginPath();
        ctx.arc(0, 0, prop.radius * 0.4, 0, Math.PI * 2);
        ctx.fill();
      } else if (prop.kind === 'boulder') {
        ctx.fillStyle = '#78716C';
        ctx.beginPath();
        ctx.arc(0, 0, prop.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#A8A29E';
        ctx.beginPath();
        ctx.arc(-4, -4, prop.radius * 0.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#166534';
        ctx.beginPath();
        ctx.arc(0, 0, prop.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#22C55E';
        ctx.beginPath();
        ctx.arc(-3, -3, prop.radius * 0.52, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawSpeedLines(ctx, w, h, intensity, isBoosting) {
    const count = Math.floor(14 + intensity * 18);
    ctx.save();
    ctx.strokeStyle = isBoosting
      ? `rgba(56, 189, 248, ${(0.22 + intensity * 0.25).toFixed(2)})`
      : `rgba(248, 250, 252, ${(0.12 + intensity * 0.16).toFixed(2)})`;
    ctx.lineWidth = isBoosting ? 2.5 : 1.5;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + 0.17;
      const r1 = 360 + (i % 3) * 45;
      const r2 = 740;
      ctx.beginPath();
      ctx.moveTo(w * 0.5 + Math.cos(ang) * r1, h * 0.5 + Math.sin(ang) * r1 * 0.62);
      ctx.lineTo(w * 0.5 + Math.cos(ang) * r2, h * 0.5 + Math.sin(ang) * r2 * 0.62);
      ctx.stroke();
    }
    ctx.restore();
  }
}
