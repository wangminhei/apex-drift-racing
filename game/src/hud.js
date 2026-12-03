// Edge-docked HUD updates, live track minimap, garage preview thumbnails, and finish podium table.

import { drawCarSilhouette } from './cars.js';

export function formatTime(sec) {
  if (!Number.isFinite(sec) || sec <= 0) return '--:--.--';
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${String(mins).padStart(2, '0')}:${rem.toFixed(2).padStart(5, '0')}`;
}

export function drawTrackThumbnail(canvas, track) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const b = track.bounds;
  const pad = 12;
  const scale = Math.min((w - pad * 2) / (b.maxX - b.minX || 1), (h - pad * 2) / (b.maxY - b.minY || 1));
  const ox = w * 0.5 - ((b.minX + b.maxX) * 0.5) * scale;
  const oy = h * 0.5 - ((b.minY + b.maxY) * 0.5) * scale;

  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  track.points.forEach((p, idx) => {
    const x = p.x * scale + ox;
    const y = p.y * scale + oy;
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.stroke();

  const start = track.points[0];
  ctx.fillStyle = '#F97316';
  ctx.beginPath();
  ctx.arc(start.x * scale + ox, start.y * scale + oy, 4, 0, Math.PI * 2);
  ctx.fill();
}

export function drawCarThumbnail(canvas, car) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(canvas.width * 0.5, canvas.height * 0.5);
  ctx.scale(1.15, 1.15);
  drawCarSilhouette(ctx, car.silhouette, car.color, car.accent, car.cockpit, false, false);
  ctx.restore();
}

export function renderMinimap(canvas, track, racers) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const b = track.bounds;
  const pad = 14;
  const scale = Math.min((w - pad * 2) / (b.maxX - b.minX || 1), (h - pad * 2) / (b.maxY - b.minY || 1));
  const ox = w * 0.5 - ((b.minX + b.maxX) * 0.5) * scale;
  const oy = h * 0.5 - ((b.minY + b.maxY) * 0.5) * scale;

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  track.points.forEach((p, idx) => {
    const x = p.x * scale + ox;
    const y = p.y * scale + oy;
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.stroke();

  for (const r of racers) {
    const x = r.x * scale + ox;
    const y = r.y * scale + oy;
    ctx.fillStyle = r.isPlayer ? '#FACC15' : r.color;
    ctx.beginPath();
    ctx.arc(x, y, r.isPlayer ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (r.isPlayer) {
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
}

export function updateHudDom(els, track, racers, player, raceTime) {
  const sorted = [...racers].sort((a, b) => b.progress - a.progress);
  const pos = sorted.findIndex((r) => r.isPlayer) + 1;
  const kmh = Math.round(player.speed * 0.36);
  const gear = kmh < 5 ? 'N' : String(Math.min(6, Math.max(1, Math.ceil(kmh / 44))));

  els.pos.innerHTML = `${pos}<small>/${racers.length}</small>`;
  els.lap.innerHTML = `${Math.min(player.lap, track.laps)}<small>/${track.laps}</small>`;
  els.time.textContent = formatTime(raceTime);
  els.trackName.textContent = track.name.toUpperCase();
  els.speed.textContent = String(kmh);
  els.gear.textContent = gear;
  els.boostFill.style.width = `${Math.round(player.boost)}%`;
  els.driftBadge.classList.toggle('active', player.drifting);

  renderMinimap(els.minimap, track, racers);
}

export function renderFinishResults(els, track, racers, player) {
  const sorted = [...racers].sort((a, b) => b.progress - a.progress);
  const place = sorted.findIndex((r) => r.isPlayer) + 1;
  const suffix = place === 1 ? 'ST' : place === 2 ? 'ND' : place === 3 ? 'RD' : 'TH';
  els.finishTitle.textContent = place === 1 ? '1ST PLACE VICTORY' : `${place}${suffix} PLACE FINISH`;
  els.finishMeta.textContent = `${track.name} · ${player.spec.name} · Drift Points: ${Math.round(player.driftScore)}`;

  els.resultsBody.innerHTML = '';
  sorted.forEach((r, idx) => {
    const tr = document.createElement('tr');
    if (r.isPlayer) tr.className = 'player-row';
    const estFinish = r.finished ? r.finishTime : player.finishTime + (idx - (place - 1)) * 0.85;
    tr.innerHTML = `
      <td>#${idx + 1}</td>
      <td>${r.isPlayer ? 'YOU' : r.name}</td>
      <td>${r.spec.name}</td>
      <td class="mono">${formatTime(estFinish)}</td>
      <td class="mono">${formatTime(Number.isFinite(r.bestLap) ? r.bestLap : estFinish / track.laps)}</td>
    `;
    els.resultsBody.appendChild(tr);
  });
}
