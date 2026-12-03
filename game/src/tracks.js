// Original circuit definitions with Catmull-Rom spline sampling and curvature metadata.

function sampleClosedSpline(controlPoints, samplesPerSeg = 18) {
  const n = controlPoints.length;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const p0 = controlPoints[(i - 1 + n) % n];
    const p1 = controlPoints[i];
    const p2 = controlPoints[(i + 1) % n];
    const p3 = controlPoints[(i + 2) % n];
    for (let s = 0; s < samplesPerSeg; s++) {
      const t = s / samplesPerSeg;
      const t2 = t * t;
      const t3 = t2 * t;
      const x = 0.5 * (
        (2 * p1[0]) +
        (-p0[0] + p2[0]) * t +
        (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
        (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3
      );
      const y = 0.5 * (
        (2 * p1[1]) +
        (-p0[1] + p2[1]) * t +
        (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
        (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3
      );
      pts.push({ x, y });
    }
  }

  let totalLen = 0;
  const enriched = pts.map((p, idx) => {
    const prev = pts[(idx - 1 + pts.length) % pts.length];
    const next = pts[(idx + 1) % pts.length];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const tx = dx / len;
    const ty = dy / len;
    const nx = -ty;
    const ny = tx;

    const prev2 = pts[(idx - 3 + pts.length) % pts.length];
    const next2 = pts[(idx + 3) % pts.length];
    const a1 = Math.atan2(p.y - prev2.y, p.x - prev2.x);
    const a2 = Math.atan2(next2.y - p.y, next2.x - p.x);
    let da = a2 - a1;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;

    if (idx > 0) {
      totalLen += Math.hypot(p.x - pts[idx - 1].x, p.y - pts[idx - 1].y);
    }
    return { x: p.x, y: p.y, tx, ty, nx, ny, angle: Math.atan2(ty, tx), curvature: Math.abs(da), dist: totalLen };
  });
  totalLen += Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y);

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of enriched) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }

  return { points: enriched, totalLen, bounds: { minX, maxX, minY, maxY } };
}

function generateProps(spline, roadWidth, theme) {
  const props = [];
  const pts = spline.points;
  for (let i = 0; i < pts.length; i += 6) {
    const p = pts[i];
    const side = (i % 12 === 0) ? 1 : -1;
    const offset = roadWidth * 0.85 + 48 + ((i * 37) % 65);
    const px = p.x + p.nx * side * offset;
    const py = p.y + p.ny * side * offset;
    // Ensure prop doesn't overlap another track segment
    let clear = true;
    for (let j = 0; j < pts.length; j += 4) {
      if (Math.hypot(px - pts[j].x, py - pts[j].y) < roadWidth * 0.72) {
        clear = false;
        break;
      }
    }
    if (!clear) continue;
    props.push({
      x: px,
      y: py,
      radius: 16 + ((i * 19) % 16),
      kind: theme === 'kyoto' ? (i % 18 === 0 ? 'sakura' : 'pine')
        : theme === 'solstice' ? (i % 18 === 0 ? 'palm' : 'umbrella')
        : (i % 18 === 0 ? 'boulder' : 'pine'),
    });
  }
  return props;
}

const RAW_TRACKS = [
  {
    id: 'kyoto',
    name: 'Kyoto Hairpin',
    subtitle: 'Twilight tarmac · sweeping S-bends & tight braking hairpin',
    laps: 3,
    roadWidth: 168,
    theme: {
      id: 'kyoto',
      bg: '#1A241E',
      bgAccent: '#223127',
      asphalt: '#282C34',
      asphaltLine: '#475569',
      kerbA: '#DC2626',
      kerbB: '#F8FAFC',
      shoulder: '#3A312C',
      water: null,
    },
    controlPoints: [
      [0, 0], [520, -10], [920, 70], [1100, 340], [920, 620],
      [620, 560], [490, 780], [740, 1020], [580, 1260],
      [120, 1220], [-280, 1080], [-440, 760], [-240, 520],
      [-460, 260], [-320, 20],
    ],
  },
  {
    id: 'solstice',
    name: 'Solstice Bay',
    subtitle: 'Coastal high-speed waterfront · fast chicanes & wide sweepers',
    laps: 3,
    roadWidth: 176,
    theme: {
      id: 'solstice',
      bg: '#0E4B63',
      bgAccent: '#D4B98C',
      asphalt: '#303640',
      asphaltLine: '#64748B',
      kerbA: '#0284C7',
      kerbB: '#F8FAFC',
      shoulder: '#C8A977',
      water: '#0C4A6E',
    },
    controlPoints: [
      [0, 0], [640, 0], [1160, 80], [1340, 420], [1080, 780],
      [760, 920], [420, 760], [120, 980], [-360, 960],
      [-580, 640], [-420, 280], [-340, 20],
    ],
  },
  {
    id: 'obsidian',
    name: 'Obsidian Ridge',
    subtitle: 'Alpine canyon switchbacks · double-apex technical mastery',
    laps: 3,
    roadWidth: 162,
    theme: {
      id: 'obsidian',
      bg: '#2A221D',
      bgAccent: '#3C3028',
      asphalt: '#25272E',
      asphaltLine: '#52525B',
      kerbA: '#F59E0B',
      kerbB: '#18181B',
      shoulder: '#57473B',
      water: null,
    },
    controlPoints: [
      [0, 0], [480, -30], [880, -140], [1180, 120], [980, 430],
      [640, 390], [540, 640], [960, 820], [880, 1140],
      [340, 1180], [80, 880], [-220, 1080], [-520, 820],
      [-340, 460], [-420, 120],
    ],
  },
];

export const TRACKS = RAW_TRACKS.map((raw) => {
  const spline = sampleClosedSpline(raw.controlPoints, 16);
  const props = generateProps(spline, raw.roadWidth, raw.theme.id);
  return { ...raw, ...spline, props };
});

export function findNearestTrackPoint(track, x, y, hintIndex = -1) {
  const pts = track.points;
  const n = pts.length;
  let bestIdx = 0;
  let bestDistSq = Infinity;

  if (hintIndex >= 0) {
    const window = 22;
    for (let offset = -window; offset <= window; offset++) {
      const idx = (hintIndex + offset + n) % n;
      const dx = x - pts[idx].x;
      const dy = y - pts[idx].y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = idx;
      }
    }
    if (bestDistSq < track.roadWidth * track.roadWidth * 2.2) {
      return { index: bestIdx, point: pts[bestIdx], dist: Math.sqrt(bestDistSq) };
    }
  }

  for (let i = 0; i < n; i++) {
    const dx = x - pts[i].x;
    const dy = y - pts[i].y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestDistSq) {
      bestDistSq = d2;
      bestIdx = i;
    }
  }
  return { index: bestIdx, point: pts[bestIdx], dist: Math.sqrt(bestDistSq) };
}
