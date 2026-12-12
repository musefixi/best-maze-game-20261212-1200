// Luma Lantern Maze entry point: input, glide movement, pickups, portals,
// screen flow, and the deterministic ?shot= scenes used for screenshots.

import { DIRS, cellKey, findRoute } from "./maze-generator.js";
import { LEVELS, createRun, revealAround } from "./game-world.js";
import { SoundSynth } from "./sound-synth.js";
import {
  TITLE_CARDS, TOP_BUTTONS, VIEW, WIN_BUTTON, drawScene, mazeGeometry,
} from "./maze-renderer.js";

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
const sound = new SoundSynth();
const params = new URLSearchParams(location.search);
const shotMode = params.get("shot");
const shotSeed = Number(params.get("seed")) || 20261212;

const state = {
  screen: "title",
  run: createRun(1, shotSeed),
  now: 0,
  muted: false,
  hoverLevel: -1,
  message: "Find the golden key, then reach the exit.",
};

let heldDirection = null;
let walkQueue = [];
let movingTo = null;
let portalCooldown = false;
let bumpCooldownUntil = 0;
let lastTimestamp = performance.now();

function say(message) {
  state.message = message;
}

function startRun(levelIndex, seed = Math.floor(Math.random() * 1e9)) {
  state.run = createRun(levelIndex, seed);
  state.screen = "playing";
  heldDirection = null;
  walkQueue = [];
  movingTo = null;
  portalCooldown = false;
  say("Find the golden key — it hides in a dead end.");
}

function directionForKey(code) {
  const map = {
    ArrowUp: DIRS[0], KeyW: DIRS[0],
    ArrowRight: DIRS[1], KeyD: DIRS[1],
    ArrowDown: DIRS[2], KeyS: DIRS[2],
    ArrowLeft: DIRS[3], KeyA: DIRS[3],
  };
  return map[code] || null;
}

window.addEventListener("keydown", (event) => {
  sound.wake();
  const direction = directionForKey(event.code);
  if (direction) {
    event.preventDefault();
    if (state.screen === "playing") {
      heldDirection = direction;
      walkQueue = [];
    }
    return;
  }
  if (event.code === "Digit1" || event.code === "Digit2" || event.code === "Digit3") {
    if (state.screen === "title") startRun(Number(event.code.slice(-1)) - 1);
  } else if (event.code === "Enter" || event.code === "Space") {
    event.preventDefault();
    if (state.screen === "title") startRun(1);
    else if (state.screen === "won") startRun((state.run.levelIndex + 1) % LEVELS.length);
  } else if (event.code === "KeyP") {
    if (state.screen === "playing") state.screen = "paused";
    else if (state.screen === "paused") state.screen = "playing";
  } else if (event.code === "Escape") {
    if (state.screen !== "title") {
      state.screen = "title";
      state.run = createRun(1, shotSeed);
      walkQueue = [];
      movingTo = null;
    }
  } else if (event.code === "KeyR" || event.code === "KeyN") {
    if (state.screen === "playing" || state.screen === "paused" || state.screen === "won") {
      startRun(state.run.levelIndex);
    }
  } else if (event.code === "KeyM") {
    state.muted = sound.toggleMute();
  }
});

window.addEventListener("keyup", (event) => {
  const direction = directionForKey(event.code);
  if (direction && heldDirection === direction) heldDirection = null;
});

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * VIEW.width / rect.width,
    y: (event.clientY - rect.top) * VIEW.height / rect.height,
  };
}

const inside = (point, box) => point.x >= box.x && point.x <= box.x + box.w
  && point.y >= box.y && point.y <= box.y + box.h;

canvas.addEventListener("mousemove", (event) => {
  const point = canvasPoint(event);
  state.hoverLevel = TITLE_CARDS.findIndex((card) => inside(point, card));
});

canvas.addEventListener("click", (event) => {
  sound.wake();
  const point = canvasPoint(event);
  const button = TOP_BUTTONS.find((candidate) => inside(point, candidate));
  if (button) {
    if (button.id === "mute") state.muted = sound.toggleMute();
    else if (button.id === "pause") {
      if (state.screen === "playing") state.screen = "paused";
      else if (state.screen === "paused") state.screen = "playing";
    } else if (button.id === "new" && state.screen !== "title") startRun(state.run.levelIndex);
    return;
  }
  if (state.screen === "title") {
    const card = TITLE_CARDS.find((candidate) => inside(point, candidate));
    if (card) startRun(card.levelIndex);
    return;
  }
  if (state.screen === "won") {
    if (inside(point, WIN_BUTTON)) startRun((state.run.levelIndex + 1) % LEVELS.length);
    return;
  }
  if (state.screen !== "playing") return;

  // Click a corridor: chart the shortest route there and walk it.
  const geometry = mazeGeometry(state.run);
  const cellX = Math.floor((point.x - geometry.x) / geometry.cell);
  const cellY = Math.floor((point.y - geometry.y) / geometry.cell);
  const target = state.run.maze.at(cellX, cellY);
  if (!target) return;
  const from = movingTo || state.run.player.cell;
  const route = findRoute(state.run.maze, from, target, state.run.portalLinks);
  if (route && route.length > 1) {
    walkQueue = route.slice(1);
    heldDirection = null;
    say(target === state.run.exit && !state.run.hasKey
      ? "That door is locked — the key comes first."
      : "Lantern route charted. Walking…");
  }
});

function tryStep(direction) {
  const run = state.run;
  const cell = run.player.cell;
  if (cell.walls[direction.wall]) {
    if (state.now > bumpCooldownUntil) {
      sound.bump();
      bumpCooldownUntil = state.now + 0.35;
      say("Hedge wall. The lantern light finds no gap there.");
    }
    return false;
  }
  const next = run.maze.at(cell.x + direction.dx, cell.y + direction.dy);
  if (!next) return false;
  movingTo = next;
  return true;
}

function arriveAt(cell) {
  const run = state.run;
  run.player.cell = cell;
  run.player.px = cell.x;
  run.player.py = cell.y;
  run.steps += 1;
  run.started = true;
  run.trail.push(cellKey(cell.x, cell.y));
  revealAround(run, cell, 1);
  sound.footstep();

  for (const crystal of run.crystals) {
    if (!crystal.taken && crystal.cell === cell) {
      crystal.taken = true;
      sound.crystal();
      say("Crystal pocketed (+150). Dead ends pay after all.");
    }
  }
  if (!run.hasKey && cell === run.key) {
    run.hasKey = true;
    sound.keyPickup();
    say("Golden key in hand! The exit just swung OPEN.");
  }

  const portalExit = run.portalLinks.get(cellKey(cell.x, cell.y));
  if (portalExit && !portalCooldown) {
    portalCooldown = true;
    run.player.cell = portalExit;
    run.player.px = portalExit.x;
    run.player.py = portalExit.y;
    run.trail.push(cellKey(portalExit.x, portalExit.y));
    revealAround(run, portalExit, 1);
    sound.portal();
    say("Portal hop! The garden folds — check your chart.");
    walkQueue = [];
    return;
  }
  if (!portalExit) portalCooldown = false;

  if (cell === run.exit) {
    if (run.hasKey) {
      run.finished = true;
      state.screen = "won";
      sound.fanfare();
    } else {
      sound.lockedRattle();
      say("Locked tight. The golden key is still out there.");
    }
  }
}

function updateMovement(deltaSeconds) {
  const run = state.run;
  if (state.screen !== "playing") return;
  if (run.started && !shotMode) run.elapsed += deltaSeconds;

  if (!movingTo) {
    if (walkQueue.length > 0) {
      const next = walkQueue.shift();
      const here = run.player.cell;
      if (Math.abs(next.x - here.x) + Math.abs(next.y - here.y) > 1) {
        arriveAt(next); // portal edge inside a click route
        return;
      }
      movingTo = next;
    } else if (heldDirection) {
      tryStep(heldDirection);
    }
    if (!movingTo) return;
  }

  const speed = 7.6 + run.levelIndex * 0.7; // cells per second, a brisk glide
  const dx = movingTo.x - run.player.px;
  const dy = movingTo.y - run.player.py;
  const distance = Math.hypot(dx, dy);
  const travel = speed * deltaSeconds;
  if (travel >= distance) {
    const arrived = movingTo;
    movingTo = null;
    arriveAt(arrived);
  } else {
    run.player.px += dx / distance * travel;
    run.player.py += dy / distance * travel;
  }
}

// ---- Deterministic screenshot scenes (?shot=cover|title|deep|win) ----

function stageJourney(run, fraction, radius) {
  const toKey = findRoute(run.maze, run.start, run.key, run.portalLinks);
  const toExit = findRoute(run.maze, run.key, run.exit, run.portalLinks);
  const journey = [...toKey, ...toExit.slice(1)];
  const stopIndex = Math.min(journey.length - 1, Math.floor(journey.length * fraction));
  run.trail = journey.slice(0, stopIndex + 1).map((cell) => cellKey(cell.x, cell.y));
  for (const cell of journey.slice(0, stopIndex + 1)) revealAround(run, cell, radius);
  const here = journey[stopIndex];
  run.player = { cell: here, px: here.x, py: here.y };
  run.hasKey = stopIndex >= toKey.length - 1;
  run.steps = stopIndex + 9;
  run.started = true;
  return journey;
}

function setupShotScene() {
  if (shotMode === "title") {
    state.run = createRun(1, shotSeed);
    stageJourney(state.run, 0.4, 2);
    state.screen = "title";
  } else if (shotMode === "deep") {
    state.run = createRun(2, shotSeed);
    state.screen = "playing";
    say("Moonlit Deep: thick fog, locked exit, two portal pairs.");
  } else if (shotMode === "win") {
    state.run = createRun(1, shotSeed);
    stageJourney(state.run, 1, 2);
    state.run.crystals.forEach((crystal, i) => { crystal.taken = i < 6; });
    state.run.steps = state.run.par + 6;
    state.run.elapsed = Math.round(state.run.par * 0.92 * 10) / 10;
    state.screen = "won";
  } else if (shotMode === "cover") {
    state.run = createRun(1, shotSeed);
    stageJourney(state.run, 0.82, 3);
    revealAround(state.run, state.run.exit, 1);
    state.run.crystals.forEach((crystal, i) => { crystal.taken = i < 4; });
    state.run.elapsed = 61.2;
    state.screen = "playing";
    say("Golden key in hand — the exit is OPEN. Follow the amber trail!");
  }
}

if (shotMode) setupShotScene();

function frame(timestamp) {
  const delta = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;
  state.now = timestamp / 1000;
  updateMovement(delta);
  drawScene(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
