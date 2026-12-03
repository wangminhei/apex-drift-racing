// Main game controller: garage picker, 3-2-1-GO gantry start, race loop, keyboard input & deterministic shot modes.

import { TRACKS } from './tracks.js';
import { CARS, RIVAL_ROSTER } from './cars.js';
import { createRacer, stepRacerPhysics, resolveCarCollisions } from './physics.js';
import { computeAiControls } from './ai.js';
import { RaceEffects } from './effects.js';
import { RaceRenderer } from './renderer.js';
import { RaceAudio } from './audio.js';
import { drawTrackThumbnail, drawCarThumbnail, updateHudDom, renderFinishResults } from './hud.js';

const canvas = document.getElementById('race-canvas');
const renderer = new RaceRenderer(canvas);
const effects = new RaceEffects();
const audio = new RaceAudio();

const els = {
  hud: document.getElementById('hud'),
  menu: document.getElementById('menu-overlay'),
  finish: document.getElementById('finish-overlay'),
  countdown: document.getElementById('countdown'),
  countdownText: document.getElementById('countdown-text'),
  lamps: [
    document.getElementById('lamp-1'),
    document.getElementById('lamp-2'),
    document.getElementById('lamp-3'),
  ],
  trackList: document.getElementById('track-list'),
  carList: document.getElementById('car-list'),
  pos: document.getElementById('hud-pos'),
  lap: document.getElementById('hud-lap'),
  time: document.getElementById('hud-time'),
  trackName: document.getElementById('hud-track-name'),
  speed: document.getElementById('hud-speed'),
  gear: document.getElementById('hud-gear'),
  boostFill: document.getElementById('hud-boost-fill'),
  driftBadge: document.getElementById('hud-drift-badge'),
  minimap: document.getElementById('minimap'),
  finishTitle: document.getElementById('finish-title'),
  finishMeta: document.getElementById('finish-meta'),
  resultsBody: document.getElementById('results-body'),
};

const state = {
  mode: 'menu',
  trackIdx: 0,
  carIdx: 0,
  racers: [],
  player: null,
  raceTime: 0,
  countdownTimer: 0,
  lastBeepStep: -1,
  keys: new Set(),
};

function buildGarageUI() {
  els.trackList.innerHTML = '';
  TRACKS.forEach((t, idx) => {
    const card = document.createElement('div');
    card.className = `select-card ${idx === state.trackIdx ? 'selected' : ''}`;
    const thumb = document.createElement('canvas');
    thumb.width = 76;
    thumb.height = 54;
    drawTrackThumbnail(thumb, t);
    const body = document.createElement('div');
    body.className = 'card-body';
    body.innerHTML = `<div class="card-title">${t.name}</div><div class="card-desc">${t.subtitle}</div>`;
    card.appendChild(thumb);
    card.appendChild(body);
    card.onclick = () => { state.trackIdx = idx; buildGarageUI(); previewBackgroundTrack(); };
    els.trackList.appendChild(card);
  });

  els.carList.innerHTML = '';
  CARS.forEach((c, idx) => {
    const card = document.createElement('div');
    card.className = `select-card ${idx === state.carIdx ? 'selected' : ''}`;
    const thumb = document.createElement('canvas');
    thumb.width = 76;
    thumb.height = 54;
    drawCarThumbnail(thumb, c);
    const body = document.createElement('div');
    body.className = 'card-body';
    body.innerHTML = `
      <div class="card-title">${c.name}</div>
      <div class="card-desc">${c.desc}</div>
      <div class="stat-bars">
        <span class="stat-item">SPD<span class="stat-track"><span class="stat-fill" style="width:${c.stats.speed}%"></span></span></span>
        <span class="stat-item">GRP<span class="stat-track"><span class="stat-fill" style="width:${c.stats.grip}%"></span></span></span>
        <span class="stat-item">DRF<span class="stat-track"><span class="stat-fill" style="width:${c.stats.drift}%"></span></span></span>
      </div>`;
    card.appendChild(thumb);
    card.appendChild(body);
    card.onclick = () => { state.carIdx = idx; buildGarageUI(); };
    els.carList.appendChild(card);
  });
}

function setupGrid() {
  const track = TRACKS[state.trackIdx];
  const playerSpec = CARS[state.carIdx];
  effects.clear();
  state.racers = [];

  RIVAL_ROSTER.forEach((rv, i) => {
    const spec = CARS.find((c) => c.id === rv.carId) || CARS[0];
    state.racers.push(createRacer({
      id: `ai-${i}`,
      name: rv.name,
      isPlayer: false,
      spec,
      color: rv.color,
      accent: rv.accent,
      track,
      gridSlot: i,
      skill: rv.skill,
      laneOffset: rv.laneOffset,
    }));
  });

  state.player = createRacer({
    id: 'player',
    name: 'YOU',
    isPlayer: true,
    spec: playerSpec,
    track,
    gridSlot: 4,
  });
  state.racers.push(state.player);
  renderer.snapCamera(state.player);
}

function previewBackgroundTrack() {
  setupGrid();
  renderer.render(TRACKS[state.trackIdx], state.racers, state.player, effects);
}

function startRace() {
  audio.unlock();
  setupGrid();
  state.mode = 'countdown';
  state.raceTime = 0;
  state.countdownTimer = 3.2;
  state.lastBeepStep = -1;
  els.menu.classList.add('hidden');
  els.finish.classList.add('hidden');
  els.hud.classList.remove('hidden');
  els.countdown.classList.remove('hidden');
  updateHudDom(els, TRACKS[state.trackIdx], state.racers, state.player, 0);
}

function readPlayerControls() {
  const k = state.keys;
  const throttle = k.has('KeyW') || k.has('ArrowUp');
  const brake = k.has('KeyS') || k.has('ArrowDown');
  const left = k.has('KeyA') || k.has('ArrowLeft');
  const right = k.has('KeyD') || k.has('ArrowRight');
  const drift = k.has('Space');
  const boost = k.has('ShiftLeft') || k.has('ShiftRight');
  return { throttle, brake, steer: (right ? 1 : 0) - (left ? 1 : 0), drift, boost };
}

function stepSimulation(dt) {
  const track = TRACKS[state.trackIdx];
  if (state.mode === 'countdown') {
    state.countdownTimer -= dt;
    const step = Math.ceil(state.countdownTimer);
    if (step !== state.lastBeepStep && step >= 0 && step <= 3) {
      state.lastBeepStep = step;
      audio.playBeep(step === 0);
    }
    els.lamps.forEach((lamp, i) => {
      lamp.className = 'lamp';
      if (state.countdownTimer <= 0.2) lamp.classList.add('green');
      else if (3 - i >= step) lamp.classList.add('red');
    });
    els.countdownText.textContent = state.countdownTimer <= 0.2 ? 'GO!' : String(Math.max(1, step));
    if (state.countdownTimer <= -0.35) {
      state.mode = 'racing';
      els.countdown.classList.add('hidden');
    }
    return;
  }

  if (state.mode !== 'racing') return;

  state.raceTime += dt;
  const pCtrl = readPlayerControls();
  for (const r of state.racers) {
    const ctrl = r.isPlayer ? pCtrl : computeAiControls(r, track, state.player);
    stepRacerPhysics(r, ctrl, track, dt, state.raceTime, effects, state.racers);
  }
  resolveCarCollisions(state.racers, effects);
  effects.update(dt);
  renderer.updateCamera(state.player, dt);
  audio.updateEngine(state.player.speed / state.player.spec.maxSpeed, state.player.boosting);
  updateHudDom(els, track, state.racers, state.player, state.raceTime);

  if (state.player.finished) {
    state.mode = 'finished';
    audio.playFinishFanfare();
    renderFinishResults(els, track, state.racers, state.player);
    els.finish.classList.remove('hidden');
  }
}

// Deterministic scene setup for automated browser screenshot verification (?shot=1..4)
function runDeterministicShot(shotId) {
  if (shotId === '2') {
    state.trackIdx = 0;
    state.carIdx = 0;
    buildGarageUI();
    previewBackgroundTrack();
    return true;
  }

  state.trackIdx = shotId === '3' ? 1 : 0;
  state.carIdx = shotId === '3' ? 1 : 0;
  setupGrid();
  els.menu.classList.add('hidden');
  els.hud.classList.remove('hidden');
  els.countdown.classList.add('hidden');
  state.mode = 'racing';

  const track = TRACKS[state.trackIdx];
  const steps = shotId === '1' ? 195 : shotId === '3' ? 280 : 210;
  const dt = 1 / 60;
  for (let s = 0; s < steps; s++) {
    state.raceTime += dt;
    for (const r of state.racers) {
      const ctrl = computeAiControls(r, track, state.player);
      if (r.isPlayer && shotId === '1' && s > 155) { ctrl.drift = true; ctrl.boost = false; }
      if (r.isPlayer && shotId === '3' && s > 220) { ctrl.boost = true; r.boost = 78; }
      stepRacerPhysics(r, ctrl, track, dt, state.raceTime, effects, state.racers);
    }
    resolveCarCollisions(state.racers, effects);
    effects.update(dt);
    renderer.updateCamera(state.player, dt);
  }

  // Place player cleanly on lap 2/3 for realistic mid-race shots
  if (shotId === '1') {
    state.player.lap = 2;
    state.raceTime = 41.84;
    effects.addSparks(state.player.x + 14, state.player.y + 8, 10);
  } else if (shotId === '3') {
    state.player.lap = 3;
    state.raceTime = 68.42;
  } else if (shotId === '4') {
    state.player.lap = 3;
    state.player.finished = true;
    state.player.finishTime = 84.36;
    state.player.bestLap = 27.14;
    state.player.driftScore = 1420;
    state.player.progress = track.laps + 1000 / 84.36;
    state.mode = 'finished';
    renderFinishResults(els, track, state.racers, state.player);
    els.finish.classList.remove('hidden');
  }

  updateHudDom(els, track, state.racers, state.player, state.raceTime);
  renderer.render(track, state.racers, state.player, effects);
  return true;
}

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  state.keys.add(e.code);
  if (e.code === 'KeyM') audio.toggleMute();
  if (e.code === 'KeyR' && state.mode === 'racing') startRace();
});

window.addEventListener('keyup', (e) => {
  state.keys.delete(e.code);
});

document.getElementById('btn-start').onclick = startRace;
document.getElementById('btn-retry').onclick = startRace;
document.getElementById('btn-next-track').onclick = () => {
  state.trackIdx = (state.trackIdx + 1) % TRACKS.length;
  startRace();
};
document.getElementById('btn-garage').onclick = () => {
  state.mode = 'menu';
  els.finish.classList.add('hidden');
  els.hud.classList.add('hidden');
  els.menu.classList.remove('hidden');
  buildGarageUI();
  previewBackgroundTrack();
};

const params = new URLSearchParams(window.location.search);
const shotParam = params.get('shot');
if (shotParam && ['1', '2', '3', '4'].includes(shotParam)) {
  runDeterministicShot(shotParam);
} else {
  buildGarageUI();
  previewBackgroundTrack();
  let lastTs = performance.now();
  function frame(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    stepSimulation(dt);
    renderer.render(TRACKS[state.trackIdx], state.racers, state.player, effects);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
