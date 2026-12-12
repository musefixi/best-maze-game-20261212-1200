// World state for one run: the grown maze, where the key, crystals, portals
// and exit sit, what the lantern has charted, and how the run is scored.

import { cellKey, distanceMap, farthestCell, findRoute, growMaze, openDegree } from "./maze-generator.js";
import { makeSeededRng } from "./seeded-rng.js";

export const LEVELS = [
  {
    id: "sprout",
    name: "Sprout Garden",
    cols: 15,
    rows: 11,
    braid: 0.16,
    crystals: 5,
    portalPairs: 0,
    blurb: "A gentle first garden. Learn the lantern, find the key.",
  },
  {
    id: "crystal",
    name: "Crystal Rows",
    cols: 21,
    rows: 15,
    braid: 0.12,
    crystals: 8,
    portalPairs: 1,
    blurb: "Longer rows, one violet portal pair, richer dead ends.",
  },
  {
    id: "moonlit",
    name: "Moonlit Deep",
    cols: 27,
    rows: 19,
    braid: 0.09,
    crystals: 12,
    portalPairs: 2,
    blurb: "The deep garden: two portal pairs and a long way home.",
  },
];

const PORTAL_COLOURS = ["#b388ff", "#ffb74d"];

export function createRun(levelIndex, seed) {
  const level = LEVELS[levelIndex];
  const rng = makeSeededRng(seed);
  const maze = growMaze(level.cols, level.rows, rng, level.braid);

  const start = maze.at(0, level.rows - 1);
  const fromStart = distanceMap(maze, start);
  const exit = farthestCell(maze, fromStart, new Set([cellKey(start.x, start.y)]));

  // The key hides far from both start and exit, preferably in a dead end, so
  // the run is a real detour rather than a straight stroll to the door.
  const fromExit = distanceMap(maze, exit);
  let key = null;
  let keyScore = -1;
  for (const cell of maze.cells) {
    if (cell === start || cell === exit) continue;
    const detour = (fromStart.get(cellKey(cell.x, cell.y)) ?? 0)
      + (fromExit.get(cellKey(cell.x, cell.y)) ?? 0);
    const score = detour + (openDegree(cell) === 1 ? 14 : 0) + rng.float() * 6;
    if (score > keyScore) {
      keyScore = score;
      key = cell;
    }
  }

  const taken = new Set([cellKey(start.x, start.y), cellKey(exit.x, exit.y), cellKey(key.x, key.y)]);

  // Portals sit far apart so stepping through truly changes the route.
  const portals = [];
  const portalLinks = new Map();
  for (let pair = 0; pair < level.portalPairs; pair++) {
    const candidates = rng.shuffle(maze.cells.filter((c) => !taken.has(cellKey(c.x, c.y))));
    const first = candidates[0];
    const spread = distanceMap(maze, first);
    const second = farthestCell(maze, spread, taken);
    if (!first || !second) break;
    const colour = PORTAL_COLOURS[pair % PORTAL_COLOURS.length];
    portals.push({ a: first, b: second, colour });
    portalLinks.set(cellKey(first.x, first.y), second);
    portalLinks.set(cellKey(second.x, second.y), first);
    taken.add(cellKey(first.x, first.y));
    taken.add(cellKey(second.x, second.y));
  }

  // Crystals reward checking dead ends: wrong turns still pay a little.
  const deadEnds = rng.shuffle(maze.cells.filter(
    (c) => openDegree(c) === 1 && !taken.has(cellKey(c.x, c.y))));
  const spareCells = rng.shuffle(maze.cells.filter((c) => !taken.has(cellKey(c.x, c.y))));
  const crystals = [];
  for (const cell of [...deadEnds, ...spareCells]) {
    if (crystals.length >= level.crystals) break;
    if (crystals.some((c) => c.cell === cell)) continue;
    crystals.push({ cell, taken: false, hue: crystals.length % 3 });
    taken.add(cellKey(cell.x, cell.y));
  }

  const keyRoute = findRoute(maze, start, key, portalLinks);
  const exitRoute = findRoute(maze, key, exit, portalLinks);
  const par = (keyRoute.length - 1) + (exitRoute.length - 1);

  const run = {
    levelIndex,
    level,
    seed,
    maze,
    start,
    exit,
    key,
    crystals,
    portals,
    portalLinks,
    par,
    player: { cell: start, px: start.x, py: start.y },
    hasKey: false,
    steps: 0,
    elapsed: 0,
    started: false,
    finished: false,
    revealed: new Set(),
    trail: [cellKey(start.x, start.y)],
    message: "Find the golden key, then reach the exit.",
    messageUntil: 0,
  };
  revealAround(run, start, 1);
  return run;
}

export function revealAround(run, cell, radius) {
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const near = run.maze.at(cell.x + dx, cell.y + dy);
      if (near) run.revealed.add(cellKey(near.x, near.y));
    }
  }
}

export function chartedPercent(run) {
  return Math.round((run.revealed.size / run.maze.cells.length) * 100);
}

export function crystalsHeld(run) {
  return run.crystals.filter((crystal) => crystal.taken).length;
}

export function liveScore(run) {
  const crystalPoints = crystalsHeld(run) * 150;
  const keyPoints = run.hasKey ? 250 : 0;
  const stepPenalty = Math.max(0, run.steps - run.par) * 4;
  const timePenalty = Math.floor(run.elapsed) * 2;
  return Math.max(0, 600 + crystalPoints + keyPoints - stepPenalty - timePenalty);
}

export function finalBreakdown(run) {
  const crystalPoints = crystalsHeld(run) * 150;
  const efficiency = run.par / Math.max(run.steps, 1);
  const paceBonus = Math.max(0, Math.round((run.par * 1.15 - run.elapsed) * 6));
  const total = 1000 + crystalPoints + paceBonus + Math.round(efficiency * 400);
  const stars = efficiency >= 0.82 && run.elapsed <= run.par * 1.25 ? 3
    : efficiency >= 0.58 ? 2 : 1;
  return { base: 1000, crystalPoints, paceBonus, efficiency, total, stars };
}

export function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  return `${minutes}:${rest.toFixed(1).padStart(4, "0")}`;
}
