// Three original player machines with distinct silhouettes and handling profiles, plus AI rivals.

export const CARS = [
  {
    id: 'valkyrie',
    name: 'Valkyrie GT',
    desc: 'Balanced apex wedge · sharp turn-in & steady exit grip',
    color: '#EF4444',
    accent: '#FACC15',
    cockpit: '#0F172A',
    silhouette: 'wedge',
    stats: { speed: 84, grip: 88, drift: 82 },
    maxSpeed: 640,
    accel: 460,
    brake: 580,
    turnRate: 3.05,
    grip: 7.4,
    driftGrip: 2.35,
    boostPower: 225,
  },
  {
    id: 'kestrel',
    name: 'Kestrel RS',
    desc: 'Wide-body drift coupe · rapid nitro charge through corners',
    color: '#06B6D4',
    accent: '#F8FAFC',
    cockpit: '#082F49',
    silhouette: 'coupe',
    stats: { speed: 78, grip: 80, drift: 96 },
    maxSpeed: 618,
    accel: 490,
    brake: 560,
    turnRate: 3.35,
    grip: 6.7,
    driftGrip: 1.95,
    boostPower: 265,
  },
  {
    id: 'titan',
    name: 'Titan V12',
    desc: 'Long-tail prototype · blistering straight-line velocity',
    color: '#F59E0B',
    accent: '#18181B',
    cockpit: '#1E293B',
    silhouette: 'prototype',
    stats: { speed: 97, grip: 76, drift: 74 },
    maxSpeed: 682,
    accel: 445,
    brake: 520,
    turnRate: 2.75,
    grip: 6.4,
    driftGrip: 2.55,
    boostPower: 215,
  },
];

export const RIVAL_ROSTER = [
  { name: 'K. Sato', carId: 'kestrel', color: '#38BDF8', accent: '#FFFFFF', skill: 0.965, laneOffset: -26 },
  { name: 'M. Lind', carId: 'titan', color: '#A855F7', accent: '#FDE047', skill: 0.945, laneOffset: 24 },
  { name: 'R. Vega', carId: 'valkyrie', color: '#22C55E', accent: '#0F172A', skill: 0.925, laneOffset: -18 },
  { name: 'T. Novak', carId: 'kestrel', color: '#EC4899', accent: '#F8FAFC', skill: 0.905, laneOffset: 28 },
];

export function drawCarSilhouette(ctx, silhouette, color, accent, cockpit, isBoosting = false, isBraking = false) {
  ctx.save();

  // Drop shadow
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.roundRect(-24, -13, 48, 28, 7);
  ctx.fill();

  // Boost flame
  if (isBoosting) {
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.moveTo(-24, -6);
    ctx.lineTo(-42 - Math.random() * 10, 0);
    ctx.lineTo(-24, 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.moveTo(-24, -3);
    ctx.lineTo(-34, 0);
    ctx.lineTo(-24, 3);
    ctx.closePath();
    ctx.fill();
  }

  // Wheels
  ctx.fillStyle = '#090D16';
  ctx.fillRect(-19, -15, 11, 4);
  ctx.fillRect(-19, 11, 11, 4);
  ctx.fillRect(9, -15, 11, 4);
  ctx.fillRect(9, 11, 11, 4);

  // Body by silhouette
  ctx.fillStyle = color;
  ctx.beginPath();
  if (silhouette === 'wedge') {
    ctx.moveTo(-23, -12);
    ctx.lineTo(14, -12);
    ctx.lineTo(25, -7);
    ctx.lineTo(25, 7);
    ctx.lineTo(14, 12);
    ctx.lineTo(-23, 12);
    ctx.closePath();
  } else if (silhouette === 'coupe') {
    ctx.roundRect(-22, -13, 45, 26, 7);
  } else {
    // Long-tail prototype
    ctx.moveTo(-26, -10);
    ctx.lineTo(-10, -13);
    ctx.lineTo(18, -10);
    ctx.lineTo(27, -4);
    ctx.lineTo(27, 4);
    ctx.lineTo(18, 10);
    ctx.lineTo(-10, 13);
    ctx.lineTo(-26, 10);
    ctx.closePath();
  }
  ctx.fill();

  // Racing stripe / accent
  ctx.fillStyle = accent;
  ctx.fillRect(-20, -2.5, 42, 5);

  // Rear wing
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(-24, -12, 5, 24);
  ctx.fillStyle = accent;
  ctx.fillRect(-25, -12, 2, 24);

  // Windshield & canopy
  ctx.fillStyle = cockpit;
  ctx.beginPath();
  ctx.moveTo(-8, -8);
  ctx.lineTo(10, -7);
  ctx.lineTo(13, 0);
  ctx.lineTo(10, 7);
  ctx.lineTo(-8, 8);
  ctx.closePath();
  ctx.fill();

  // Headlights
  ctx.fillStyle = '#FEF9C3';
  ctx.fillRect(21, -9, 3, 4);
  ctx.fillRect(21, 5, 3, 4);

  // Brake lights
  if (isBraking) {
    ctx.fillStyle = '#FF1E1E';
    ctx.shadowColor = '#FF1E1E';
    ctx.shadowBlur = 10;
    ctx.fillRect(-24, -10, 3, 5);
    ctx.fillRect(-24, 5, 3, 5);
    ctx.shadowBlur = 0;
  }

  ctx.restore();
}
