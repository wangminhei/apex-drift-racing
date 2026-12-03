// Driving physics: lateral grip, early-brake apex stability, drift-to-nitro charging, collisions & lap tracking.

import { findNearestTrackPoint } from './tracks.js';

export function createRacer({ id, name, isPlayer, spec, color, accent, track, gridSlot, skill = 1, laneOffset = 0 }) {
  const n = track.points.length;
  const startIdx = (n - 4 - gridSlot * 3 + n) % n;
  const p = track.points[startIdx];
  const lateral = (gridSlot % 2 === 0 ? -1 : 1) * 34;

  return {
    id,
    name,
    isPlayer,
    spec,
    color: color || spec.color,
    accent: accent || spec.accent,
    cockpit: spec.cockpit,
    silhouette: spec.silhouette,
    x: p.x + p.nx * lateral,
    y: p.y + p.ny * lateral,
    vx: 0,
    vy: 0,
    angle: p.angle,
    speed: 0,
    drifting: false,
    boosting: false,
    braking: false,
    boost: 45,
    driftScore: 0,
    trackIndex: startIdx,
    lap: 1,
    maxCheckpoint: 0,
    progress: -gridSlot * 0.01,
    finished: false,
    finishTime: 0,
    lapStartTime: 0,
    bestLap: Infinity,
    skill,
    laneOffset,
    scrapeCooldown: 0,
  };
}

export function stepRacerPhysics(racer, controls, track, dt, raceTime, effects, allRacers) {
  const spec = racer.spec;
  const cos = Math.cos(racer.angle);
  const sin = Math.sin(racer.angle);

  // Decompose velocity into car-local forward and lateral components
  let fwd = racer.vx * cos + racer.vy * sin;
  let lat = -racer.vx * sin + racer.vy * cos;

  const isBoosting = controls.boost && racer.boost > 2 && fwd > 120;
  racer.boosting = isBoosting;
  racer.braking = controls.brake && fwd > 40;

  if (isBoosting) {
    racer.boost = Math.max(0, racer.boost - 34 * dt);
  }

  // Slipstream check behind a nearby car ahead
  let slipstreamBonus = 0;
  if (fwd > 260) {
    for (const other of allRacers) {
      if (other === racer) continue;
      const dx = other.x - racer.x;
      const dy = other.y - racer.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 48 && dist < 175) {
        const dot = (dx * cos + dy * sin) / dist;
        if (dot > 0.92) {
          slipstreamBonus = 58;
          break;
        }
      }
    }
  }

  const maxV = spec.maxSpeed + (isBoosting ? spec.boostPower : 0) + slipstreamBonus;

  if (controls.throttle) {
    const accelMul = isBoosting ? 1.55 : 1.0;
    fwd += spec.accel * accelMul * dt;
  } else if (controls.brake) {
    if (fwd > 20) fwd -= spec.brake * dt;
    else fwd -= spec.accel * 0.45 * dt;
  } else {
    fwd *= Math.pow(0.55, dt);
  }

  // Speed-sensitive steering
  const speedRatio = Math.min(1, Math.abs(fwd) / 220);
  const wantDrift = controls.drift && fwd > 210 && Math.abs(controls.steer) > 0.1;
  racer.drifting = wantDrift || Math.abs(lat) > 95;

  const steerMul = wantDrift ? 1.24 : 1.0;
  const dirSign = fwd >= -10 ? 1 : -1;
  racer.angle += controls.steer * spec.turnRate * steerMul * speedRatio * dirSign * dt;

  // Lateral grip damping (drifting slides wider and charges nitro)
  const lateralGrip = wantDrift ? spec.driftGrip : spec.grip;
  lat *= Math.exp(-lateralGrip * dt);

  if (racer.drifting && fwd > 190) {
    racer.boost = Math.min(100, racer.boost + 24 * dt);
    racer.driftScore += Math.abs(lat) * dt * 0.4;
    if (effects) {
      effects.addSkidAndSmoke(racer);
    }
  }

  // Clamp forward speed
  if (fwd > maxV) fwd = maxV - (fwd - maxV) * Math.exp(-6 * dt);
  if (fwd < -150) fwd = -150;

  // Reconstruct world velocity
  const nCos = Math.cos(racer.angle);
  const nSin = Math.sin(racer.angle);
  racer.vx = fwd * nCos - lat * nSin;
  racer.vy = fwd * nSin + lat * nCos;

  racer.x += racer.vx * dt;
  racer.y += racer.vy * dt;

  // Track containment & kerb / barrier response
  const nearest = findNearestTrackPoint(track, racer.x, racer.y, racer.trackIndex);
  const halfW = track.roadWidth * 0.5;
  const hardWall = halfW + 14;

  if (nearest.dist > halfW - 6) {
    // Grass / kerb drag
    racer.vx *= Math.pow(0.42, dt);
    racer.vy *= Math.pow(0.42, dt);
  }
  if (nearest.dist > hardWall) {
    // Push back inside track barrier with sparks
    const dx = racer.x - nearest.point.x;
    const dy = racer.y - nearest.point.y;
    const inv = 1 / (nearest.dist || 1);
    const nx = dx * inv;
    const ny = dy * inv;
    racer.x = nearest.point.x + nx * hardWall;
    racer.y = nearest.point.y + ny * hardWall;
    const vn = racer.vx * nx + racer.vy * ny;
    if (vn > 0) {
      racer.vx -= 1.35 * vn * nx;
      racer.vy -= 1.35 * vn * ny;
      racer.vx *= 0.84;
      racer.vy *= 0.84;
      if (effects && vn > 55) {
        effects.addSparks(racer.x, racer.y, 8);
      }
    }
  }

  racer.speed = Math.hypot(racer.vx, racer.vy);

  // Checkpoint & lap progression
  const n = track.points.length;
  const prevIdx = racer.trackIndex;
  const currIdx = nearest.index;
  racer.trackIndex = currIdx;

  const frac = currIdx / n;
  if (frac > 0.25 && frac < 0.55 && racer.maxCheckpoint === 0) racer.maxCheckpoint = 1;
  if (frac > 0.55 && frac < 0.85 && racer.maxCheckpoint === 1) racer.maxCheckpoint = 2;
  if (frac > 0.82 && racer.maxCheckpoint === 2) racer.maxCheckpoint = 3;

  // Crossed start/finish line forward
  if (prevIdx > n * 0.85 && currIdx < n * 0.15 && racer.maxCheckpoint === 3) {
    const lapTime = raceTime - racer.lapStartTime;
    if (lapTime > 4 && lapTime < racer.bestLap) racer.bestLap = lapTime;
    racer.lapStartTime = raceTime;
    racer.maxCheckpoint = 0;
    if (racer.lap >= track.laps) {
      racer.finished = true;
      racer.finishTime = raceTime;
    } else {
      racer.lap += 1;
    }
  }

  racer.progress = (racer.lap - 1) + (racer.maxCheckpoint === 0 && currIdx > n * 0.85 ? -0.05 : currIdx / n);
  if (racer.finished) {
    racer.progress = track.laps + 1000 / Math.max(1, racer.finishTime);
  }
}

export function resolveCarCollisions(racers, effects) {
  const minDist = 32;
  for (let i = 0; i < racers.length; i++) {
    for (let j = i + 1; j < racers.length; j++) {
      const a = racers[i];
      const b = racers[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.01 && dist < minDist) {
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = (minDist - dist) * 0.5;
        a.x -= nx * overlap;
        a.y -= ny * overlap;
        b.x += nx * overlap;
        b.y += ny * overlap;

        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const vn = rvx * nx + rvy * ny;
        if (vn < 0) {
          const imp = -0.65 * vn;
          a.vx -= imp * nx;
          a.vy -= imp * ny;
          b.vx += imp * nx;
          b.vy += imp * ny;
          if (effects && Math.abs(vn) > 45) {
            effects.addSparks((a.x + b.x) * 0.5, (a.y + b.y) * 0.5, 6);
          }
        }
      }
    }
  }
}
