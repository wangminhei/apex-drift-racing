// Competitive AI driver controller: lookahead corner braking, racing line following & close-field pacing.

export function computeAiControls(racer, track, playerRacer) {
  const pts = track.points;
  const n = pts.length;

  const lookAhead = 7;
  const targetIdx = (racer.trackIndex + lookAhead) % n;
  const farIdx = (racer.trackIndex + 15) % n;
  const target = pts[targetIdx];
  const farPt = pts[farIdx];

  const tx = target.x + target.nx * racer.laneOffset;
  const ty = target.y + target.ny * racer.laneOffset;
  const desiredAngle = Math.atan2(ty - racer.y, tx - racer.x);

  let diff = desiredAngle - racer.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;

  const steer = Math.max(-1, Math.min(1, diff * 2.6));
  const upcomingCurve = Math.max(target.curvature, farPt.curvature);

  // Rubber-band pacing so the pack stays thrilling without feeling unfair
  const gap = playerRacer ? (racer.progress - playerRacer.progress) : 0;
  let paceMul = racer.skill;
  if (gap > 0.14) paceMul *= 0.90;
  else if (gap < -0.14) paceMul *= 1.07;

  const targetSpeed = upcomingCurve > 0.42
    ? racer.spec.maxSpeed * 0.56 * paceMul
    : upcomingCurve > 0.22
      ? racer.spec.maxSpeed * 0.78 * paceMul
      : racer.spec.maxSpeed * paceMul;

  const throttle = racer.speed < targetSpeed;
  const brake = racer.speed > targetSpeed + 95;
  const drift = Math.abs(diff) > 0.36 && racer.speed > 260;
  const boost = upcomingCurve < 0.14 && racer.boost > 55 && Math.abs(diff) < 0.15;

  return { throttle, brake, steer, drift, boost };
}
